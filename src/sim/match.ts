// The rules' whole interface. A server, a scenario or an AI needs only this file.

import { TEAMS, type PlayerId } from './basics.ts'
import type { CombatTest } from './content/combat-test.ts'
import type { GameMap } from './map/types.ts'
import { applyOrder, orderKey, type Order } from './orders.ts'
import { tickFlying } from './systems/abilities.ts'
import { tickBehavior } from './systems/behavior.ts'
import { tickChampions } from './systems/champions.ts'
import { landHits } from './systems/combat.ts'
import { fillCamp, tickCamps, tickMonsters } from './systems/monsters.ts'
import { setOff, tickMovement } from './systems/movement.ts'
import { tickTowers } from './systems/towers.ts'
import { tickVision } from './systems/vision.ts'
import { viewFor, witness, type View } from './view.ts'
import { championOf, createWorld, type PlayerSetup, type Secret, type World } from './world.ts'

/** So that flooding Orders can't make a tick find hundreds of paths. */
const MOST_ORDERS_A_TICK = 16

export type Match = {
  /** Public to both Teams. */
  map: GameMap
  /** Carried out on the next tick. Of Orders to the same Units, only the latest in a tick counts. */
  send(player: PlayerId, order: Order): void
  setConnected(player: PlayerId, connected: boolean): void
  tick(): void
  view(player: PlayerId): View
  /** Everyone has been sent what was witnessed. */
  updateSent(): void
}

export function createMatch(seed: number, players: readonly PlayerSetup[], secret?: Secret, test: CombatTest = 'off'): Match {
  return matchFrom(createWorld(seed, players, secret, test))
}

/** For scenarios that set up a particular situation first. */
export function matchFrom(world: World): Match {
  if (world.tick === 0) for (const camp of world.camps) if (camp.monsters.length === 0) fillCamp(world, camp)
  const waiting = new Map<PlayerId, Map<string, Order>>()
  tickVision(world)
  return {
    map: world.map,
    send(player, order) {
      if (!world.players.has(player) || world.winner !== null) return
      let orders = waiting.get(player)
      if (!orders) waiting.set(player, (orders = new Map()))
      const key = orderKey(order)
      if (orders.size >= MOST_ORDERS_A_TICK && !orders.has(key)) return
      orders.delete(key) // so the latest also goes last
      orders.set(key, order)
    },
    setConnected(id, connected) {
      const player = world.players.get(id)
      if (!player) return
      player.connected = connected
      if (connected) return
      waiting.delete(id)
      // until AI can take over (phase 4), their Champion waits where it is, still defending itself
      if (championOf(world, id) && world.winner === null) applyOrder(world, id, { type: 'stop' })
    },
    tick() {
      if (world.winner !== null) return
      world.tick++
      tickCamps(world)
      tickChampions(world)
      // in Player order, whoever's Order arrived first
      for (const player of world.players.keys()) {
        const orders = waiting.get(player)
        if (orders) for (const order of orders.values()) applyOrder(world, player, order)
      }
      waiting.clear()

      // everyone decides from where everything stood, then everyone moves, then every hit lands
      const trips = tickBehavior(world)
      tickMonsters(world, trips)
      tickTowers(world)
      setOff(world, trips)
      tickMovement(world)
      tickFlying(world)
      landHits(world)

      tickVision(world) // last, so every View is of the finished tick
      witness(world)
    },
    view: (player) => viewFor(world, player),
    updateSent() {
      for (const team of TEAMS) world.teams[team].events = []
    },
  }
}

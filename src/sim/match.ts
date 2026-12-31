// The rules' whole interface. A server, a scenario or an AI needs only this file.

import { TEAMS, type PlayerId } from './basics.ts'
import type { CombatTest } from './content/combat-test.ts'
import { TUNING } from './content/tuning.ts'
import type { Grid } from './map/shape.ts'
import type { GameMap } from './map/types.ts'
import { startOf } from './shared/land.ts'
import { applyOrder, movesChampion, orderKey, withoutOverruled, type Order } from './orders.ts'
import { tickFlying } from './systems/abilities.ts'
import { tickArmyAbilities } from './systems/army-abilities.ts'
import { tickBehavior } from './systems/behavior.ts'
import { finishSites, tickSelfRepair } from './systems/building.ts'
import { tickChampions, tickMedics, tickRaiders } from './systems/champions.ts'
import { landHits } from './systems/combat.ts'
import { tickRings } from './systems/gear.ts'
import { tickEconomy } from './systems/economy.ts'
import { tickFactory } from './systems/factory.ts'
import { tickFinds } from './systems/finds.ts'
import { tickFlags } from './systems/flags.ts'
import { tickFormations } from './systems/formations.ts'
import { tickLord } from './systems/lord.ts'
import { fillCamp, fillGate, tickBigMonster, tickCamps, tickGates, tickMonsters } from './systems/monsters.ts'
import { setOff, tickMovement } from './systems/movement.ts'
import { tellPlayer } from './systems/notices.ts'
import { tickRecalls } from './systems/recall.ts'
import { tickRelics } from './systems/relics.ts'
import { tickRequests } from './systems/requests.ts'
import { tickSignals } from './systems/signals.ts'
import { tickTowers } from './systems/towers.ts'
import { tickTurrets } from './systems/turrets.ts'
import { tickVision } from './systems/vision.ts'
import { tickRaids, tickWaves } from './systems/waves.ts'
import { viewFor, witness, type View } from './view.ts'
import { championOf, createWorld, type PlayerSetup, type Secret, type World } from './world.ts'

/** So that flooding Orders can't make a tick find hundreds of paths. */
const MOST_ORDERS_A_TICK = 16

export type Match = {
  /** How big the map is: public, unlike what's on it. */
  grid: Grid
  /** The map as a Player's Team knows it before looking. What they find is in their View. */
  mapFor(player: PlayerId): GameMap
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
  for (const gate of world.gates) if (gate.guards.length === 0) fillGate(world, gate)
  const waiting = new Map<PlayerId, Map<string, Order>>()
  tickVision(world)
  return {
    grid: { width: world.map.width, height: world.map.height, tile: world.map.tile },
    mapFor: (player) => startOf(world.map, world.players.get(player)!.team),
    send(player, order) {
      if (!world.players.has(player) || world.winner !== null) return
      let orders = waiting.get(player)
      if (!orders) waiting.set(player, (orders = new Map()))
      const key = orderKey(order) ?? `#${orders.size}`
      if (orders.size >= MOST_ORDERS_A_TICK && !orders.has(key)) return
      // a line can take two searches, so there are fewer of those
      if (order.type === 'line' && [...orders.values()].filter((it) => it.type === 'line').length >= TUNING.limits.linesATick) {
        tellPlayer(world, player, 'Too many lines at once. Drag that one again')
        return
      }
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
      tickGates(world)
      tickBigMonster(world) // first, since nobody else sets out from the moment the lord is here
      tickLord(world)
      tickWaves(world)
      tickChampions(world)
      tickRaiders(world)
      tickMedics(world)
      tickTurrets(world)
      // the Teams take turns at going first, for when both want one tile, and everything that moves its Champion is before every other ability
      const players = [...world.players.values()]
      const queue: [PlayerId, Order][] = []
      const given = new Map(players.map((player) => [player.id, withoutOverruled(world, player, [...(waiting.get(player.id)?.values() ?? [])])]))
      for (const dashes of [true, false]) {
        for (const first of [true, false]) {
          for (const player of players) {
            if ((player.team === world.tick % 2) !== first) continue
            for (const order of given.get(player.id)!)
              if (movesChampion(player, order) === dashes) queue.push([player.id, order])
          }
        }
      }
      for (const [player, order] of queue) applyOrder(world, player, order)
      waiting.clear()
      tickEconomy(world)
      tickFactory(world)
      tickFormations(world)

      // everyone decides from where everything stood, then everyone moves, then every hit lands
      const trips = tickBehavior(world)
      tickMonsters(world, trips)
      tickRaids(world, trips)
      tickTowers(world)
      setOff(world, trips)
      tickMovement(world)
      tickFlying(world)
      tickArmyAbilities(world)
      tickRings(world)
      landHits(world)
      tickRelics(world)
      tickFlags(world)
      tickRecalls(world)
      tickFinds(world)
      finishSites(world)
      tickSelfRepair(world)

      tickRequests(world)
      tickSignals(world)

      tickVision(world) // last, so every View is of the finished tick
      witness(world)
    },
    view: (player) => viewFor(world, player),
    updateSent() {
      for (const team of TEAMS) world.teams[team].events = []
      for (const player of world.players.values()) player.told = []
    },
  }
}

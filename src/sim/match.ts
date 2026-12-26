// The rules' whole interface. A server, a scenario or an AI needs only this file.

import type { PlayerId } from './basics.ts'
import type { GameMap } from './map/types.ts'
import { applyOrder, type Order } from './orders.ts'
import { stop, tickMovement } from './systems/movement.ts'
import { tickVision } from './systems/vision.ts'
import { viewFor, type View } from './view.ts'
import { championOf, createWorld, type PlayerSetup, type Secret, type World } from './world.ts'

export type Match = {
  /** Public to both Teams. */
  map: GameMap
  /** Carried out on the next tick. Only a Player's latest Order in a tick counts. */
  send(player: PlayerId, order: Order): void
  setConnected(player: PlayerId, connected: boolean): void
  tick(): void
  view(player: PlayerId): View
}

export function createMatch(seed: number, players: readonly PlayerSetup[], secret?: Secret): Match {
  return matchFrom(createWorld(seed, players, secret))
}

/** For scenarios that set up a particular situation first. */
export function matchFrom(world: World): Match {
  // one each, so that flooding Orders can't make a tick find hundreds of paths
  const waiting = new Map<PlayerId, Order>()
  tickVision(world)
  return {
    map: world.map,
    send(player, order) {
      if (world.players.has(player)) waiting.set(player, order)
    },
    setConnected(id, connected) {
      const player = world.players.get(id)
      if (!player) return
      player.connected = connected
      if (connected) return
      waiting.delete(id)
      // until AI can take over (phase 4), their Champion waits where it is
      const champion = championOf(world, id)
      if (champion) stop(champion)
    },
    tick() {
      world.tick++
      for (const [player, order] of waiting) applyOrder(world, player, order)
      waiting.clear()
      tickMovement(world)
      tickVision(world) // last, so every view is of the finished tick
    },
    view: (player) => viewFor(world, player),
  }
}

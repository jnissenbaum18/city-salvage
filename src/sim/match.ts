// The simulation's whole interface. A server, a test or another engine needs only this file.

import { NO_INPUT, type Command, type Input, type Queued } from './commands.ts'
import type { PlayerId } from './basics.ts'
import type { City } from './city/index.ts'
import { viewFor, type View } from './view.ts'
import { createWorld, positionOf, type Outcome, type World } from './world.ts'
import { leaveCab } from './systems/cab.ts'
import { dropRocketParts } from './systems/items.ts'
import { startMatch } from './systems/match-flow.ts'
import { spawnPlayer, throwOffTurret } from './systems/players.ts'
import { spawnPracticeTargets } from './systems/stranded.ts'
import { tick } from './tick.ts'

export type Match = {
  disconnect(id: PlayerId): void
  reconnect(id: PlayerId): void
  setInput(id: PlayerId, input: Input): void
  /** Queued, then carried out or rejected on the next tick. */
  send(id: PlayerId, command: Command): void
  tick(): void
  /** Everything this player may know. `mappedSoFar` is how many Mapped surfaces they already have. */
  view(id: PlayerId, mappedSoFar: number): View
  /** Null while it's still being played. */
  outcome(): Outcome | null
}

/** The seed decides what loot appears where. */
/** `practice` is for testing: targets around the Truck to try guns out on, and extra guns for everyone (content/practice.ts). */
export function createMatch(city: City, seed: number, players: { id: PlayerId; name: string }[], { practice = false } = {}): Match {
  return matchFrom(newMatchWorld(city, seed, players, practice))
}

export function newMatchWorld(city: City, seed: number, players: { id: PlayerId; name: string }[], practice = false): World {
  const world = createWorld(city, seed)
  world.practice = practice // before anyone spawns, so they get the extra guns
  for (const { id, name } of players) spawnPlayer(world, id, name)
  startMatch(world)
  if (practice) spawnPracticeTargets(world)
  return world
}

/** For scenarios and debug tools that need to set up a particular situation. */
export function matchFrom(world: World): Match {
  let queue: Queued[] = []
  /**
   * The latest input from each player since the last tick. Inputs can arrive faster than ticks, so a tap of the
   * trigger or jump key could be pressed and let go between two ticks. It still counts, for that one tick.
   */
  const latest = new Map<PlayerId, Input>()
  return {
    disconnect(id) {
      const player = world.players.get(id)
      if (!player) return
      if (player.place.at === 'cab') leaveCab(world, player) // the seat opens up for someone else
      if (player.place.at === 'turret') throwOffTurret(world, player.place.module)
      const at = positionOf(world, player)
      if (at) player.inventory = dropRocketParts(world, player.inventory, at) // they might never come back
      player.connected = false
      player.input = NO_INPUT
    },
    reconnect(id) {
      const player = world.players.get(id)
      if (player) player.connected = true
    },
    setInput(id, input) {
      const player = world.players.get(id)
      if (!player?.connected) return
      const tapped = latest.has(id) ? player.input : NO_INPUT
      player.input = { ...input, fire: input.fire || tapped.fire, jump: input.jump || tapped.jump }
      latest.set(id, input)
    },
    send(id, command) {
      queue.push({ from: id, command })
    },
    tick() {
      const commands = queue
      queue = []
      tick(world, commands)
      // Taps have had their tick. From now on, what the player last sent is what they hold.
      for (const [id, input] of latest) {
        const player = world.players.get(id)
        if (player?.connected) player.input = input
      }
      latest.clear()
    },
    view: (id, mappedSoFar) => viewFor(world, id, mappedSoFar),
    outcome: () => (world.phase.name === 'ended' ? world.phase.outcome : null),
  }
}

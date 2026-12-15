// Things that happened this tick. Clients turn them into sounds, messages and effects.
// State belongs in the World: missing an event must never leave a client with the wrong picture.

import type { PlayerId, Vec3 } from './basics.ts'
import type { Phase, World } from './world.ts'

export type GameEvent =
  | { type: 'phaseChanged'; phase: Phase }
  | { type: 'countdownAborted' }
  | { type: 'playerDied'; player: PlayerId }
  | { type: 'chat'; from: PlayerId; text: string }
  | { type: 'commandRejected'; to: PlayerId; command: string; reason: string }
  | { type: 'noise'; at: Vec3; loudness: number } // gunfire; enemies listen for it (PASS 5)

export function emit(world: World, event: GameEvent): void {
  world.events.push(event)
}

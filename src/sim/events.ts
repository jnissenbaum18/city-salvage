// Things that happened this tick. Clients turn them into sounds, messages and effects.
// State belongs in the World: missing an event must never leave a client with the wrong picture.

import type { EntityId, PlayerId, Vec3 } from './basics.ts'
import type { Shout } from './content/index.ts'
import type { Phase, Side, World } from './world.ts'

export type GameEvent =
  | { type: 'phaseChanged'; phase: Phase }
  | { type: 'countdownAborted' }
  | { type: 'playerDowned'; player: PlayerId }
  | { type: 'playerRevived'; player: PlayerId; by: PlayerId }
  | { type: 'playerDied'; player: PlayerId }
  | { type: 'shout'; by: EntityId; at: Vec3; says: Shout } // one of the Stranded shouting; heard like gunfire
  | { type: 'chat'; from: PlayerId; text: string }
  | { type: 'commandRejected'; to: PlayerId; command: string; reason: string }
  | { type: 'noise'; at: Vec3; loudness: number; side: Side } // gunfire; the Stranded listen for the team's
  | { type: 'shot'; from: Vec3; to: Vec3; side: Side } // one bullet, from the gun to where it stopped, so clients can draw it

export function emit(world: World, event: GameEvent): void {
  world.events.push(event)
}

// What a Lobby looks like, to both the server and the browser. The server's rules for it are in server/lobby.ts.

import type { Difficulty } from './difficulty.ts'
import type { TeamId } from './sim/basics.ts'
import type { CombatTest } from './sim/content/combat-test.ts'
import type { Branch } from './sim/content/talents.ts'

export const SPEEDS = [1, 1.5, 2] as const
export type Speed = (typeof SPEEDS)[number]

export type SeatKind = 'open' | 'ai' | 'closed'
/** `lean` is for when AI plays it: the Branch it leans to, or null for chance. */
export type Seat = { kind: SeatKind; member: number | null; lean: Branch | null }
export type Member = { id: number; name: string; connected: boolean }

export type LobbyState = {
  host: number | null
  members: Member[]
  seats: Record<TeamId, Seat[]>
  playing: boolean
  test: CombatTest
  difficulty: Difficulty
  /** Whether AI plays teammates' roles on Teams without people too. */
  roles: boolean
  paused: boolean
  /** How fast a match with one person in it runs. */
  speed: Speed
}

// What a Lobby looks like, to both the server and the browser. The server's rules for it are in server/lobby.ts.

import type { Difficulty } from './difficulty.ts'
import type { TeamId } from './sim/basics.ts'
import type { CombatTest } from './sim/content/combat-test.ts'
import type { HeroKind } from './sim/content/heroes.ts'
import type { Branch } from './sim/content/talents.ts'
import type { MapKind } from './sim/map/types.ts'
import type { Role } from './sim/shared/roles.ts'

export const SPEEDS = [1, 1.5, 2] as const
export type Speed = (typeof SPEEDS)[number]

/** `open` is anyone doing anything, with up to five a Team. `roles` is 3v3, each with one Role. */
export const GAMES = ['open', 'roles'] as const
export type GameKind = (typeof GAMES)[number]
export const MAP_KINDS: readonly MapKind[] = ['wild', 'open']
/** With Roles: whose seat each is. */
export const ROLE_SEATS: readonly Role[] = ['hero', 'army', 'engineer']

export type SeatKind = 'open' | 'ai' | 'closed'
/** `lean` and `hero` are for when AI plays it: the Branch it leans to and who it is, or null for chance. */
export type Seat = { kind: SeatKind; member: number | null; lean: Branch | null; hero: HeroKind | null }
export type Member = { id: number; name: string; connected: boolean; hero: HeroKind }

export type LobbyState = {
  host: number | null
  members: Member[]
  seats: Record<TeamId, Seat[]>
  playing: boolean
  game: GameKind
  /** What a 3v3 with Roles is played on. */
  mapKind: MapKind
  test: CombatTest
  difficulty: Difficulty
  /** Whether AI plays teammates' parts on Teams without people too. Nothing to do with the Roles of a 3v3. */
  roles: boolean
  paused: boolean
  /** How fast a match with one person in it runs. */
  speed: Speed
}

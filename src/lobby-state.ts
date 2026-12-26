// What a Lobby looks like, to both the server and the browser. The server's rules for it are in server/lobby.ts.

import type { TeamId } from './sim/basics.ts'
import type { CombatTest } from './sim/content/combat-test.ts'

export type SeatKind = 'open' | 'ai' | 'closed'
export type Seat = { kind: SeatKind; member: number | null }
export type Member = { id: number; name: string; connected: boolean }

export type LobbyState = {
  host: number | null
  members: Member[]
  seats: Record<TeamId, Seat[]>
  playing: boolean
  test: CombatTest
}

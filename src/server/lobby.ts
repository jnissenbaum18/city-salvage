// Before a match: a host, five seats a Team, and who sits where. Knows nothing about connections or how matches run.
//
//   the first person in is the host -> the host opens, closes or gives seats to AI -> people take open seats
//   -> the host starts -> open seats nobody took become AI
//
// While testing, people can take seats on both Teams.

import { TEAMS, type TeamId } from '../sim/basics.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { PlayerSetup } from '../sim/world.ts'

export type SeatKind = 'open' | 'ai' | 'closed'
export type Seat = { kind: SeatKind; member: number | null }
export type Member = { id: number; name: string; connected: boolean }

export type LobbyState = {
  host: number | null
  members: Member[]
  seats: Record<TeamId, Seat[]>
  playing: boolean
}

export function createLobby(): LobbyState {
  const seats = (): Seat[] =>
    Array.from({ length: TUNING.maxTeamSize }, (_, i) => ({ kind: i === 0 ? 'open' : 'closed', member: null }))
  return { host: null, members: [], seats: { 0: seats(), 1: seats() }, playing: false }
}

export const seatOf = (lobby: LobbyState, id: number): { team: TeamId; seat: Seat } | null => {
  for (const team of TEAMS) {
    const seat = lobby.seats[team].find((s) => s.member === id)
    if (seat) return { team, seat }
  }
  return null
}

/** `prefer` is the Team their link asked for. */
export function addMember(lobby: LobbyState, id: number, name: string, prefer: TeamId | null): void {
  lobby.members.push({ id, name, connected: true })
  pickHost(lobby)
  if (!lobby.playing) seatSomewhere(lobby, id, prefer)
}

export function removeMember(lobby: LobbyState, id: number): void {
  const at = seatOf(lobby, id)
  if (at) at.seat.member = null
  lobby.members = lobby.members.filter((m) => m.id !== id)
  pickHost(lobby)
}

/** The host stays while they're in the room, even briefly out of touch. server.ts says when that's been too long. */
export function pickHost(lobby: LobbyState): void {
  if (lobby.members.some((m) => m.id === lobby.host)) return
  lobby.host = lobby.members.find((m) => m.connected)?.id ?? null
}

/** People waiting get seats as they come free, in the order they came. */
export function seatWaiting(lobby: LobbyState, prefer: TeamId | null = null): void {
  for (const member of lobby.members) if (member.connected) seatSomewhere(lobby, member.id, prefer)
}

export function seatSomewhere(lobby: LobbyState, id: number, prefer: TeamId | null): void {
  if (seatOf(lobby, id)) return
  const order = prefer === null ? TEAMS : [prefer, ...TEAMS.filter((t) => t !== prefer)]
  for (const team of order) {
    const seat = lobby.seats[team].find((s) => s.kind === 'open' && s.member === null)
    if (!seat) continue
    seat.member = id
    return
  }
}

/** Returns why not, or null. */
export function sit(lobby: LobbyState, id: number, team: TeamId, index: number): string | null {
  const seat = lobby.seats[team][index]
  if (!seat || seat.kind !== 'open' || seat.member !== null) return "That seat isn't open"
  const old = seatOf(lobby, id)
  if (old) old.seat.member = null
  seat.member = id
  return null
}

/** Returns why not, or null. */
export function setSeat(lobby: LobbyState, team: TeamId, index: number, kind: SeatKind): string | null {
  const seat = lobby.seats[team][index]
  if (!seat || seat.member !== null) return 'Someone is sitting there'
  seat.kind = kind
  return null
}

export type Setup = { players: (PlayerSetup & { member: number | null })[] } | { problem: string }

export function setupMatch(lobby: LobbyState): Setup {
  const players: (PlayerSetup & { member: number | null })[] = []
  let computers = 0
  for (const team of TEAMS) {
    let size = 0
    for (const { kind, member } of lobby.seats[team]) {
      if (kind === 'closed') continue
      size++
      const person = lobby.members.find((m) => m.id === member)
      players.push(person
        ? { name: person.name, team, ai: false, member: person.id }
        : { name: `AI ${++computers}`, team, ai: true, member: null })
    }
    if (size === 0) return { problem: 'Both Teams need at least one open or AI seat' }
  }
  return { players }
}

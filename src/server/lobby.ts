// Before a match: a host, five seats a Team, and who sits where. Knows nothing about connections or how matches run.
//
//   the first person in is the host -> the host opens, closes or gives seats to AI -> people take open seats
//   -> the host starts -> open seats nobody took become AI
//
// With Roles a Team's three seats are its Hero, Army and Engineer, and AI takes whatever nobody does.
//
// While testing, people can take seats on both Teams.

import { ROLE_SEATS, type GameKind, type LobbyState, type Seat, type SeatKind } from '../lobby-state.ts'
import { TEAMS, type TeamId } from '../sim/basics.ts'
import type { HeroKind } from '../sim/content/heroes.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { MatchPlayer } from './matches.ts'

const emptySeat = (kind: SeatKind): Seat => ({ kind, member: null, lean: null, hero: null })
/** With Roles every seat is played: whoever isn't there is AI. */
const seatsFor = (game: GameKind): Seat[] =>
  game === 'roles' ? ROLE_SEATS.map(() => emptySeat('open')) : Array.from({ length: TUNING.maxTeamSize }, (_, i) => emptySeat(i === 0 ? 'open' : 'closed'))

export function createLobby(): LobbyState {
  return { host: null, members: [], seats: { 0: seatsFor('open'), 1: seatsFor('open') }, playing: false, game: 'open', test: 'off', difficulty: 'normal', roles: false, paused: false, speed: 1 }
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
  lobby.members.push({ id, name, connected: true, hero: 'champion' })
  pickHost(lobby)
  if (lobby.playing) return
  if (prefer !== null) openForInvited(lobby, prefer)
  seatSomewhere(lobby, id, prefer)
}

/** A link for a Team is an invitation to it, so a closed seat opens if that Team has none free. */
function openForInvited(lobby: LobbyState, team: TeamId): void {
  const seats = lobby.seats[team]
  if (seats.some((seat) => seat.kind === 'open' && seat.member === null)) return
  const closed = seats.find((seat) => seat.kind === 'closed')
  if (closed) closed.kind = 'open'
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

/** Everyone keeps their Team, as far as it has seats for them. */
export function setGame(lobby: LobbyState, game: GameKind): void {
  if (lobby.game === game) return
  lobby.game = game
  for (const team of TEAMS) {
    const members = lobby.seats[team].flatMap(({ member }) => member ?? [])
    const seats = seatsFor(game)
    members.slice(0, seats.length).forEach((member, i) => Object.assign(seats[i]!, { kind: 'open', member }))
    lobby.seats[team] = seats
  }
  seatWaiting(lobby)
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
  if (lobby.game === 'roles') return 'With Roles, AI plays whatever nobody takes'
  const seat = lobby.seats[team][index]
  if (!seat || seat.member !== null) return 'Someone is sitting there'
  seat.kind = kind
  return null
}

/** For when AI plays it. Returns why not, or null. */
export function changeSeat(lobby: LobbyState, team: TeamId, index: number, to: Partial<Pick<Seat, 'lean' | 'hero'>>): string | null {
  const seat = lobby.seats[team][index]
  if (!seat) return "There's no such seat"
  Object.assign(seat, to)
  return null
}

export type Setup = { players: (MatchPlayer & { member: number | null })[] } | { problem: string }

const AI_NAMES: Readonly<Record<TeamId, readonly string[]>> = { 0: ['Ada', 'Bo', 'Cleo', 'Dex', 'Eli'], 1: ['Fern', 'Gus', 'Hana', 'Ivo', 'Juno'] }

export function setupMatch(lobby: LobbyState): Setup {
  const players: (MatchPlayer & { member: number | null })[] = []
  for (const team of TEAMS) {
    let size = 0
    let computers = 0
    for (const [index, { kind, member, lean, hero }] of lobby.seats[team].entries()) {
      if (kind === 'closed') continue
      size++
      const person = lobby.members.find((m) => m.id === member)
      if (lobby.game === 'roles') {
        const role = ROLE_SEATS[index]!
        // until Army and Engineer have no Champion (tickets 27 and 28), theirs is the plain one, whose abilities they don't use
        const plays = (its: HeroKind | null): HeroKind | null => (role === 'hero' ? its : 'champion')
        players.push(person
          ? { name: person.name, team, ai: false, role, hero: plays(person.hero), member: person.id }
          : { name: `${AI_NAMES[team][computers++]} (AI)`, team, ai: true, role, lean: role, hero: plays(hero), member: null })
        continue
      }
      players.push(person
        ? { name: person.name, team, ai: false, hero: person.hero, member: person.id }
        : { name: `${AI_NAMES[team][computers++]} (AI)`, team, ai: true, lean, hero, member: null })
    }
    if (size === 0) return { problem: 'Both Teams need at least one open or AI seat' }
  }
  return { players }
}

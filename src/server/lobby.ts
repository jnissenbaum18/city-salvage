// Before a match: parties of friends, readying up, and the match queue.
//
//   join a party by its link -> everyone presses Ready -> the party enters the match queue
//   -> parties are combined into teams of up to five -> the match starts
//
// A party can turn off `fill` to play with only its own members. Then it starts straight away.
// Knows nothing about connections or how matches run.

import type { PlayerId } from '../sim/basics.ts'
import { BALANCE } from '../sim/content/index.ts'

export type Member = { id: PlayerId; name: string; ready: boolean }
export type Party = {
  code: string // the end of the link friends share
  members: Member[]
  fill: boolean
  state: { in: 'lobby' } | { in: 'queue'; since: number } | { in: 'match' }
}

/** Returns why they can't join, or null. */
export function joinParty(party: Party, id: PlayerId, name: string): string | null {
  if (party.state.in === 'match') return 'This party is already in a match'
  if (party.members.length >= BALANCE.maxPlayers) return 'This party is full'
  party.members.push({ id, name, ready: false })
  party.state = { in: 'lobby' } // the newcomer isn't ready, so the party leaves the queue
  return null
}

export function leaveParty(party: Party, id: PlayerId, now: number): void {
  party.members = party.members.filter((m) => m.id !== id)
  checkReady(party, now) // whoever is left might all be ready
}

export function setReady(party: Party, id: PlayerId, ready: boolean, now: number): void {
  const member = party.members.find((m) => m.id === id)
  if (!member || party.state.in === 'match') return
  member.ready = ready
  checkReady(party, now)
}

/** Any member can change it. */
export function setFill(party: Party, fill: boolean): void {
  if (party.state.in !== 'match') party.fill = fill
}

export function backToLobby(party: Party): void {
  party.state = { in: 'lobby' }
  for (const member of party.members) member.ready = false
}

function checkReady(party: Party, now: number): void {
  if (party.state.in === 'match') return
  const allReady = party.members.length > 0 && party.members.every((m) => m.ready)
  if (!allReady) party.state = { in: 'lobby' }
  else if (party.state.in === 'lobby') party.state = { in: 'queue', since: now }
}

/** Which parties should start a match together now. Whoever has waited longest is matched first. */
export function makeTeams(parties: Iterable<Party>, now: number): Party[][] {
  const since = (p: Party) => (p.state.in === 'queue' ? p.state.since : Infinity)
  const waiting = [...parties].filter((p) => p.state.in === 'queue').sort((a, b) => since(a) - since(b))
  const teams: Party[][] = waiting.filter((p) => !p.fill).map((p) => [p])
  let filling = waiting.filter((p) => p.fill)
  while (filling.length > 0) {
    const first = filling[0]!
    const team: Party[] = []
    let size = 0
    for (const p of filling)
      if (size + p.members.length <= BALANCE.maxPlayers) {
        team.push(p)
        size += p.members.length
      }
    const ready = size === BALANCE.maxPlayers || now - since(first) >= BALANCE.fillWait
    if (ready) teams.push(team)
    filling = filling.filter((p) => (ready ? !team.includes(p) : p !== first))
  }
  return teams
}

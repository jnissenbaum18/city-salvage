// Everyone connected, their parties, and the matches being played. Knows nothing about WebSockets: a Connection
// is anything that can send text, so scenarios can use an in-memory one.

import { seconds, type PlayerId } from '../sim/basics.ts'
import type { Match } from '../sim/match.ts'
import { parseToServer, type ToClient, type ToServer } from '../protocol.ts'
import { backToLobby, joinParty, leaveParty, makeTeams, setFill, setReady, type Member, type Party } from './lobby.ts'

export type Connection = { send(text: string): void; close(): void }

export type GameServer = {
  receive(from: Connection, text: string): void
  disconnected(connection: Connection): void
  /** Called TICKS_PER_SECOND times a second. */
  step(): void
}

/** `mappedSent` is how many Mapped surfaces this connection already has. */
type Client = { id: PlayerId; party: Party; connection: Connection; mappedSent: number }
type Room = { match: Match; parties: Party[]; emptySince: number | null }

const EMPTY_ROOM_LASTS = seconds(3 * 60) // long enough to reconnect

export function createServer(startMatch: (players: Member[]) => Match): GameServer {
  let now = 0
  let nextPlayer = 1
  const parties = new Map<string, Party>()
  const clients = new Map<Connection, Client>()
  /** Tokens are secret and prove who you are when reconnecting. Ids are shown to everyone. */
  const ids = new Map<string, PlayerId>()
  const rooms = new Set<Room>()

  const send = (to: Connection, message: ToClient) => to.send(JSON.stringify(message))
  const clientsOf = (party: Party) => [...clients.values()].filter((c) => c.party === party)
  const roomOf = (party: Party) => [...rooms].find((r) => r.parties.includes(party))
  const tellParty = (party: Party) => { for (const c of clientsOf(party)) send(c.connection, { type: 'party', party }) }

  function join(connection: Connection, { party: code, token, name }: Extract<ToServer, { type: 'join' }>): void {
    const id = ids.get(token) ?? `player-${nextPlayer++}`
    ids.set(token, id)
    const party: Party = parties.get(code) ?? { code, members: [], fill: true, state: { in: 'lobby' } }

    // The same person in a second tab, or after a dropped connection nobody noticed, replaces the first.
    const old = [...clients.values()].find((c) => c.id === id)
    if (old) {
      if (old.party === party) clients.delete(old.connection)
      else disconnected(old.connection)
      old.connection.close()
    }

    if (!party.members.some((m) => m.id === id)) {
      const refused = joinParty(party, id, name)
      if (refused !== null) {
        send(connection, { type: 'refused', reason: refused })
        connection.close()
        return
      }
    }
    parties.set(code, party)
    clients.set(connection, { id, party, connection, mappedSent: 0 })
    roomOf(party)?.match.reconnect(id)
    send(connection, { type: 'joined', you: id })
    tellParty(party)
  }

  function disconnected(connection: Connection): void {
    const client = clients.get(connection)
    if (!client) return
    clients.delete(connection)
    const { party, id } = client
    const room = roomOf(party)
    if (room) {
      room.match.disconnect(id) // keeps their place in the party, so they can come back
      return
    }
    leaveParty(party, id, now)
    if (party.members.length === 0) parties.delete(party.code)
    tellParty(party)
  }

  function stepRoom(room: Room): void {
    room.match.tick()
    const here = room.parties.flatMap(clientsOf)
    for (const client of here) {
      const view = room.match.view(client.id, client.mappedSent)
      client.mappedSent += view.newlyMapped.length
      send(client.connection, { type: 'view', view })
    }
    if (here.length > 0) room.emptySince = null
    else room.emptySince ??= now
    if (room.match.outcome() || (room.emptySince !== null && now - room.emptySince >= EMPTY_ROOM_LASTS)) close(room)
  }

  /** Everyone still here goes back to their party's lobby. The final view has already been sent. */
  function close(room: Room): void {
    // PASS 6: record the outcome and how many played, to see whether content/team-size.ts is fair.
    rooms.delete(room)
    for (const party of room.parties) {
      const here = clientsOf(party)
      party.members = party.members.filter((m) => here.some((c) => c.id === m.id))
      backToLobby(party)
      if (party.members.length === 0) parties.delete(party.code)
      tellParty(party)
    }
  }

  return {
    receive(from, text) {
      const message = parseToServer(text)
      if (!message) return
      const client = clients.get(from)
      if (message.type === 'join') {
        if (!client) join(from, message)
        return
      }
      if (!client) return
      const { party, id } = client
      switch (message.type) {
        case 'ready': setReady(party, id, message.ready, now); tellParty(party); return
        case 'fill': setFill(party, message.fill); tellParty(party); return
        case 'input': roomOf(party)?.match.setInput(id, message.input); return
        case 'command': roomOf(party)?.match.send(id, message.command)
      }
    },
    disconnected,
    step() {
      now++
      for (const team of makeTeams(parties.values(), now)) {
        rooms.add({ match: startMatch(team.flatMap((p) => p.members)), parties: team, emptySince: null })
        for (const party of team) {
          party.state = { in: 'match' }
          for (const client of clientsOf(party)) client.mappedSent = 0
          tellParty(party)
        }
      }
      for (const room of rooms) stepRoom(room) // PASS 6: catch errors, so one broken match can't stop the others
    },
  }
}

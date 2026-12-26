// Everyone connected, their rooms, and the matches being played. Knows nothing about WebSockets: a Connection
// is anything that can send text, so scenarios use in-memory ones.

import { changesBetween } from '../changes.ts'
import { parseToServer, type ToClient, type ToServer } from '../protocol.ts'
import { TICKS_PER_SECOND, type PlayerId } from '../sim/basics.ts'
import type { Match } from '../sim/match.ts'
import type { View } from '../sim/view.ts'
import type { PlayerSetup } from '../sim/world.ts'
import { addMember, createLobby, pickHost, removeMember, seatSomewhere, setSeat, setupMatch, sit, type LobbyState } from './lobby.ts'

export type Connection = { send(text: string): void; close(): void }

export type GameServer = {
  receive(from: Connection, text: string): void
  disconnected(connection: Connection): void
  /** Called TICKS_PER_SECOND times a second. */
  step(): void
}

/** Ten updates a second: clients draw smoothly in between. */
export const TICKS_PER_UPDATE = TICKS_PER_SECOND / 10
const EMPTY_ROOM_LASTS = TICKS_PER_SECOND * 3 * 60 // long enough to come back

/** `sent` is the View this connection has, so that only changes follow. */
type Client = { id: number; room: Room; connection: Connection; sent: View | null }

type Room = {
  code: string
  lobby: LobbyState
  /** Tokens are secret and say who someone is. Ids are shown to everyone. */
  tokens: Map<string, number>
  clients: Map<number, Client>
  playing: { match: Match; playerOf: Map<number, PlayerId> } | null
  emptySince: number | null
}

export function createServer(startMatch: (players: PlayerSetup[]) => Match): GameServer {
  let now = 0
  let nextMember = 1
  const rooms = new Map<string, Room>()
  const clients = new Map<Connection, Client>()

  const send = (client: Client, message: ToClient) => client.connection.send(JSON.stringify(message))
  const tellRoom = (room: Room) => { for (const client of room.clients.values()) send(client, { type: 'lobby', lobby: room.lobby }) }

  function join(connection: Connection, { room: code, token, name, team }: Extract<ToServer, { type: 'join' }>): void {
    let room = rooms.get(code)
    if (!room) {
      room = { code, lobby: createLobby(), tokens: new Map(), clients: new Map(), playing: null, emptySince: null }
      rooms.set(code, room)
    }
    let id = room.tokens.get(token)
    const member = room.lobby.members.find((m) => m.id === id)
    if (id !== undefined && member) {
      const old = room.clients.get(id)
      if (old) {
        send(old, { type: 'refused', reason: 'This place was opened in another window' })
        clients.delete(old.connection)
        old.connection.close()
      }
      member.connected = true
      pickHost(room.lobby)
    } else {
      id = nextMember++
      room.tokens.set(token, id)
      addMember(room.lobby, id, name.trim(), team)
    }

    const client: Client = { id, room, connection, sent: null }
    clients.set(connection, client)
    room.clients.set(id, client)
    room.emptySince = null
    send(client, { type: 'joined', you: id })
    tellRoom(room)

    const player = room.playing?.playerOf.get(id)
    if (room.playing && player !== undefined) {
      room.playing.match.setConnected(player, true)
      showMatch(client, room.playing.match, player)
    }
  }

  function showMatch(client: Client, match: Match, player: PlayerId): void {
    send(client, { type: 'match', map: match.map })
    client.sent = match.view(player)
    send(client, { type: 'view', view: client.sent })
  }

  function disconnected(connection: Connection): void {
    const client = clients.get(connection)
    if (!client) return
    clients.delete(connection)
    const { room, id } = client
    room.clients.delete(id)

    const player = room.playing?.playerOf.get(id)
    if (room.playing && player !== undefined) {
      // keeps their seat, so they can come back
      const member = room.lobby.members.find((m) => m.id === id)
      if (member) member.connected = false
      room.playing.match.setConnected(player, false)
      pickHost(room.lobby)
    } else {
      forget(room, id)
    }
    if (room.clients.size === 0) room.emptySince = now
    tellRoom(room)
  }

  function forget(room: Room, id: number): void {
    removeMember(room.lobby, id)
    for (const [token, member] of room.tokens) if (member === id) room.tokens.delete(token)
  }

  function start(room: Room, by: Client): void {
    const setup = setupMatch(room.lobby)
    if ('problem' in setup) {
      send(by, { type: 'notice', text: setup.problem })
      return
    }
    const match = startMatch(setup.players.map(({ name, team, ai }) => ({ name, team, ai })))
    const playerOf = new Map<number, PlayerId>()
    setup.players.forEach(({ member }, index) => { if (member !== null) playerOf.set(member, index as PlayerId) })
    room.playing = { match, playerOf }
    room.lobby.playing = true
    tellRoom(room)
    for (const client of room.clients.values()) {
      const player = playerOf.get(client.id)
      if (player !== undefined) showMatch(client, match, player)
    }
  }

  function end(room: Room): void {
    room.playing = null
    room.lobby.playing = false
    for (const member of room.lobby.members.filter((m) => !m.connected)) forget(room, member.id)
    for (const member of room.lobby.members) seatSomewhere(room.lobby, member.id, null)
    for (const client of room.clients.values()) client.sent = null
    tellRoom(room)
  }

  function handle(client: Client, message: Exclude<ToServer, { type: 'join' }>): void {
    const { room, id } = client
    const { lobby, playing } = room
    if (message.type === 'order') {
      const player = playing?.playerOf.get(id)
      if (playing && player !== undefined) playing.match.send(player, message.order)
      return
    }
    const host = lobby.host === id
    if (message.type === 'end') {
      if (host && playing) end(room)
      return
    }
    if (playing) return // the lobby is frozen during a match

    let problem: string | null = null
    switch (message.type) {
      case 'start':
        if (host) start(room, client)
        return
      case 'name': {
        const member = lobby.members.find((m) => m.id === id)
        if (member) member.name = message.name.trim()
        break
      }
      case 'sit':
        problem = sit(lobby, id, message.team, message.seat)
        break
      case 'setSeat':
        problem = host ? setSeat(lobby, message.team, message.seat, message.kind) : 'Only the host can change seats'
        if (!problem && message.kind === 'open') for (const member of lobby.members) seatSomewhere(lobby, member.id, message.team)
    }
    if (problem) send(client, { type: 'notice', text: problem })
    else tellRoom(room)
  }

  function stepRoom(room: Room): void {
    if (room.emptySince !== null && (!room.playing || now - room.emptySince >= EMPTY_ROOM_LASTS)) {
      rooms.delete(room.code)
      return
    }
    if (!room.playing) return
    const { match, playerOf } = room.playing
    match.tick()
    if (now % TICKS_PER_UPDATE !== 0) return
    for (const client of room.clients.values()) {
      const player = playerOf.get(client.id)
      if (player === undefined || !client.sent) continue
      const view = match.view(player)
      send(client, { type: 'changes', changes: changesBetween(client.sent, view) })
      client.sent = view
    }
  }

  return {
    receive(from, text) {
      const message = parseToServer(text)
      if (!message) return
      const client = clients.get(from)
      if (message.type === 'join') {
        if (!client) join(from, message)
      } else if (client) {
        handle(client, message)
      }
    },
    disconnected,
    step() {
      now++
      for (const room of rooms.values()) {
        try {
          stepRoom(room)
        } catch (error) {
          console.error(`Room ${room.code} failed:`, error) // one broken match can't stop the others
        }
      }
    },
  }
}

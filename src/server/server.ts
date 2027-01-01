// Everyone connected, their rooms, and the matches being played. Knows nothing about WebSockets: a Connection
// is anything that can send text, so scenarios use in-memory ones.

import { randomUUID } from 'node:crypto'
import { changesBetween } from '../changes.ts'
import type { Dev } from '../dev-messages.ts'
import type { LobbyState } from '../lobby-state.ts'
import type { OpenLink, Sharing, WayBack } from '../sharing-state.ts'
import { parseToServer, type ToClient, type ToServer } from '../protocol.ts'
import { TICKS_PER_SECOND, type PlayerId, type Point } from '../sim/basics.ts'
import { TUNING } from '../sim/content/tuning.ts'
import { worldSize, type Grid } from '../sim/map/shape.ts'
import type { Match } from '../sim/match.ts'
import type { View } from '../sim/view.ts'
import type { MatchOptions, MatchPlayer } from './matches.ts'
import { addMember, changeSeat, createLobby, pickHost, removeMember, seatOf, seatWaiting, setGame, setSeat, setupMatch, sit } from './lobby.ts'
import { createSharer, NOT_SHARING } from './sharing.ts'

export type Connection = {
  /**
   * `home` is a page of ours open on the computer running the game: only that may share a lobby, or hear about it.
   * `outside` came through the public link, and may only enter the room being shared. Left out, it's neither.
   */
  from?: 'home' | 'outside' | undefined
  send(text: string): void
  close(): void
  /** Whether what's been sent is still waiting to leave. Updates then wait, and the next has all that changed. */
  behind?(): boolean
}

export type GameServer = {
  receive(from: Connection, text: string): void
  disconnected(connection: Connection): void
  /** Called TICKS_PER_SECOND times a second. */
  step(): void
}

/** Ten updates a second: clients draw smoothly in between. */
export const TICKS_PER_UPDATE = TICKS_PER_SECOND / 10
/** What one person may ask of dev mode: this many at once, then this many more a second. */
const DEV_ASKS = { atOnce: 20, aSecond: 8 }
const EMPTY_ROOM_LASTS = TICKS_PER_SECOND * 3 * 60 // long enough to come back
/** A dropped connection or reload shorter than this costs nothing: not the seat, the name or being host. */
export const AWAY_GRACE = TICKS_PER_SECOND * 60

/** With `dev`, anyone playing in it can use dev mode (dev/match.ts). */
type Playable = Match & { dev?: Dev }

/** `sent` is the View this connection has, so that only changes follow. */
type Client = { id: number; room: Room; connection: Connection; sent: View | null; /** What it last heard about dev mode. */ sentDev: string | null; /** How often it may still ask something of dev mode, as of a tick. */ asks: { left: number; at: number }; /** What it last heard about sharing. */ heard: string }

type Room = {
  code: string
  lobby: LobbyState
  /** Tokens are secret and say who someone is. Ids are shown to everyone. */
  tokens: Map<string, number>
  clients: Map<number, Client>
  /** `due` is the ticks owed, which a speed can make a fraction. */
  playing: { match: Playable; playerOf: Map<number, PlayerId>; over: boolean; due: number; /** Something changed that people should see, even while it's paused. */ changed: boolean; /** The last thing that went wrong in it. */ fault: string | null } | null
  emptySince: number | null
  /** When each person out of touch dropped out, until it's been too long. */
  awaySince: Map<number, number>
  /** Which public link each person last came in through, for those who did. */
  through: Map<number, number>
  /** Codes that give someone their place back, and whose. As secret as tokens. */
  waysBack: Map<string, number>
}

function onMap(map: Grid, { x, y }: Point): boolean {
  const { width, height } = worldSize(map)
  return x <= width && y <= height
}

export function createServer(startMatch: (players: MatchPlayer[], options: MatchOptions) => Playable, openLink: OpenLink | null = null): GameServer {
  let now = 0
  let nextMember = 1
  const rooms = new Map<string, Room>()
  const clients = new Map<Connection, Client>()
  /** What each connection may still say, as of a tick. */
  const allowance = new Map<Connection, { left: number; at: number }>()

  /** Counted before anything is read, as reading is most of what a flood costs. */
  function mayListen(to: Connection): boolean {
    const { messageBurst, messagesATick } = TUNING.limits
    let may = allowance.get(to)
    if (!may) allowance.set(to, (may = { left: messageBurst, at: now }))
    may.left = Math.min(messageBurst, may.left + (now - may.at) * messagesATick)
    may.at = now
    if (may.left < 1) return false
    may.left--
    return true
  }

  const send = (client: Client, message: ToClient) => client.connection.send(JSON.stringify(message))
  const tellRoom = (room: Room) => {
    for (const client of room.clients.values()) send(client, { type: 'lobby', lobby: room.lobby })
    tellHome(room)
  }

  const sharer = createSharer(openLink, (code) => {
    const room = rooms.get(code)
    if (!room) return
    if (!sharer.open(code)) sendAway(room)
    tellHome(room)
  })

  /** The public address and the ways back go to pages at home, and to nobody else. */
  function tellHome(room: Room): void {
    const homes = [...room.clients.values()].filter((client) => client.connection.from === 'home')
    if (homes.length === 0) return
    const sharing: Sharing = sharer.room() === room.code ? { ...sharer.state(), cutOff: cutOff(room) } : NOT_SHARING
    const heard = JSON.stringify(sharing)
    for (const client of homes) {
      if (client.heard === heard) continue
      client.heard = heard
      send(client, { type: 'sharing', sharing })
    }
  }

  /** Everyone who came through the public link, once it's stopped. */
  function sendAway(room: Room): void {
    for (const client of [...room.clients.values()]) {
      if (client.connection.from !== 'outside') continue
      send(client, { type: 'refused', reason: 'The host stopped sharing this game. To come back, ask them for a new link.' })
      disconnected(client.connection)
      client.connection.close()
    }
  }

  function share(client: Client, on: boolean): void {
    if (client.connection.from !== 'home') {
      send(client, { type: 'notice', text: 'Only someone at the computer running the game can share it' })
      return
    }
    const { code } = client.room
    const shared = sharer.room()
    if (on && shared !== null && shared !== code && sharer.open(shared)) {
      send(client, { type: 'notice', text: 'Another lobby on this computer is being shared. Stop sharing that one first' })
    } else if (on) {
      sharer.start(code)
    } else if (shared === code) {
      sharer.stop()
    }
  }

  function join(connection: Connection, { room: code, token, name, team, back }: Extract<ToServer, { type: 'join' }>): void {
    let room = rooms.get(code)
    if (connection.from === 'outside' && !(room && sharer.open(code))) {
      // the same whether there's such a room or not
      connection.send(JSON.stringify({ type: 'refused', reason: "This link doesn't lead to a game that's being shared. Ask the host for a new one." } satisfies ToClient))
      connection.close()
      return
    }
    if (!room) {
      room = { code, lobby: createLobby(), tokens: new Map(), clients: new Map(), playing: null, emptySince: null, awaySince: new Map(), through: new Map(), waysBack: new Map() }
      rooms.set(code, room)
    }
    if (back !== undefined) comeBack(room, back, token)
    let id = room.tokens.get(token)
    const member = room.lobby.members.find((m) => m.id === id)
    if (id !== undefined && member) {
      const old = room.clients.get(id)
      if (old) {
        send(old, { type: 'refused', reason: 'This place was opened in another window. Reload here to take it back.' })
        clients.delete(old.connection)
        old.connection.close()
      }
      member.connected = true
      room.awaySince.delete(id)
      dropWayBack(room, id)
      pickHost(room.lobby)
      if (!room.playing) seatWaiting(room.lobby)
    } else {
      id = nextMember++
      room.tokens.set(token, id)
      addMember(room.lobby, id, name.trim(), team)
    }

    const client: Client = { id, room, connection, sent: null, sentDev: null, asks: { left: DEV_ASKS.atOnce, at: now }, heard: '' }
    clients.set(connection, client)
    room.clients.set(id, client)
    room.emptySince = null
    if (connection.from === 'outside') room.through.set(id, sharer.links())
    else room.through.delete(id)
    send(client, { type: 'joined', you: id })
    tellRoom(room)

    const player = room.playing?.playerOf.get(id)
    if (room.playing && player !== undefined) {
      room.playing.match.setConnected(player, true)
      showMatch(client, room.playing.match, player)
    }
  }

  /** Makes this browser's token the one of the person the code was made for. A code that isn't good changes nothing. */
  function comeBack(room: Room, code: string, token: string): void {
    const id = room.waysBack.get(code)
    if (id === undefined) return
    const already = room.tokens.get(token)
    // someone with a seat keeps their own, and the code still works for whoever it was meant for
    if (already !== undefined && seatOf(room.lobby, already)) return
    if (already !== undefined && !room.clients.has(already)) forget(room, already)
    dropTokens(room, id)
    room.tokens.set(token, id)
  }

  function dropWayBack(room: Room, id: number): void {
    for (const [code, whose] of room.waysBack) if (whose === id) room.waysBack.delete(code)
  }

  function dropTokens(room: Room, id: number): void {
    for (const [token, whose] of room.tokens) if (whose === id) room.tokens.delete(token)
  }

  /** People in the match whose link has stopped, with a way back for each. It's the same one until it's used or they're back. */
  function cutOff(room: Room): WayBack[] {
    if (!room.playing || !sharer.state().link) return []
    const made = new Map([...room.waysBack].map(([way, id]) => [id, way]))
    const ways: WayBack[] = []
    for (const { id, name, connected } of room.lobby.members) {
      const at = seatOf(room.lobby, id)
      const link = room.through.get(id)
      if (connected || !at || link === undefined || link === sharer.links()) continue
      const way = { name, team: at.team, code: made.get(id) ?? randomUUID() }
      room.waysBack.set(way.code, id)
      ways.push(way)
    }
    return ways
  }

  function showMatch(client: Client, match: Playable, player: PlayerId): void {
    send(client, { type: 'match', map: match.mapFor(player) })
    client.sent = match.view(player)
    send(client, { type: 'view', view: client.sent })
    client.sentDev = null
    tellDev(client, match, player)
  }

  /** What's on in dev mode, when it's not what they were last told. Nothing until somebody in the match has used it. */
  function tellDev(client: Client, { dev }: Playable, player: PlayerId): void {
    const state = dev?.state(player)
    if (!state) return
    const now = JSON.stringify(state)
    if (now === client.sentDev) return
    client.sentDev = now
    send(client, { type: 'dev', dev: state })
  }

  function disconnected(connection: Connection): void {
    allowance.delete(connection)
    const client = clients.get(connection)
    if (!client) return
    clients.delete(connection)
    const { room, id } = client
    room.clients.delete(id)

    const player = room.playing?.playerOf.get(id)
    const member = room.lobby.members.find((m) => m.id === id)
    if (member) member.connected = false
    room.awaySince.set(id, now)
    if (room.playing && player !== undefined) room.playing.match.setConnected(player, false)
    if (room.clients.size === 0) room.emptySince = now
    tellRoom(room)
  }

  function checkAway(room: Room): void {
    let changed = false
    for (const [id, since] of room.awaySince) {
      if (now - since < AWAY_GRACE) continue
      room.awaySince.delete(id)
      changed = true
      if (room.playing?.playerOf.has(id)) {
        // keeps their seat for the match, but someone here has to be able to end it
        if (room.lobby.host === id) room.lobby.host = room.lobby.members.find((m) => m.connected)?.id ?? null
      } else {
        forget(room, id)
        if (!room.playing) seatWaiting(room.lobby)
      }
    }
    if (changed) tellRoom(room)
  }

  function forget(room: Room, id: number): void {
    room.awaySince.delete(id)
    removeMember(room.lobby, id)
    room.through.delete(id)
    dropWayBack(room, id)
    dropTokens(room, id)
  }

  function start(room: Room, by: Client): void {
    const setup = setupMatch(room.lobby)
    if ('problem' in setup) {
      send(by, { type: 'notice', text: setup.problem })
      return
    }
    const { difficulty, roles, game, mapKind } = room.lobby
    // a combat test gives everyone everything, which Roles don't
    const test = game === 'roles' ? 'off' : room.lobby.test
    const match = startMatch(setup.players.map(({ member: _member, ...player }) => player), { test, difficulty, roles, land: game === 'roles' ? mapKind : 'wild' })
    const playerOf = new Map<number, PlayerId>()
    setup.players.forEach(({ member }, index) => { if (member !== null) playerOf.set(member, index as PlayerId) })
    room.playing = { match, playerOf, over: false, due: 0, changed: false, fault: null }
    for (const [id, player] of playerOf) if (!room.clients.has(id)) match.setConnected(player, false)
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
    room.lobby.paused = false
    room.lobby.speed = 1
    // whoever dropped out a moment ago still has their 60 seconds
    for (const member of room.lobby.members.filter((m) => !m.connected && !room.awaySince.has(m.id))) forget(room, member.id)
    seatWaiting(room.lobby)
    for (const client of room.clients.values()) client.sent = null
    tellRoom(room)
  }

  function handle(client: Client, message: Exclude<ToServer, { type: 'join' }>): void {
    const { room, id } = client
    const { lobby, playing } = room
    if (message.type === 'share') {
      share(client, message.on)
      return
    }
    if (message.type === 'order') {
      const player = playing?.playerOf.get(id)
      if (!playing || player === undefined) return
      if (lobby.paused) {
        send(client, { type: 'notice', text: 'The match is paused. P carries on' })
        return
      }
      const { order } = message
      if ('to' in order && !onMap(playing.match.grid, order.to)) return
      playing.match.send(player, order)
      return
    }
    if (message.type === 'dev') {
      const player = playing?.playerOf.get(id)
      if (!playing?.match.dev || player === undefined || playing.over) return
      const { dev } = playing.match
      const { why, look } = mayAsk(client) ? dev.act(player, message.act) : { why: "That's too fast. Wait a moment" }
      const state = dev.state(player)
      if (state) send(client, { type: 'dev', dev: state, ...(why && { why }), ...(look && { look }) })
      playing.changed = true
      return
    }
    const host = lobby.host === id
    if (message.type === 'pause' || message.type === 'speed') {
      if (!playing || !playing.playerOf.has(id) || playing.over) return
      if (message.type === 'pause') {
        lobby.paused = message.paused
      } else {
        if (playing.playerOf.size > 1) {
          send(client, { type: 'notice', text: 'Speed can only change when one person is playing' })
          return
        }
        lobby.speed = message.speed
      }
      tellRoom(room)
      return
    }
    if (message.type === 'end') {
      if (host && playing) end(room)
      return
    }
    if (message.type === 'start' && playing?.over) {
      // play again: straight into the next, with the same seats
      if (!host) return
      end(room)
      start(room, client)
      return
    }
    if (playing) return // the lobby is frozen during a match

    let problem: string | null = null
    switch (message.type) {
      case 'start':
        if (host) start(room, client)
        return
      case 'setTest':
        if (host) lobby.test = message.test
        else problem = 'Only the host can change that'
        break
      case 'setDifficulty':
        if (host) lobby.difficulty = message.difficulty
        else problem = 'Only the host can change that'
        break
      case 'setMapKind':
        if (host) lobby.mapKind = message.mapKind
        else problem = 'Only the host can change that'
        break
      case 'setGame':
        if (host) setGame(lobby, message.game)
        else problem = 'Only the host can change that'
        break
      case 'setRoles':
        if (host) lobby.roles = message.roles
        else problem = 'Only the host can change that'
        break
      case 'setLean':
        problem = host ? changeSeat(lobby, message.team, message.seat, { lean: message.lean }) : 'Only the host can change that'
        break
      case 'setSeatHero':
        problem = host ? changeSeat(lobby, message.team, message.seat, { hero: message.hero }) : 'Only the host can change that'
        break
      case 'hero': {
        const member = lobby.members.find((m) => m.id === id)
        if (member) member.hero = message.hero
        break
      }
      case 'name': {
        const member = lobby.members.find((m) => m.id === id)
        if (member) member.name = message.name.trim()
        break
      }
      case 'sit':
        problem = sit(lobby, id, message.team, message.seat)
        if (!problem) seatWaiting(lobby)
        break
      case 'setSeat':
        problem = host ? setSeat(lobby, message.team, message.seat, message.kind) : 'Only the host can change seats'
        if (!problem && message.kind === 'open') seatWaiting(lobby, message.team)
    }
    if (problem) send(client, { type: 'notice', text: problem })
    else tellRoom(room)
  }

  function mayAsk({ asks }: Client): boolean {
    asks.left = Math.min(DEV_ASKS.atOnce, asks.left + ((now - asks.at) * DEV_ASKS.aSecond) / TICKS_PER_SECOND)
    asks.at = now
    if (asks.left < 1) return false
    asks.left--
    return true
  }

  function stepRoom(room: Room): void {
    checkAway(room)
    if (room.emptySince !== null && now - room.emptySince >= (room.playing ? EMPTY_ROOM_LASTS : AWAY_GRACE)) {
      rooms.delete(room.code)
      if (sharer.room() === room.code) sharer.stop() // nobody is left to share it
      return
    }
    if (!room.playing) return
    const { match } = room.playing
    // with nobody here to press P again, a pause would never end
    if (room.lobby.paused && room.clients.size > 0) {
      if (match.dev?.busy()) match.tick() // only sets it up
      if (room.playing.changed && now % TICKS_PER_UPDATE === 0) sendUpdates(room)
      return
    }
    room.playing.due += room.lobby.speed
    while (room.playing.due >= 1) {
      room.playing.due--
      match.tick()
    }
    if (now % TICKS_PER_UPDATE === 0) sendUpdates(room)
  }

  function sendUpdates(room: Room): void {
    if (!room.playing) return
    const { match, playerOf } = room.playing
    room.playing.changed = match.dev?.busy() ?? false
    for (const client of room.clients.values()) {
      const player = playerOf.get(client.id)
      if (player === undefined || !client.sent || client.connection.behind?.()) continue
      const view = match.view(player)
      if (view.result) room.playing.over = true
      send(client, { type: 'changes', changes: changesBetween(client.sent, view) })
      client.sent = view
      tellDev(client, match, player)
    }
    match.updateSent()
  }

  return {
    receive(from, text) {
      if (!mayListen(from)) return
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
          // one broken match can't stop the others, or fill the disk with what it says 30 times a second
          const fault = String(error)
          if (room.playing?.fault === fault) continue
          if (room.playing) room.playing.fault = fault
          console.error(`Room ${room.code} failed:`, error)
        }
      }
    },
  }
}

// Pretend browsers, connected to the real server and rules in memory.

import type { MatchOptions } from '../src/server/matches.ts'
import type { ToClient, ToServer } from '../src/protocol.ts'
import type { OpenLink } from '../src/sharing-state.ts'
import { createServer, TICKS_PER_UPDATE, type Connection } from '../src/server/server.ts'
import { distance, type EntityId, type PlayerId, type Point, type TeamId } from '../src/sim/basics.ts'
import { isHero } from '../src/sim/content/heroes.ts'
import { MAP } from '../src/sim/content/map.ts'
import { generateMap } from '../src/sim/map/generate.ts'
import { worldSize } from '../src/sim/map/shape.ts'
import type { GameMap } from '../src/sim/map/types.ts'
import { devMatch, type DevMatch } from '../src/server/dev/match.ts'
import { createRandom } from '../src/sim/random.ts'
import type { Match } from '../src/sim/match.ts'
import { kindOf } from '../src/sim/content/kinds.ts'
import { createWorld, refreshTerrain, type Body, type PlayerSetup, type World } from '../src/sim/world.ts'
import { createState, receive } from '../src/client/state.ts'

const WORLD = worldSize(MAP)

export type Scenarios = Record<string, () => void | Promise<void>>

export function check(what: string, ok: boolean): void {
  if (!ok) throw new Error(`Expected: ${what}`)
}

export function same(what: string, actual: unknown, expected: unknown): void {
  const [got, wanted] = [JSON.stringify(actual), JSON.stringify(expected)]
  if (got !== wanted) throw new Error(`${what}: expected ${wanted?.slice(0, 300)}, got ${got?.slice(0, 300)}`)
}

export function near(what: string, actual: number, expected: number, within: number): void {
  if (Math.abs(actual - expected) > within) throw new Error(`${what}: expected ${expected} give or take ${within}, got ${actual}`)
}

const made = new Map<number, GameMap[]>()
/** As many maps as asked for, by seed from 0: the usual ones for 1 a side, and the bigger for 3. Each is made once, however many groups ask. */
export function mapsFor(aSide: number, count: number): GameMap[] {
  const some = made.get(aSide) ?? []
  made.set(aSide, some)
  while (some.length < count) some.push(generateMap(createRandom(some.length), aSide))
  return some.slice(0, count)
}

export const person = (team: TeamId, name = 'Someone'): PlayerSetup => ({ name, team, ai: false })

export function noFinds(world: World): void {
  world.finds = []
  world.nextFinds = world.bigFind.landsAt = Infinity
}

/** Every crossing open, for good. */
export function noGates(world: World): void {
  for (const { guards } of world.gates) for (const id of guards) world.entities.delete(id)
  world.gates = []
  world.map.thorns = []
}

/** Flat ground with nothing on it but the Cores. */
export function openWorld(players: PlayerSetup[] = [person(0), person(1)], seed = 7): World {
  const world = createWorld(seed, players)
  world.map.rocks = []
  world.map.mountains = []
  world.map.rivers = []
  noGates(world)
  // no crossings, so Camps are as they are on any open map
  world.ownCamps = false
  world.map.nodes = []
  world.camps = []
  world.map.lairs = []
  world.lord = null
  world.relics = []
  noFinds(world)
  world.waves.nextAt = Infinity
  for (const [id, entity] of world.entities) if (entity.shape === 'body' && !isHero(entity.kind)) world.entities.delete(id)
  refreshTerrain(world)
  return world
}

/** A world for walking in: nothing in it hurts anything. */
export function peaceful(world: World): World {
  if (world.gates.length) {
    noGates(world)
    refreshTerrain(world)
  }
  world.camps = []
  world.lord = null
  world.relics = []
  noFinds(world)
  world.waves.nextAt = Infinity
  for (const [id, entity] of world.entities) {
    if (entity.shape === 'body' && !isHero(entity.kind)) world.entities.delete(id)
    else if (kindOf(entity.kind).attack) entity.readyAt = Infinity
  }
  return world
}

export function champion(world: World, player: number): Body {
  const id = world.players.get(player as PlayerId)?.champion as EntityId
  const entity = world.entities.get(id)
  if (entity?.shape !== 'body') throw new Error(`Player ${player} has no Champion`)
  return entity
}

export const put = (at: Body, to: Point): void => {
  at.x = to.x
  at.y = to.y
  at.post = { x: to.x, y: to.y }
}
/** Of the map for up to two a Team. On the bigger one it's only a place. */
export const MIDDLE: Point = { x: WORLD.width / 2, y: WORLD.height / 2 }
/** And the tile it's the corner of. */
export const MID: Point = { x: MAP.width / 2, y: MAP.height / 2 }
export const away = distance

/** As the real server's matches, which can use dev mode, but never slowed by the clock of the computer they're on. */
export const steady = (world: World): DevMatch => devMatch(world, undefined, () => 0)

export function startServer(makeWorld: (players: PlayerSetup[], options: MatchOptions) => World = (players) => openWorld(players), openLink: OpenLink | null = null, start: (world: World) => Match = steady) {
  const worlds: World[] = []
  const server = createServer((asked, options) => {
    const players = asked.map(({ hero, ...player }) => ({ ...player, hero: hero ?? 'champion' }))
    const world = makeWorld(players, options)
    worlds.push(world)
    return start(world)
  }, openLink)
  const run = (ticks: number): void => { for (let i = 0; i < ticks; i++) server.step() }

  function connect(name: string, team: TeamId | null = null, room = 'room', token = `secret-${name}`, { back, from }: { back?: string; from?: Connection['from'] } = {}) {
    const state = createState()
    /** Exactly what went over the wire. */
    const wire: string[] = []
    const messages: ToClient[] = []
    let closed = false
    const connection: Connection = {
      from,
      send(text) {
        wire.push(text)
        const message = JSON.parse(text) as ToClient
        messages.push(message)
        receive(state, message)
      },
      close() { closed = true },
    }
    const say = (message: ToServer) => server.receive(connection, JSON.stringify(message))
    const raw = (text: string) => server.receive(connection, text)
    say({ type: 'join', room, token, name, team, ...(back && { back }) })
    return {
      state, wire, messages, say, raw,
      get closed() { return closed },
      get view() {
        if (!state.view) throw new Error(`${name} isn't in a match`)
        return state.view
      },
      sees(id: EntityId): boolean {
        return state.view?.entities.some((e) => e.id === id) ?? false
      },
      leave: () => server.disconnected(connection),
    }
  }

  /** One person on each Team, playing. */
  function duel() {
    const blue = connect('Blue', 0)
    const red = connect('Red', 1)
    blue.say({ type: 'start' })
    const world = worlds[worlds.length - 1]
    if (!world) throw new Error("The match didn't start")
    return { blue, red, world }
  }

  return { server, worlds, connect, duel, run, update: () => run(TICKS_PER_UPDATE) }
}

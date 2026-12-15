// Pretend browsers, connected to the real server and simulation in memory.

import { createClient, type Client, type Screen, type State } from '../src/client/client.ts'
import { createServer, type Connection } from '../src/server/server.ts'
import { vec, type EntityId, type Vec3 } from '../src/sim/basics.ts'
import { buildCity, type CityPlan } from '../src/sim/city/index.ts'
import { NO_INPUT, type Command, type Input } from '../src/sim/commands.ts'
import { matchFrom, newMatchWorld } from '../src/sim/match.ts'
import { countIn, storeInTruck } from '../src/sim/systems/items.ts'
import type { StackKind } from '../src/sim/content/index.ts'
import { addModule, besideTruck, type Attacker, type Player, type Stranded, type World } from '../src/sim/world.ts'
import { addStranded } from '../src/sim/systems/stranded.ts'

/** For hitting the team directly in a test: as if one of the Stranded had fired. */
export const STRANDED_SHOT: Attacker = { side: 'stranded', self: { kind: 'entity', id: -1 as EntityId } }

/** One of the Stranded with no Crew and a bare Suit: a target that just stands there. */
export function dummy(world: World, at: Vec3): Stranded {
  const it = addStranded(world, 'rifleman', at)
  it.suit = {}
  return it
}
/** Downed or dead: either way, out of the fight. */
export const down = (world: World, id: EntityId): boolean => {
  const e = world.entities.get(id)
  return e?.kind !== 'stranded' || e.downed !== null
}

export function check(what: string, ok: boolean): void {
  if (!ok) throw new Error(`Expected: ${what}`)
}
export function same(what: string, actual: unknown, expected: unknown): void {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`${what}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`)
}

const OPEN_FIELD: CityPlan = { size: 400, truckStart: { x: 0, z: 0 }, hills: [], buildings: [], streetLoot: [], wreckage: [], crashSites: [] }
export const openField = buildCity(OPEN_FIELD)

export function startServer(city = openField) {
  const worlds: World[] = []
  const server = createServer((players) => {
    const world = newMatchWorld(city, 1, players)
    worlds.push(world)
    return matchFrom(world)
  })
  const run = (ticks: number) => { for (let i = 0; i < ticks; i++) server.step() }

  function connect(name: string, party: string) {
    let screen!: Screen
    let state!: State
    const rejections: string[] = []
    const client: Client = createClient((text) => server.receive(connection, text), { draw: (s, st) => { screen = s; state = st } })
    const connection: Connection = {
      send(text) {
        client.receive(text)
        const m = JSON.parse(text)
        if (m.type === 'view') for (const e of m.view.events) if (e.type === 'commandRejected') rejections.push(e.reason)
      },
      close() {},
    }
    client.send({ type: 'join', party, token: `secret-${name}`, name })
    return {
      name,
      get screen() { client.frame(); return screen },
      get state() { client.frame(); return state },
      get view() { client.frame(); if (!state.view) throw new Error(`${name} isn't in a match`); return state.view },
      client,
      /** Sends a command and returns why it was rejected, or null. */
      do(command: Command): string | null {
        const before = rejections.length
        client.send({ type: 'command', command })
        run(1)
        return rejections[before] ?? null
      },
      hold(input: Partial<Input>) { client.send({ type: 'input', input: { ...NO_INPUT, ...input } }) },
      ready(ready = true) { client.send({ type: 'ready', ready }) },
      fill(fill: boolean) { client.send({ type: 'fill', fill }) },
      dropConnection() { server.disconnected(connection) },
      sendRaw(text: string) { server.receive(connection, text) },
    }
  }
  return { worlds, run, connect, server }
}
export type Person = ReturnType<ReturnType<typeof startServer>['connect']>

/** A match already under way with these players. */
export function play(names: string[], city = openField) {
  const { worlds, run, connect } = startServer(city)
  const people = names.map((name) => connect(name, 'friends'))
  people[0]!.fill(false)
  for (const p of people) p.ready()
  run(1)
  const world = worlds[0]!
  return {
    world, run, people, a: people[0]!, b: people[1]!, connect,
    player: (p: Person): Player => world.players.get(p.view.you.id)!,
    /** Puts a player on foot right beside the Truck, wherever it has gone. */
    bringToTruck(p: Person) { world.players.get(p.view.you.id)!.place = { at: 'foot', body: { position: besideTruck(world), falling: 0, grounded: true } } },
    stock(metalIngots: number, rareMetals = 0) {
      // In extra Cargo Holds outside the grid, so the Truck's own slots and built-in hold stay free.
      for (let i = 0; i < 3; i++) addModule(world, 'cargoHold', vec(90 + i, 0, 0), 'working').contents.push({ item: 'metalIngots', count: metalIngots / 3 })
      if (rareMetals > 0) world.truck.hold.push({ item: 'rareMetals', count: rareMetals })
    },
    inTruck: (item: StackKind) => [world.truck.hold, ...world.truck.modules.map((m) => m.contents)].reduce((sum, items) => sum + countIn(items, item), 0),
    store: (item: Parameters<typeof storeInTruck>[1]) => check('it fits in the Truck', storeInTruck(world, item) === null),
  }
}

export const feet = (player: Player): Vec3 => (player.place.at === 'foot' ? player.place.body.position : vec(NaN, NaN, NaN))

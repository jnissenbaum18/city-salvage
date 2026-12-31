// Guarded crossings (Peter, 31 Dec): on the bigger map every way through a river or mountain is shut by Thorns until its guards are beaten.

import { distance, TEAMS, ticks, type PlayerId, type Point } from '../src/sim/basics.ts'
import { CAMPS, GATE_GUARDS } from '../src/sim/content/camps.ts'
import { FINDS } from '../src/sim/content/finds.ts'
import { bodyOf } from '../src/sim/content/kinds.ts'
import { BIG_FROM } from '../src/sim/content/map.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { surveyMap } from '../src/sim/map/generate.ts'
import type { GameMap } from '../src/sim/map/types.ts'
import { worldSize } from '../src/sim/map/shape.ts'
import { matchFrom } from '../src/sim/match.ts'
import { createRandom } from '../src/sim/random.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { whyNotPlace } from '../src/sim/shared/placement.ts'
import { canStand, createTerrain } from '../src/sim/shared/standing.ts'
import { indexOf, tilesOf } from '../src/sim/shared/tiles.ts'
import { fillGate } from '../src/sim/systems/monsters.ts'
import { tickVision } from '../src/sim/systems/vision.ts'
import { addBody, createWorld, growThorns, refreshTerrain, type Body, type Gate, type World } from '../src/sim/world.ts'
import { champion, check, MID, near, openWorld, person, put, same, type Scenarios } from './harness.ts'
import { yard } from './yard.ts'

const [BLUE, RED] = [0, 1] as [PlayerId, PlayerId]
const THREE = TEAMS.flatMap((team) => [person(team), person(team), person(team)])
const RULES = TUNING.gates

/** Three tiles of mountain from top to bottom, right of the middle, and a crossing five tiles wide in it. */
const WEST = MID.x + 4
const GAP = { x: WEST, y: MID.y - 2, w: 3, h: 5 }

function crossing({ guarded = true, seen = true } = {}) {
  const world = openWorld()
  const { map } = world
  map.mountains = [{ x: WEST, y: 0, w: 3, h: GAP.y }, { x: WEST, y: GAP.y + GAP.h, w: 3, h: map.height - GAP.y - GAP.h }]
  const gate: Gate = { at: { x: (GAP.x + GAP.w / 2) * map.tile, y: (GAP.y + GAP.h / 2) * map.tile }, tiles: tilesOf(GAP).map((it) => indexOf(map, it)), forward: 1, guards: [], backAt: null }
  world.gates = [gate]
  refreshTerrain(world)
  growThorns(world)
  fillGate(world, gate)
  // whether they fight is another rule
  if (!guarded) for (const it of guardsOf(world, gate)) it.readyAt = Infinity
  if (seen) {
    for (const team of TEAMS) world.teams[team].explored.fill(1)
    addBody(world, 'builder', 0, BLUE, { x: gate.at.x - 150, y: gate.at.y - 60 })
    addBody(world, 'builder', 1, RED, { x: gate.at.x + 150, y: gate.at.y + 60 })
  }
  tickVision(world)
  const match = matchFrom(world)
  const run = (seconds: number): void => { for (let i = 0; i < ticks(seconds); i++) match.tick() }
  const beat = (): void => {
    for (const id of gate.guards) world.entities.delete(id)
    match.tick()
  }
  return { world, match, gate, run, beat, west: GAP.x * map.tile, east: (GAP.x + GAP.w) * map.tile }
}
const guardsOf = (world: World, gate: Gate): Body[] => gate.guards.map((id) => world.entities.get(id)).filter((it): it is Body => it?.shape === 'body')

/** Everything walked to from a Team's Core, by tile. */
function walked(map: GameMap, solid: Uint8Array, team: 0 | 1): Uint8Array {
  const reached = new Uint8Array(solid.length)
  const core = map.cores.find((it) => it.team === team)!
  const todo = tilesOf(core).map((tile) => indexOf(map, tile))
  for (const tile of todo) reached[tile] = 1
  while (todo.length) {
    const at = todo.pop()!
    const x = at % map.width
    for (const [next, on] of [[at + 1, x < map.width - 1], [at - 1, x > 0], [at + map.width, at + map.width < solid.length], [at - map.width, at >= map.width]] as const) {
      if (!on || reached[next] || solid[next]) continue
      reached[next] = 1
      todo.push(next)
    }
  }
  return reached
}

export const gates: Scenarios = {
  'on the bigger map Thorns shut every crossing: nobody walks out of its own part of the map': () => {
    for (let seed = 0; seed < 12; seed++) {
      const world = createWorld(seed, THREE)
      const { map } = world
      matchFrom(world)
      check(`map ${seed}: more than one a line`, world.gates.length >= 4)
      const middle = Math.floor(map.height / 2) * map.width + Math.floor(map.width / 2)
      for (const team of TEAMS) check(`map ${seed}: Team ${team} can't get to the middle`, !walked(map, world.terrain.solid, team)[middle])
      const open = createTerrain({ ...map, thorns: [] }).solid
      for (const team of TEAMS) check(`map ${seed}: with them gone it can`, walked(map, open, team)[middle] === 1)
      for (const gate of world.gates) same('its guards', guardsOf(world, gate).map(({ kind }) => kind), [...GATE_GUARDS])
    }
  },

  'before a crossing there are only Beasts: every Brute guards one or lives beyond': () => {
    for (let seed = 0; seed < 12; seed++) {
      const world = createWorld(seed, THREE)
      const home = TEAMS.map((team) => walked(world.map, world.terrain.solid, team))
      const atHome = world.map.camps.filter(({ x, y }) => home.some((it) => it[y * world.map.width + x]))
      check('some at home', atHome.length >= 6)
      for (const camp of atHome) check(`map ${seed}: a ${camp.kind} at home`, !CAMPS[camp.kind].includes('brute'))
      check('Brutes beyond', world.map.camps.some(({ kind }) => CAMPS[kind].includes('brute')))
    }
  },

  'they are mirrored for the two Teams, guards and all': () => {
    for (let seed = 0; seed < 8; seed++) {
      const world = createWorld(seed, THREE)
      matchFrom(world)
      const { width, height } = worldSize(world.map)
      const last = world.map.width * world.map.height - 1
      const said = (turned: boolean): string[] => world.gates.map((gate) => {
        const tiles = gate.tiles.map((tile) => (turned ? last - tile : tile)).sort((a, b) => a - b)
        const guards = guardsOf(world, gate).map(({ kind, x, y, health }) => `${kind} ${(turned ? width - x : x).toFixed(3)} ${(turned ? height - y : y).toFixed(3)} ${health}`)
        return JSON.stringify([tiles, guards])
      }).sort()
      same(`map ${seed}`, said(true), said(false))
    }
  },

  'small maps have none, and their first big monster and big crate come when they did': () => {
    for (const players of [[person(0), person(1)], THREE.slice(1, 5)]) {
      const world = createWorld(3, players)
      same('none', [world.gates.length, world.map.thorns.length], [0, 0])
      same('times', [world.bigMonster.backAt, world.bigFind.landsAt], [ticks(TUNING.bigMonster.first), ticks(FINDS.big.every)])
      same('nor in the survey', surveyMap(createRandom(3), players.length / 2).gateways, [])
    }
    check('as only the bigger one has them', BIG_FROM === 3)
  },

  'with them, the first big monster comes at 8:00 and the first big crate at 9:00, and later ones as long after as ever': () => {
    const world = createWorld(3, THREE)
    same('first', [world.bigMonster.backAt, world.bigFind.landsAt], [ticks(480), ticks(540)])
    const match = matchFrom(world)
    world.tick = world.bigFind.landsAt - 1
    world.waves.nextAt = Infinity
    world.bigMonster.backAt = Infinity
    match.tick()
    match.tick()
    near('the next crate', world.bigFind.landsAt - ticks(540), ticks(FINDS.big.every), 2)
  },

  'no Player walks through Thorns, from either side': () => {
    for (const who of [0, 1]) {
      const { world, match, gate, run, west, east } = crossing({ guarded: false })
      const it = champion(world, who)
      const side = who === 0 ? -1 : 1
      put(it, { x: gate.at.x + side * 200, y: gate.at.y })
      const unit = addBody(world, 'grunt', who as 0 | 1, who as PlayerId, { x: gate.at.x + side * 230, y: gate.at.y + 30 })
      match.send(who as PlayerId, { type: 'move', to: { x: gate.at.x - side * 300, y: gate.at.y } })
      match.send(who as PlayerId, { type: 'move', to: { x: gate.at.x - side * 300, y: gate.at.y }, units: [unit.id] })
      for (let i = 0; i < 20; i++) {
        run(0.5)
        for (const body of [it, unit]) check('on its own side', side < 0 ? body.x <= west : body.x >= east)
      }
    }
  },

  'nor dashes, leaps or is thrown over them': () => {
    for (const kind of ['dash', 'charge'] as const) {
      const { world, match, gate, run, west } = crossing({ guarded: false })
      const it = champion(world, 0)
      const player = world.players.get(BLUE)!
      if (kind === 'charge') player.hero = 'bulwark'
      player.abilities.e = kind
      put(it, { x: west - 40, y: gate.at.y })
      match.send(BLUE, { type: 'cast', slot: 'e', to: { x: gate.at.x + 300, y: gate.at.y } })
      run(1.5)
      check(`${kind}: ${it.x.toFixed(0)} is before them`, it.x <= west)
    }
    const { world, match, gate, run, west } = crossing({ guarded: false })
    world.players.get(BLUE)!.hero = 'bulwark' // whose Charge pushes
    world.players.get(BLUE)!.abilities.q = 'charge'
    put(champion(world, 0), { x: west - 140, y: gate.at.y })
    const foe = addBody(world, 'grunt', 1, RED, { x: west - 40, y: gate.at.y })
    foe.readyAt = Infinity
    tickVision(world)
    const before = foe.x
    match.send(BLUE, { type: 'cast', slot: 'q', to: { x: west - 60, y: gate.at.y } })
    run(1)
    check('it was thrown', foe.x !== before)
    check('and is on the same side', foe.x <= west)
  },

  'nothing can be built on them, and once they are gone it can': () => {
    // at home, where there's room to build
    const it = yard()
    const { match, world } = it
    const strip = { ...it.spot(4, -4), w: 2, h: 9 }
    world.gates = [{ at: { x: 0, y: 0 }, tiles: tilesOf(strip).map((tile) => indexOf(world.map, tile)), forward: 1, guards: [], backAt: null }]
    growThorns(world)
    tickVision(world)
    const player = it.player()
    player.gold = 9999
    const first = { x: strip.x, y: strip.y + 3 }
    const site = () => knownFrom(match.view(BLUE), match.mapFor(BLUE)).site()
    const before = world.entities.size
    for (const kind of ['house', 'belt', 'barracks'] as const) same(`a ${kind}`, whyNotPlace(site(), kind, first), 'Thorns are in the way')
    check('the server says so as well', it.ask({ type: 'build', kind: 'house', first, dir: 0 }).includes('Thorns are in the way'))
    same('and builds nothing', world.entities.size, before)
    world.gates = []
    growThorns(world)
    tickVision(world)
    same('then it can', whyNotPlace(site(), 'house', first), null)
  },

  'its guards walk through, so they come out on whichever side they are attacked from, all of them at once': () => {
    for (const side of [-1, 1]) {
      const { world, gate, run, west, east } = crossing({ seen: false })
      const who = side < 0 ? 0 : 1
      const it = champion(world, who)
      it.maxHealth = it.health = 1e6
      put(it, { x: gate.at.x + side * (RULES.notice - 40), y: gate.at.y })
      it.readyAt = Infinity
      run(1)
      const guards = guardsOf(world, gate)
      same('all after it', guards.map(({ target }) => target), guards.map(() => it.id))
      run(3)
      check('out on that side', guards.every(({ x }) => (side < 0 ? x < west : x > east)))
    }
  },

  'they notice from further off than a Camp does, and chase further': () => {
    check('further', RULES.notice > 2 * TUNING.monsters.notice && RULES.leash > TUNING.monsters.leash && RULES.leashFighting > TUNING.monsters.leashFighting)
    const { world, gate, run } = crossing({ seen: false })
    const it = champion(world, 0)
    it.maxHealth = it.health = 1e6
    it.readyAt = Infinity
    put(it, { x: gate.at.x - RULES.notice - RULES.ring - 60, y: gate.at.y })
    run(1)
    check('not from beyond that', guardsOf(world, gate).every(({ target }) => target === null))
    put(it, { x: gate.at.x - RULES.notice + 30, y: gate.at.y })
    run(0.5)
    // away from them, past where a Camp's would have turned back
    put(it, { x: gate.at.x - TUNING.monsters.leash - 100, y: gate.at.y })
    let furthest = 0
    for (let i = 0; i < 12; i++) {
      run(0.5)
      furthest = Math.max(furthest, ...guardsOf(world, gate).map((guard) => distance(guard, gate.at)))
    }
    check(`${furthest.toFixed(0)} from it`, furthest > TUNING.monsters.leash)
  },

  'left alone they heal, and while one lives the fallen come back': () => {
    const { world, gate, run } = crossing({ guarded: false, seen: false })
    const [first, second] = guardsOf(world, gate) as [Body, Body]
    first.health = first.maxHealth * 0.3
    world.entities.delete(second.id)
    run(RULES.back - 2)
    same('two for now', guardsOf(world, gate).length, 2)
    run(8)
    same('all of them', guardsOf(world, gate).length, GATE_GUARDS.length)
    near('and well', first.health, first.maxHealth, 1)
    check('still shut', world.gates.length === 1)
  },

  'when the last falls the way is open to both Teams, and for good': () => {
    const { world, match, gate, run, beat } = crossing({ guarded: false })
    beat()
    same('open', [world.gates.length, world.map.thorns.length], [0, 0])
    const over = (side: number): Point => ({ x: gate.at.x + side * 250, y: gate.at.y })
    for (const who of [0, 1]) put(champion(world, who), { ...over(who ? 1 : -1), y: gate.at.y + (who ? 30 : -30) })
    for (const id of [0, 1]) champion(world, id).readyAt = Infinity
    match.send(BLUE, { type: 'move', to: over(1) })
    match.send(RED, { type: 'move', to: over(-1) })
    run(10)
    check('both are across', champion(world, 0).x > gate.at.x + 100 && champion(world, 1).x < gate.at.x - 100)
    run(300)
    same('and nobody comes back', [world.gates.length, [...world.entities.values()].filter((it) => it.shape === 'body' && it.gate).length], [0, 0])
  },

  'a Team knows Thorns once it has seen them, and that they are gone only once it sees that': () => {
    const { world, match, gate, beat } = crossing({ guarded: false, seen: false })
    const told = (who: PlayerId): number => match.view(who).thorns.length
    same('neither yet', [told(BLUE), told(RED)], [0, 0])
    const it = champion(world, 0)
    put(it, { x: gate.at.x - 150, y: gate.at.y })
    tickVision(world)
    check('Blue has', told(BLUE) > 0)
    same('and Red not', told(RED), 0)
    const was = told(BLUE)
    put(it, { x: gate.at.x - 1200, y: gate.at.y })
    beat()
    tickVision(world)
    same('nobody says so', told(BLUE), was)
    check('and its own map still has them', match.mapFor(BLUE).thorns.length === 0 && knownFrom(match.view(BLUE), match.mapFor(BLUE)).map.thorns.length > 0)
    put(it, { x: gate.at.x - 100, y: gate.at.y })
    tickVision(world)
    same('until it looks', told(BLUE), 0)
  },

  'whoever was sent past them goes on by itself once its Team sees the way open': () => {
    const { world, match, gate, run, beat, west } = crossing({ guarded: false })
    const it = champion(world, 0)
    put(it, { x: gate.at.x - 200, y: gate.at.y })
    const to = { x: gate.at.x + 300, y: gate.at.y }
    match.send(BLUE, { type: 'move', to })
    run(0.5)
    check('before them', it.x < west)
    beat()
    run(8)
    check(`${distance(it, to).toFixed(0)} from it`, distance(it, to) < 60)
  },

  'its guards pay as monsters do, and nothing more': () => {
    const paid = (guard: boolean): number[] => {
      const { world, match, gate, run } = crossing({ guarded: false })
      const me = champion(world, 0)
      const player = world.players.get(BLUE)!
      let target = guardsOf(world, gate)[0]!
      if (!guard) {
        target = addBody(world, target.kind, null, null, { x: gate.at.x - 500, y: gate.at.y })
        target.readyAt = Infinity
      }
      put(me, { x: target.x - 50, y: target.y })
      if (guard) put(me, { x: GAP.x * world.map.tile - 20, y: target.y })
      put(target, { x: me.x + 40, y: me.y })
      target.health = 1
      const had = [player.gold, world.teams[0].xp]
      match.send(BLUE, { type: 'attack', target: target.id })
      for (let i = 0; i < 90 && world.entities.has(target.id); i++) run(1 / 30)
      check('it fell', !world.entities.has(target.id))
      return [Math.round(player.gold - had[0]!), Math.round(world.teams[0].xp - had[1]!)]
    }
    const usual = paid(false)
    check('something', usual[1]! > 0)
    const got = paid(true)
    // gold comes in by itself too, while it walks
    near('gold', got[0]!, usual[0]!, 2)
    same('XP', got[1], usual[1])
  },

  'every body on a map with them stands on ground of its own kind': () => {
    const world = createWorld(4, THREE)
    for (const it of world.entities.values()) if (it.shape === 'body') check(it.kind, canStand(it.team === null ? world.wilds : world.terrain, it, bodyOf(it.kind).radius - 0.01))
  },

  'which order the crossings are listed in changes nothing': () => {
    const played = (turned: boolean): string => {
      const world = createWorld(6, THREE)
      if (turned) world.gates.reverse()
      const match = matchFrom(world)
      const [first, second] = [...world.gates].sort((a, b) => a.at.x - b.at.x || a.at.y - b.at.y) as [Gate, Gate]
      for (const gate of [first, second]) for (const id of gate.guards) world.entities.delete(id)
      for (let i = 0; i < 60; i++) match.tick()
      return JSON.stringify([[...world.map.thorns].map(({ x, y, w, h }) => tilesOf({ x, y, w, h }).map((tile) => indexOf(world.map, tile))).flat().sort((a, b) => a - b), world.gates.length])
    }
    same('the same', played(true), played(false))
  },

  'on the middle of the bigger map, nobody is told of guards they cannot see': () => {
    const world = createWorld(2, THREE)
    const match = matchFrom(world)
    match.tick()
    const text = JSON.stringify(match.view(BLUE))
    for (const word of ['gate', 'guards']) check(`no ${word}`, !text.includes(`"${word}`))
    same('no thorns yet', match.view(BLUE).thorns, [])
  },
}

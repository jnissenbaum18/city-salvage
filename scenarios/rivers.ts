// Rivers and mountains (Peter, 31 Dec): nobody crosses them, so on the bigger map every way to the other base leads through one of a
// few crossings, and there's always more than one.

import { distance, TEAMS, ticks, type Area, type PlayerId, type Point } from '../src/sim/basics.ts'
import { FINDS } from '../src/sim/content/finds.ts'
import { bodyOf } from '../src/sim/content/kinds.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { BIG_FROM, BIG_MAP } from '../src/sim/content/map.ts'
import type { Crossing } from '../src/sim/map/relief.ts'
import { surveyMap } from '../src/sim/map/generate.ts'
import { worldSize } from '../src/sim/map/shape.ts'
import { tileCentre } from '../src/sim/map/terrain.ts'
import type { GameMap } from '../src/sim/map/types.ts'
import { matchFrom } from '../src/sim/match.ts'
import { createRandom } from '../src/sim/random.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { landOf } from '../src/sim/shared/land.ts'
import { whyNotPlace } from '../src/sim/shared/placement.ts'
import { wayRound } from '../src/sim/shared/routes.ts'
import { canStand, createTerrain, type Terrain } from '../src/sim/shared/standing.ts'
import { clearBetween } from '../src/sim/shared/sight.ts'
import { BARRIERS, centreOf, indexOf, surveyOf, tilesOf } from '../src/sim/shared/tiles.ts'
import { bigNews, findsFor } from '../src/sim/systems/finds.ts'
import { tickVision } from '../src/sim/systems/vision.ts'
import { sendWave } from '../src/sim/systems/waves.ts'
import { addBody, createWorld, footingFor, refreshTerrain, type World } from '../src/sim/world.ts'
import { champion, check, MID, MIDDLE, mapsFor, near, openWorld, peaceful, person, put, same, type Scenarios } from './harness.ts'
import { yard } from './yard.ts'

const BLUE = 0 as PlayerId
const RED = 1 as PlayerId
const THREE = TEAMS.flatMap((team) => [person(team), person(team), person(team)])
const PLAN = BIG_MAP.relief!
const MOUNTAIN = BARRIERS.indexOf('mountain') + 1

type Surveyed = { seed: number; map: GameMap; ground: Terrain; lines: [Crossing[], Crossing[]] }
let made: Surveyed[] | null = null
/** Thirty bigger maps, with the ways through each Team's line. A Core counts as somewhere to walk from. */
const surveyed = (): Surveyed[] => (made ??= Array.from({ length: 30 }, (_, seed) => {
  const { map, crossings } = surveyMap(createRandom(seed), BIG_FROM)
  const theirs = crossings.map((it) => ({ ...it, x: map.width - it.x, y: map.height - it.y }))
  return { seed, map, ground: createTerrain({ ...map, cores: [], nodes: [], rocks: [], camps: [] }), lines: [crossings, theirs] }
}))

/** The same ground, with these ways through filled in. */
function shut({ map, ground }: Surveyed, crossings: readonly Crossing[]): Uint8Array {
  const solid = ground.solid.slice()
  for (const { x, y, wide } of crossings)
    for (let i = 0; i < solid.length; i++) if (Math.hypot((i % map.width) + 0.5 - x, Math.floor(i / map.width) + 0.5 - y) <= wide / 2 + 2) solid[i] = 1
  return solid
}

/** Everywhere a square of `size` by `size` tiles gets to from Blue's Core, by the tile of its first corner. */
function reach(map: GameMap, solid: Uint8Array, size = 1): Uint8Array {
  const { width, height } = map
  const fits = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x + size > width || y + size > height) return false
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (solid[(y + j) * width + x + i]) return false
    return true
  }
  const reached = new Uint8Array(width * height)
  const core = map.cores.find(({ team }) => team === 0)!
  const todo = [core.y * width + core.x]
  reached[todo[0]!] = 1
  while (todo.length) {
    const at = todo.pop()!
    const [x, y] = [at % width, Math.floor(at / width)]
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const next = at + i + j * width
      if (!fits(x + i, y + j) || reached[next]) continue
      reached[next] = 1
      todo.push(next)
    }
  }
  return reached
}
const getsAcross = (map: GameMap, solid: Uint8Array, size = 1): boolean => {
  const { x, y } = map.cores.find(({ team }) => team === 1)!
  return reach(map, solid, size)[y * map.width + x] === 1
}

const WHAT = ['mountains', 'rivers'] as const
/** Four tiles of it from top to bottom of the usual map, a little right of the middle, with a way through at the bottom. */
const STRIP: Area = { x: MID.x + 2, y: 0, w: 4, h: MID.y * 2 - 8 }

function beside(what: (typeof WHAT)[number]) {
  const world = openWorld()
  world.map[what] = [STRIP]
  refreshTerrain(world)
  for (const team of TEAMS) world.teams[team].explored.fill(1)
  for (const id of [0, 1]) champion(world, id).readyAt = Infinity
  tickVision(world)
  const match = matchFrom(world)
  return { world, match, run: (seconds: number) => { for (let i = 0; i < ticks(seconds); i++) match.tick() } }
}

function allDry(world: World, when = ''): void {
  for (const it of world.entities.values()) if (it.shape === 'body')
    check(`${it.kind} at ${it.x.toFixed(0)},${it.y.toFixed(0)} is on open ground${when}`, canStand(footingFor(world, it), it, bodyOf(it.kind).radius - 0.01))
}

export const rivers: Scenarios = {
  'the usual map has neither, and the bigger one both rivers and mountains': () => {
    for (const map of mapsFor(1, 60)) same('flat', [map.mountains, map.rivers], [[], []])
    for (const { map } of surveyed()) check('both', map.mountains.length > 0 && map.rivers.length > 0)
  },

  'every way from one base to the other leads through a crossing of each Team, and any one of them will do': () => {
    for (const it of surveyed()) {
      for (const [side, line] of it.lines.entries()) {
        check(`map ${it.seed}: two or three ways through, not ${line.length}`, line.length >= 2 && line.length <= 3)
        check(`map ${it.seed}, line ${side}: no way round them`, !getsAcross(it.map, shut(it, line)))
        // so holding one never closes off a base
        for (const open of line) check(`map ${it.seed}, line ${side}: through ${open.x.toFixed(0)},${open.y.toFixed(0)} alone`, getsAcross(it.map, shut(it, line.filter((other) => other !== open))))
      }
    }
  },

  'a crossing is wide enough to squeeze an army through, and too narrow to walk round one': () => {
    for (const it of surveyed()) {
      for (const open of it.lines[0]) {
        const solid = shut(it, it.lines[0].filter((other) => other !== open))
        const where = `map ${it.seed}, at ${open.x.toFixed(0)},${open.y.toFixed(0)}`
        check(`${where}: four tiles wide`, getsAcross(it.map, solid, 4))
        check(`${where}: not nine`, !getsAcross(it.map, solid, 9))
      }
    }
  },

  'mountains are ridges, not scattered rocks': () => {
    for (const { seed, map } of surveyed()) {
      const left = new Set(map.mountains.flatMap(tilesOf).map((tile) => indexOf(map, tile)))
      while (left.size) {
        const todo = [left.values().next().value!]
        left.delete(todo[0]!)
        let size = 0
        while (todo.length) {
          const at = todo.pop()!
          size++
          for (const next of [at + 1, at - 1, at + map.width, at - map.width]) if (left.delete(next)) todo.push(next)
        }
        check(`map ${seed}: a mountain of ${size} tiles`, size >= 25)
      }
    }
  },

  'with the crossings open, everything on a map can be walked to, the finds and the big one too': () => {
    for (let seed = 0; seed < 10; seed++) {
      const world = createWorld(seed, THREE)
      const { map } = world
      const solid = world.wilds.solid.slice()
      // from its own Core outward
      for (const tile of tilesOf(map.cores[0]!)) solid[indexOf(map, tile)] = 0
      const reached = reach(map, solid)
      const under = ({ x, y }: Point): number => Math.floor(y / map.tile) * map.width + Math.floor(x / map.tile)
      for (const camp of map.camps) check('a Camp', reached[camp.y * map.width + camp.x] === 1)
      for (const node of map.nodes) check('a Node', tilesOf({ x: node.x - 1, y: node.y - 1, w: node.w + 2, h: node.h + 2 }).some((tile) => reached[indexOf(map, tile)] === 1))
      same('finds', world.finds.length, findsFor(map).eachSide * 2)
      check('more of them than on the usual map', world.finds.length > FINDS.eachSide * 2)
      for (const it of [...world.finds, ...world.relics]) check('a find or a Relic', reached[under(it)] === 1)
      check('the big monster', reached[under({ x: (map.width * map.tile) / 2, y: (map.height * map.tile) / 2 })] === 1)
      const match = matchFrom(peaceful(world))
      world.bigFind.landsAt = world.tick + ticks(FINDS.big.warning)
      match.tick()
      check('the big find', reached[under(bigNews(world)!)] === 1)
    }
  },

  'home is enough to start on, and the larger Nodes lie beyond the river, one of them gold just past a crossing': () => {
    for (const it of surveyed()) {
      const { map, lines } = it
      const home = [reach(map, shut(it, lines[0])), null] as const
      const mirrored = (node: Area): boolean => home[0][(map.height - 1 - node.y) * map.width + map.width - 1 - node.x] === 1
      const atHome = (node: Area): boolean => home[0][node.y * map.width + node.x] === 1 || mirrored(node)
      const kinds = new Set(map.nodes.filter(atHome).map(({ kind }) => kind))
      same(`map ${it.seed}: every kind at home`, kinds.size, 5)
      const sizeOf = (some: readonly Area[]): number => some.reduce((sum, { w, h }) => sum + w * h, 0) / some.length
      const [near, far] = [map.nodes.filter(atHome), map.nodes.filter((node) => !atHome(node))]
      check(`map ${it.seed}: larger beyond`, sizeOf(far) > 1.3 * sizeOf(near))
      check(`map ${it.seed}: and the largest gold`, far.some(({ kind, w }) => kind === 'gold' && w === 4) && !near.some(({ kind, w }) => kind === 'gold' && w > 2))
      check(`map ${it.seed}: worth holding a crossing for`, map.nodes.some((node) => node.kind === 'gold' && node.contested
        && lines[0].some(({ x, y }) => Math.hypot(node.x + node.w / 2 - x, node.y + node.h / 2 - y) <= PLAN.guardedBy.to)))
    }
  },

  'everyone walks round, and nobody is ever in one': () => {
    for (const what of WHAT) {
      const { world, match, run } = beside(what)
      const it = champion(world, 0)
      put(it, { x: MIDDLE.x - 100, y: MIDDLE.y })
      const to = { x: MIDDLE.x + 400, y: MIDDLE.y }
      match.send(BLUE, { type: 'move', to })
      for (let i = 0; i < 60; i++) {
        run(0.25)
        allDry(world, ` by the ${what}`)
      }
      check(`round the ${what}`, distance(it, to) < 5)
    }
  },

  'an Order into one ends on the bank': () => {
    for (const what of WHAT) {
      const { world, match, run } = beside(what)
      const it = champion(world, 0)
      put(it, { x: MIDDLE.x - 200, y: MIDDLE.y })
      match.send(BLUE, { type: 'move', to: { x: (STRIP.x + 1) * world.map.tile, y: MIDDLE.y } })
      run(5)
      allDry(world)
      check('on this side', it.destination === null && it.x > MIDDLE.x && it.x < STRIP.x * world.map.tile)
    }
  },

  'a jump goes over rocks, but never over a river or a mountain, nor into one': () => {
    const jumped = (what: 'rocks' | (typeof WHAT)[number]): number => {
      const world = openWorld()
      world.map[what] = [{ x: MID.x + 2, y: MID.y - 4, w: 2, h: 8 }]
      refreshTerrain(world)
      const match = matchFrom(world)
      const it = champion(world, 0)
      world.players.get(BLUE)!.abilities.e = 'dash'
      put(it, MIDDLE)
      match.send(BLUE, { type: 'cast', slot: 'e', to: { x: MIDDLE.x + 700, y: MIDDLE.y } })
      match.tick()
      allDry(world, ` after a jump at ${what}`)
      return it.x - MIDDLE.x
    }
    near('over rocks', jumped('rocks'), 230, 1e-6)
    for (const what of WHAT) {
      const far = jumped(what)
      check(`up to the ${what}, not ${far}`, far > 20 && far < 80)
    }
  },

  'a push never throws anyone into one or across it': () => {
    for (const what of WHAT) {
      const { world, match, run } = beside(what)
      world.players.get(BLUE)!.hero = 'bulwark'
      world.players.get(BLUE)!.abilities.q = 'charge'
      const edge = STRIP.x * world.map.tile
      put(champion(world, 0), { x: edge - 140, y: MIDDLE.y })
      const foe = addBody(world, 'grunt', 1, RED, { x: edge - 40, y: MIDDLE.y })
      foe.readyAt = Infinity
      tickVision(world)
      const before = foe.x
      match.send(BLUE, { type: 'cast', slot: 'q', to: { x: edge - 60, y: MIDDLE.y } })
      for (let i = 0; i < 30; i++) {
        run(1 / 30)
        allDry(world, ` by the ${what}`)
      }
      check('it was thrown', foe.x !== before)
      check('and is on the same side', foe.x < edge)
    }
  },

  'shots go over both, and sight over rivers alone: a mountain hides what is behind it': () => {
    for (const what of WHAT) {
      const { world, match, run } = beside(what)
      const left = STRIP.x * world.map.tile - 10
      const archer = addBody(world, 'archer', 0, BLUE, { x: left - 4, y: MIDDLE.y })
      const foe = addBody(world, 'grunt', 1, RED, { x: left + STRIP.w * world.map.tile + 24, y: MIDDLE.y })
      foe.readyAt = Infinity
      tickVision(world)
      same(`seen over the ${what}`, match.view(BLUE).entities.some(({ id }) => id === foe.id), what === 'rivers')
      if (what === 'mountains') same('nor does the other see it', match.view(RED).entities.some(({ id }) => id === archer.id), false)
      // a friend on that side sees for everyone
      addBody(world, 'builder', 0, BLUE, { x: foe.x + 60, y: MIDDLE.y + 60 })
      tickVision(world)
      check('seen with a friend there', match.view(BLUE).entities.some(({ id }) => id === foe.id))
      // nobody's bow carries over four tiles, so it's tried over one
      world.map[what] = [{ ...STRIP, x: STRIP.x, w: 1 }]
      refreshTerrain(world)
      put(foe, { x: left + world.map.tile + 30, y: MIDDLE.y })
      match.send(BLUE, { type: 'hold', units: [archer.id] })
      run(3)
      check(`hit over the ${what}`, foe.health < foe.maxHealth)
    }
  },

  'a mountain is seen right through to its far side, and the ground past it is not, until someone comes round the end': () => {
    const { world, match } = beside('mountains')
    const { width, tile } = world.map
    const mine = champion(world, 0)
    put(mine, { x: (STRIP.x - 1.5) * tile, y: MIDDLE.y })
    tickVision(world)
    const row = Math.floor(MIDDLE.y / tile)
    const lit = (x: number): boolean => match.view(BLUE).visible.includes(row * width + x)
    for (let i = 0; i < STRIP.w; i++) check(`tile ${i} of the mountain`, lit(STRIP.x + i))
    check('nothing past it', !lit(STRIP.x + STRIP.w) && !lit(STRIP.x + STRIP.w + 1))
    put(mine, { x: (STRIP.x + STRIP.w + 1.5) * tile, y: MIDDLE.y })
    tickVision(world)
    check('from the other side it is', lit(STRIP.x + STRIP.w))
  },

  'mountains hide the same from both Teams, and two who stand still see each other or neither does': () => {
    for (const { map } of surveyed().slice(0, 8)) {
      const { barrier } = surveyOf(map)
      const open = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < map.width && y < map.height && barrier[indexOf(map, { x, y })] !== MOUNTAIN
      const size = worldSize(map)
      const random = createRandom(3)
      let hidden = 0
      for (let i = 0; i < 20000; i++) {
        const a = { x: random.whole(0, map.width - 1), y: random.whole(0, map.height - 1) }
        const b = { x: a.x + random.whole(-8, 8), y: a.y + random.whole(-8, 8) }
        if (!open(a.x, a.y) || !open(b.x, b.y)) continue
        const [from, to] = [tileCentre(map, indexOf(map, a)), tileCentre(map, indexOf(map, b))]
        const clear = clearBetween(map, from, to)
        same('both ways', clearBetween(map, to, from), clear)
        // anywhere on its tile, corners and edges too
        const off = { x: from.x + random.whole(-2, 2) * 10, y: from.y + random.whole(-2, 2) * 10 }
        const [turnedOff, turnedTo] = [off, to].map(({ x, y }) => ({ x: size.width - x, y: size.height - y })) as [Point, Point]
        same('turned half round', clearBetween(map, turnedOff, turnedTo), clearBetween(map, off, to))
        if (!clear) hidden++
      }
      check('some are hidden', hidden > 50)
    }
  },

  'a Camp does not notice someone behind a mountain, and does once they come round it': () => {
    for (const behind of [true, false]) {
      const { world, run } = beside('mountains')
      world.map.mountains = behind ? [{ ...STRIP, w: 1 }] : []
      refreshTerrain(world)
      const edge = STRIP.x * world.map.tile
      const monster = addBody(world, 'beast', null, null, { x: edge - 20, y: MIDDLE.y })
      const mine = champion(world, 0)
      put(mine, { x: edge + world.map.tile + 20, y: MIDDLE.y })
      mine.readyAt = Infinity
      check('near enough', distance(monster, mine) < TUNING.monsters.notice)
      run(1)
      same('it comes', monster.target === mine.id, !behind)
    }
  },

  'nothing can be built on one, and a line of Belts goes round': () => {
    for (const what of WHAT) {
      const it = yard()
      const { match, world } = it
      // at home, where there's room to build
      const strip: Area = { ...it.spot(4, -4), w: 2, h: 9 }
      world.map[what] = [strip]
      refreshTerrain(world)
      // a mountain hides its far side, and building needs sight
      addBody(world, 'builder', 0, BLUE, centreOf(world.map, 'belt', { x: strip.x + strip.w + 1, y: strip.y + 6 }))
      tickVision(world)
      const known = knownFrom(match.view(BLUE), match.mapFor(BLUE))
      const row = strip.y + 3
      const player = it.player()
      player.gold = 9999
      const why = `Nothing can be built on a ${what === 'rivers' ? 'river' : 'mountain'}`
      for (const kind of ['house', 'belt', 'barracks'] as const) {
        same(`a ${kind}`, whyNotPlace(known.site(), kind, { x: strip.x, y: row }), why)
        same(`a ${kind} beside it`, whyNotPlace(known.site(), kind, { x: strip.x - 3, y: row }), null)
      }
      const before = world.entities.size
      check('the server says so as well', it.ask({ type: 'build', kind: 'house', first: { x: strip.x, y: row }, dir: 0 }).includes(why))
      same('and builds nothing', world.entities.size, before)
      const line = { map: world.map, team: 0 as const, standingOn: () => null }
      const solid = new Set(tilesOf(strip).map((tile) => indexOf(world.map, tile)))
      const way = wayRound(line, { x: strip.x - 3, y: row }, { x: strip.x + strip.w + 2, y: row })!
      check('a line that looks for its way goes round', way.length > 9 && way.every((tile) => !solid.has(indexOf(world.map, tile))))
      // dragged straight across, it breaks off at the bank
      const path = Array.from({ length: 6 }, (_, i) => ({ x: strip.x - 2 + i, y: row }))
      check('the server refuses the rest', it.ask({ type: 'line', kind: 'belt', path, turn: null }).includes(why))
      same('Belts on dry ground alone', path.map((tile) => it.at(tile)?.kind ?? null), ['belt', 'belt', null, null, 'belt', 'belt'])
    }
  },

  'an army in formation squeezes through a crossing, and all of it gets there': () => {
    for (const { seed, map, lines } of surveyed().slice(0, 6)) {
      const world = peaceful(createWorld(seed, THREE))
      for (const player of world.players.values()) put(champion(world, player.id), player.team === 0 ? { x: 40, y: 40 } : { x: map.width * map.tile - 40, y: 40 })
      // it's about the crossing, not what else is in the way
      world.map.nodes = []
      world.map.rocks = []
      refreshTerrain(world)
      world.teams[0].explored.fill(1)
      const match = matchFrom(world)
      const { x, y, along } = lines[0][0]!
      // across the line, away from home
      const over = along.y >= 0 ? { x: along.y, y: -along.x } : { x: -along.y, y: along.x }
      const from = (far: number): Point => ({ x: (x + over.x * far) * map.tile, y: (y + over.y * far) * map.tile })
      const units = Array.from({ length: 24 }, (_, i) => {
        const start = from(-9 - Math.floor(i / 6))
        return addBody(world, i % 3 ? 'grunt' : 'archer', 0, BLUE, { x: start.x + along.x * ((i % 6) - 2.5) * 30, y: start.y + along.y * ((i % 6) - 2.5) * 30 })
      })
      const ids = units.map(({ id }) => id)
      match.send(BLUE, { type: 'formation', units: ids, formation: 'wide', together: true })
      match.send(BLUE, { type: 'move', units: ids, to: from(9) })
      for (let i = 0; i < 45 * 4; i++) {
        for (let j = 0; j < ticks(0.25); j++) match.tick()
        allDry(world, ` on map ${seed}`)
      }
      const there = units.filter((unit) => distance(unit, from(9)) < 260 && !unit.destination).length
      same(`map ${seed}: how many got across`, there, units.length)
    }
  },

  'a wave walks to both Cores': () => {
    for (let seed = 0; seed < 4; seed++) {
      const world = peaceful(createWorld(seed, THREE))
      for (const player of world.players.values()) put(champion(world, player.id), player.team === 0 ? { x: 40, y: 40 } : { x: world.map.width * world.map.tile - 40, y: world.map.height * world.map.tile - 40 })
      const match = matchFrom(world)
      for (let which = 0; which < 2; which++) {
        for (const [id, it] of world.entities) if (it.shape === 'body' && it.wave) world.entities.delete(id)
        const cores = TEAMS.map((team) => world.entities.get(world.teams[team].core)!)
        for (const core of cores) core.health = core.maxHealth
        sendWave(world)
        for (let i = 0; i < 90 * 30 && cores.some((core) => core.health === core.maxHealth); i++) match.tick()
        for (const [team, core] of cores.entries()) check(`map ${seed}, wave ${which}: at the Core of Team ${team}`, core.health < core.maxHealth)
      }
    }
  },

  'they are learned as they are seen, tile by tile, and what is not seen is not told': () => {
    const world = peaceful(createWorld(1, THREE))
    const match = matchFrom(world)
    const all = landOf(world.map).filter(({ is }) => is === 'river' || is === 'mountain')
    const told = () => match.view(BLUE).land.filter(({ is }) => is === 'river' || is === 'mountain')
    const seenOnly = (): void => {
      const seen = world.teams[0].explored
      same('exactly what lies on ground it has seen', told(), all.filter(({ tile }) => seen[tile]))
    }
    seenOnly()
    const river = all.find(({ is, tile }) => is === 'river' && !world.teams[0].explored[tile])!
    const { x, y } = tileCentre(world.map, river.tile)
    put(champion(world, 0), { x: x - 80, y })
    tickVision(world)
    match.tick()
    seenOnly()
    check('some of it', told().some(({ tile }) => tile === river.tile) && told().length < all.length / 2)
    for (const word of ['crossing', 'mountains', 'rivers']) check(`no word of ${word}`, !JSON.stringify(match.view(BLUE)).toLowerCase().includes(word))
  },

  'an Order across a river nobody has seen finds the way as it goes, and ends on the far side': () => {
    for (const { seed, map, lines } of surveyed().slice(0, 6)) {
      const world = peaceful(createWorld(seed, THREE))
      const match = matchFrom(world)
      const it = champion(world, 0)
      const to = { x: (map.width / 2) * map.tile, y: (map.height / 2) * map.tile }
      world.bigMonster.backAt = Infinity
      for (const [id, body] of world.entities) if (body.shape === 'body' && body.team === null) world.entities.delete(id)
      check('dark', lines[0].every(({ x, y }) => !world.teams[0].explored[Math.floor(y) * map.width + Math.floor(x)]))
      match.send(BLUE, { type: 'move', to })
      for (let i = 0; i < ticks(120) && (it.destination || i < 2); i++) {
        match.tick()
        if (i % 10 === 0) check(`map ${seed}: on open ground`, canStand(world.terrain, it, bodyOf(it.kind).radius - 0.01))
      }
      check(`map ${seed}: ${distance(it, to).toFixed(0)} from it`, distance(it, to) < 120)
    }
  },

  'making a map stays quick': () => {
    const started = performance.now()
    for (let seed = 100; seed < 120; seed++) surveyMap(createRandom(seed), BIG_FROM)
    // about 35 ms on a quiet laptop: this only catches one that gets stuck
    check('a quarter of a second each at most', (performance.now() - started) / 20 < 250)
  },
}

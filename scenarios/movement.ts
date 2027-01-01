import { TICKS_PER_SECOND, type PlayerId, type Point } from '../src/sim/basics.ts'
import { MAP } from '../src/sim/content/map.ts'
import { worldSize } from '../src/sim/map/shape.ts'
import { BODIES } from '../src/sim/content/kinds.ts'
import { clearWalk, findPath, findPaths, searches, standingSpot } from '../src/sim/map/paths.ts'
import { areaCentre, canStand, tileCentre, tileIndex } from '../src/sim/map/terrain.ts'
import { createRandom } from '../src/sim/random.ts'
import { matchFrom } from '../src/sim/match.ts'
import { addBody, createWorld, refreshTerrain } from '../src/sim/world.ts'
import { away, champion, check, MID, MIDDLE, near, openWorld, peaceful, person, put, same, type Scenarios } from './harness.ts'

const WORLD = worldSize(MAP)

const { speed, radius } = BODIES.champion
const BLUE = 0 as PlayerId
const RED = 1 as PlayerId

export const movement: Scenarios = {
  'both Teams start mirrored beside their own Cores': () => {
    const world = peaceful(openWorld([person(0), person(0), person(0), person(0), person(0), person(1), person(1), person(1), person(1), person(1)]))
    for (let i = 0; i < 5; i++) {
      const [a, b] = [champion(world, i), champion(world, i + 5)]
      const { width, height } = worldSize(world.map)
      near('mirrored x', a.x + b.x, width, 1e-6)
      near('mirrored y', a.y + b.y, height, 1e-6)
      check('standing on free ground', canStand(world.terrain, a, radius) && canStand(world.terrain, b, radius))
    }
  },

  'a Champion walks at its speed': () => {
    const world = peaceful(openWorld())
    const match = matchFrom(world)
    const it = champion(world, 0)
    put(it, MIDDLE)
    match.send(BLUE, { type: 'move', to: { x: MIDDLE.x + 600, y: MIDDLE.y } })
    for (let i = 0; i < TICKS_PER_SECOND; i++) match.tick()
    near('pixels in one second', it.x - MIDDLE.x, speed, 0.5)
  },

  'it arrives, and stops': () => {
    const world = peaceful(openWorld())
    const match = matchFrom(world)
    const it = champion(world, 0)
    put(it, MIDDLE)
    const to = { x: MIDDLE.x + 90, y: MIDDLE.y + 40 }
    match.send(BLUE, { type: 'move', to })
    for (let i = 0; i < 60; i++) match.tick()
    check('there', away(it, to) <= 3)
    same('no destination left', it.destination, null)
  },

  'both Teams walk at the same speed, mirrored': () => {
    const world = peaceful(openWorld())
    const match = matchFrom(world)
    const [blue, red] = [champion(world, 0), champion(world, 1)]
    match.send(BLUE, { type: 'move', to: { x: blue.x + 300, y: blue.y - 100 } })
    match.send(RED, { type: 'move', to: { x: red.x - 300, y: red.y + 100 } })
    for (let i = 0; i < 45; i++) {
      match.tick()
      near('x', blue.x + red.x, WORLD.width, 1e-6)
      near('y', blue.y + red.y, WORLD.height, 1e-6)
    }
  },

  'mirrored Orders give mirrored walks, whichever Team gives them': () => {
    for (let seed = 0; seed < 25; seed++) {
      const world = createWorld(seed, [person(0), person(1)])
      const random = createRandom(seed + 9)
      const cores = world.map.cores.map((a) => areaCentre(MAP, a))
      for (let i = 0; i < 120; i++) {
        let from: Point
        do from = { x: random.whole(20, WORLD.width - 20), y: random.whole(20, WORLD.height - 20) }
        while (!canStand(world.terrain, from, radius))
        const to = i < 2 ? cores[i]! : { x: random.whole(0, WORLD.width), y: random.whole(0, WORLD.height) }
        const turn = (p: Point): Point => ({ x: WORLD.width - p.x, y: WORLD.height - p.y })
        const walk = (a: Point, b: Point): Point[] => findPath(world.terrain, a, standingSpot(world.terrain, b, radius, a), radius)
        const one = walk(from, to)
        const two = walk(turn(from), turn(to)).map(turn)
        same(`map ${seed}: corners`, two.length, one.length)
        one.forEach((point, n) => check(`map ${seed}, walk ${i}: mirrored`, away(point, two[n]!) < 1e-6))
      }
    }
  },

  'of equally near free spots, mirrored clicks get mirrored ones': () => {
    const world = peaceful(openWorld())
    const [blue, red] = world.map.cores.map((a) => areaCentre(MAP, a)) as [Point, Point]
    for (const [dx, dy] of [[-300, 0], [300, 0], [0, -300], [0, 300]] as const) {
      const one = standingSpot(world.terrain, blue, radius, { x: blue.x + dx, y: blue.y + dy })
      const two = standingSpot(world.terrain, red, radius, { x: red.x - dx, y: red.y - dy })
      near('x', one.x + two.x, WORLD.width, 1e-6)
      near('y', one.y + two.y, WORLD.height, 1e-6)
    }
  },

  'one Order to fifty bodies makes one search, and every path is clear': () => {
    for (let seed = 0; seed < 20; seed++) {
      const world = createWorld(seed, [person(0), person(1)])
      const random = createRandom(seed + 5)
      const spot = (x: number, y: number): Point => standingSpot(world.terrain, { x: x + random.whole(-90, 90), y: y + random.whole(-90, 90) }, 9, MIDDLE)
      const walkers = Array.from({ length: 50 }, () => ({ from: spot(420, 1250), to: spot(2700, 720), radius: 9 }))
      const before = searches.fields
      const paths = findPaths(world.terrain, walkers)
      check('at most one search', searches.fields - before <= 1)
      walkers.forEach(({ from, to, radius: size }, i) => {
        let here = from
        for (const corner of paths[i]!) {
          check(`map ${seed}: clear`, clearWalk(world.terrain, here, corner, size))
          here = corner
        }
        check(`map ${seed}: gets there`, away(here, to) < 1e-6)
      })
    }
  },

  'a map of another size works': () => {
    const world = createWorld(3, [person(0), person(1)])
    world.map.width = 120
    world.map.height = 90
    world.map.rocks = []
    refreshTerrain(world)
    const far = { x: 4700, y: 3500 }
    same('a path beyond the usual edge', findPath(world.terrain, champion(world, 0), far, radius).at(-1), far)
  },

  'S stops it where it is': () => {
    const world = peaceful(openWorld())
    const match = matchFrom(world)
    const it = champion(world, 0)
    put(it, MIDDLE)
    match.send(BLUE, { type: 'move', to: { x: MIDDLE.x + 500, y: MIDDLE.y } })
    for (let i = 0; i < 10; i++) match.tick()
    match.send(BLUE, { type: 'stop' })
    match.tick()
    const stopped = { x: it.x, y: it.y }
    for (let i = 0; i < 20; i++) match.tick()
    same('still there', { x: it.x, y: it.y }, stopped)
  },

  'the latest Order in a tick is the one that counts': () => {
    const world = peaceful(openWorld())
    const match = matchFrom(world)
    const it = champion(world, 0)
    put(it, MIDDLE)
    match.send(BLUE, { type: 'move', to: { x: MIDDLE.x - 300, y: MIDDLE.y } })
    match.send(BLUE, { type: 'move', to: { x: MIDDLE.x + 300, y: MIDDLE.y } })
    match.tick()
    check('went right', it.x > MIDDLE.x)
  },

  'it walks round a wall of rocks without touching it': () => {
    const world = peaceful(openWorld())
    world.map.rocks = [{ x: MID.x, y: MID.y - 8, w: 2, h: 16 }]
    refreshTerrain(world)
    const match = matchFrom(world)
    const it = champion(world, 0)
    put(it, { x: MIDDLE.x - 120, y: MIDDLE.y })
    const to = { x: MIDDLE.x + 200, y: MIDDLE.y }
    match.send(BLUE, { type: 'move', to })
    for (let i = 0; i < 20 * TICKS_PER_SECOND && it.destination !== null || i === 0; i++) {
      match.tick()
      check('never inside rock', canStand(world.terrain, it, radius))
    }
    check('got round', away(it, to) <= 3)
  },

  'sent into a Core or rock, it stops at the nearest free ground': () => {
    const world = peaceful(openWorld())
    const match = matchFrom(world)
    const it = champion(world, 0)
    const core = areaCentre(MAP, world.map.cores[0]!)
    match.send(BLUE, { type: 'move', to: core })
    for (let i = 0; i < 10 * TICKS_PER_SECOND; i++) match.tick()
    same('stopped', it.destination, null)
    check('beside it', canStand(world.terrain, it, radius) && away(it, core) < 150)
  },

  'sent somewhere walled off, it goes as near as it can and stops': () => {
    const world = peaceful(openWorld())
    world.map.rocks = [{ x: 30, y: 10, w: 7, h: 1 }, { x: 30, y: 16, w: 7, h: 1 }, { x: 30, y: 11, w: 1, h: 5 }, { x: 36, y: 11, w: 1, h: 5 }]
    refreshTerrain(world)
    const match = matchFrom(world)
    const it = champion(world, 0)
    put(it, { x: 1000, y: 560 })
    match.send(BLUE, { type: 'move', to: { x: 1340, y: 540 } })
    for (let i = 0; i < 15 * TICKS_PER_SECOND; i++) match.tick()
    same('stopped', it.destination, null)
    check('outside the walls, and close', (it.x < 1200 || it.x > 1480 || it.y < 400 || it.y > 680) && away(it, { x: 1340, y: 540 }) < 260)
  },

  'no path cuts a corner between rocks': () => {
    const world = peaceful(openWorld())
    // a diagonal wall, where each rock only touches the next at a corner
    world.map.rocks = Array.from({ length: 16 }, (_, i) => ({ x: 34 + i, y: 17 + i, w: 1, h: 1 }))
    refreshTerrain(world)
    const from = tileCentre(MAP, tileIndex(MAP, 40, 26))
    const to = tileCentre(MAP, tileIndex(MAP, 44, 23))
    check('blocked straight on', !clearWalk(world.terrain, from, to, radius))
    let here = from
    for (const corner of findPath(world.terrain, from, to, radius)) {
      check(`clear to ${corner.x},${corner.y}`, clearWalk(world.terrain, here, corner, radius))
      here = corner
    }
    same('gets there', here, to)
  },

  'Champions never end up standing inside each other': () => {
    const world = peaceful(openWorld([person(0), person(0), person(0), person(1), person(1)]))
    const match = matchFrom(world)
    const all = [0, 1, 2, 3, 4].map((i) => champion(world, i))
    all.forEach((it, i) => put(it, { x: MIDDLE.x + i * 4, y: MIDDLE.y }))
    for (let i = 0; i < 90; i++) match.tick()
    all.forEach((a, i) => { for (const b of all.slice(i + 1)) check('apart', away(a, b) > radius * 2 - 2) })
  },

  'two walking head-on get past each other': () => {
    const world = peaceful(openWorld())
    const match = matchFrom(world)
    const [a, b] = [champion(world, 0), champion(world, 1)]
    put(a, { x: MIDDLE.x - 150, y: MIDDLE.y })
    put(b, { x: MIDDLE.x + 150, y: MIDDLE.y })
    const [toA, toB] = [{ x: MIDDLE.x + 150, y: MIDDLE.y }, { x: MIDDLE.x - 150, y: MIDDLE.y }]
    match.send(BLUE, { type: 'move', to: toA })
    match.send(RED, { type: 'move', to: toB })
    for (let i = 0; i < 8 * TICKS_PER_SECOND; i++) match.tick()
    check('both arrived', away(a, toA) < 5 && away(b, toB) < 5)
  },

  'two sent to one spot both settle': () => {
    const world = peaceful(openWorld([person(0), person(0), person(1)]))
    const match = matchFrom(world)
    const [a, b] = [champion(world, 0), champion(world, 1)]
    put(a, { x: MIDDLE.x - 150, y: MIDDLE.y })
    put(b, { x: MIDDLE.x, y: MIDDLE.y - 150 })
    match.send(BLUE, { type: 'move', to: MIDDLE })
    match.send(RED, { type: 'move', to: MIDDLE })
    for (let i = 0; i < 12 * TICKS_PER_SECOND; i++) match.tick()
    same('both stopped', [a.destination, b.destination], [null, null])
  },

  'on real maps it reaches every Node, Camp and the other Core, never inside rock': () => {
    for (let seed = 0; seed < 12; seed++) {
      // the bigger map is for a bigger Team. The rest of it stays at home
      const world = peaceful(createWorld(seed, [person(0), person(1), ...(seed % 3 === 2 ? [person(0), person(0)] : [])]))
      const match = matchFrom(world)
      const it = champion(world, 0)
      put(champion(world, 1), { x: 20, y: 20 })
      const targets: Point[] = [...world.map.nodes.map((a) => areaCentre(MAP, a)), areaCentre(MAP, world.map.cores[1]!), ...world.map.camps.map((c) => ({ x: (c.x + 0.5) * MAP.tile, y: (c.y + 0.5) * MAP.tile }))]
      for (const to of targets) {
        match.send(BLUE, { type: 'move', to })
        match.tick()
        // from one end of the bigger map to the other, by way of the crossings
        for (let i = 0; i < 150 * TICKS_PER_SECOND && it.destination; i++) {
          match.tick()
          if (!canStand(world.terrain, it, radius)) throw new Error(`inside rock on map ${seed}`)
        }
        check(`map ${seed}: reached ${to.x},${to.y}`, it.destination === null && away(it, to) < 160)
      }
    }
  },

  'Units setting off again in one tick each go their own way, and not by way of each other': () => {
    const world = peaceful(openWorld([person(0), person(1)]))
    world.map.rocks = [{ x: MID.x - 4, y: MID.y - 3, w: 1, h: 7 }, { x: MID.x + 4, y: MID.y - 3, w: 1, h: 7 }]
    refreshTerrain(world)
    const match = matchFrom(world)
    const units = [-40, 40].map((dx) => addBody(world, 'grunt', 0, BLUE, { x: MIDDLE.x + dx, y: MIDDLE.y }))
    const goals = [{ x: MIDDLE.x + 420, y: MIDDLE.y }, { x: MIDDLE.x - 420, y: MIDDLE.y }]
    units.forEach((unit, i) => match.send(BLUE, { type: 'move', to: goals[i]!, units: [unit.id] }))
    match.tick()
    const length = (i: number): number => {
      const unit = units[i]!
      let here: Point = unit
      return unit.path.reduce((sum, to) => { const step = away(here, to); here = to; return sum + step }, 0)
    }
    const before = [length(0), length(1)]
    for (const unit of units) { // as after a chase, or being stopped
      unit.errand = null
      unit.path = []
      unit.destination = null
    }
    match.tick()
    before.forEach((was, i) => check(`no detour: ${was} then ${length(i)}`, length(i) > 0 && length(i) <= was * 1.02))
  },

  'random Orders never put anyone in rock or off the map': () => {
    for (let seed = 0; seed < 8; seed++) {
      const players = [person(0), person(0), person(0), person(1), person(1), person(1)]
      const world = peaceful(createWorld(seed, players))
      const { width, height } = worldSize(world.map)
      const match = matchFrom(world)
      const random = createRandom(seed + 1000)
      for (let tick = 0; tick < 1500; tick++) {
        if (tick % 40 === 0) players.forEach((_, i) => match.send(i as PlayerId, { type: 'move', to: { x: random.whole(0, width), y: random.whole(0, height) } }))
        match.tick()
        players.forEach((_, i) => check(`Player ${i} on free ground, map ${seed}`, canStand(world.terrain, champion(world, i), radius)))
      }
    }
  },

  'the same seed and Orders play the same match': () => {
    const play = (): string => {
      const world = createWorld(321, [person(0), person(1)])
      const match = matchFrom(world)
      match.send(BLUE, { type: 'move', to: { x: 2200, y: 700 } })
      match.send(RED, { type: 'move', to: { x: 900, y: 1300 } })
      for (let i = 0; i < 400; i++) match.tick()
      return JSON.stringify([...world.entities.values()])
    }
    same('match', play(), play())
  },
}

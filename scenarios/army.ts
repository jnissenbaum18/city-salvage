// What an Army player tells a group in a fight: rows, lines, and Hold. And friends never stand inside each other.

import { createCamera, toScreen, useMap } from '../src/client/camera.ts'
import { createControls } from '../src/client/controls.ts'
import { placesAlong, type DrawnLine } from '../src/client/line-drawing.ts'
import { createMotion } from '../src/client/motion.ts'
import { createSelection } from '../src/client/selection.ts'
import { parseToServer } from '../src/protocol.ts'
import { TICKS_PER_SECOND, type PlayerId, type Point, type TeamId } from '../src/sim/basics.ts'
import { FORMATION_KINDS, FORMATIONS } from '../src/sim/content/formations.ts'
import { BODIES, bodyOf, TRAINABLE, type BodyKind } from '../src/sim/content/kinds.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { worldSize } from '../src/sim/map/shape.ts'
import { matchFrom, type Match } from '../src/sim/match.ts'
import type { Order } from '../src/sim/orders.ts'
import { createRandom } from '../src/sim/random.ts'
import { rowOf } from '../src/sim/shared/formation.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { addBody, addBuilding, createWorld, refreshTerrain, type Body, type World } from '../src/sim/world.ts'
import { twins } from './fairness.ts'
import { away, champion, check, MIDDLE, near, openWorld, person, put, same, type Scenarios } from './harness.ts'

const BLUE = 0 as PlayerId
const RED = 1 as PlayerId
const MIXED: readonly BodyKind[] = ['grunt', 'archer', 'shieldbearer', 'archer', 'giant', 'healer', 'grunt', 'archer', 'outrider', 'grunt', 'catapult', 'grunt']

const at = (dx: number, dy = 0): Point => ({ x: MIDDLE.x + dx, y: MIDDLE.y + dy })
const ids = (units: readonly Body[]) => units.map((unit) => unit.id)

/** Flat ground, with both Champions out of the way. */
function field(): { world: World; match: Match; run(seconds: number): void } {
  const world = openWorld()
  const { width, height } = worldSize(world.map)
  put(champion(world, 0), { x: 60, y: 60 })
  put(champion(world, 1), { x: width - 60, y: height - 60 })
  const match = matchFrom(world)
  return { world, match, run: (seconds) => { for (let i = 0; i < seconds * TICKS_PER_SECOND; i++) match.tick() } }
}

/** A mixed crowd in no order, the same for the other Team turned half round. */
function crowd(world: World, team: TeamId, middle: Point, count = 24, kinds: readonly BodyKind[] = MIXED): Body[] {
  const turn = team === 0 ? 1 : -1
  return Array.from({ length: count }, (_, i) => addBody(world, kinds[(i * 7) % kinds.length]!, team, team as unknown as PlayerId, {
    x: middle.x + turn * ((i % 5) - 2) * 26, y: middle.y + turn * (Math.floor(i / 5) - 2) * 26,
  }))
}

/** How far each row reaches along a way, from its furthest back to its furthest on. */
function reaches(units: readonly Body[], ahead: Point): Map<string, { back: number; on: number }> {
  const rows = new Map<string, { back: number; on: number }>()
  for (const unit of units) {
    const far = unit.x * ahead.x + unit.y * ahead.y
    const { back, on } = rows.get(rowOf(unit.kind)) ?? { back: Infinity, on: -Infinity }
    rows.set(rowOf(unit.kind), { back: Math.min(back, far), on: Math.max(on, far) })
  }
  return rows
}

function inOrder(units: readonly Body[], ahead: Point): boolean {
  const rows = reaches(units, ahead)
  const there = ['front', 'shooters', 'helpers', 'siege'].flatMap((row) => rows.get(row) ?? [])
  return there.every((row, i) => i === 0 || row.on < there[i - 1]!.back)
}

/** The most any two friends are inside each other, as a share of the room they take. */
function overlap(world: World): number {
  const bodies = [...world.entities.values()].filter((it): it is Body => it.shape === 'body')
  let most = 0
  bodies.forEach((a, i) => {
    for (const b of bodies.slice(i + 1)) {
      if (a.team !== b.team) continue
      const room = bodyOf(a.kind).radius + bodyOf(b.kind).radius
      most = Math.max(most, (room - away(a, b)) / room)
    }
  })
  return most
}

/** A person's screen, with these selected. */
function screen(world: World, match: Match, chosen: readonly Body[]) {
  const sent: Order[] = []
  const camera = { ...createCamera(), width: 1280, height: 720 }
  useMap(camera, world.map)
  const selection = createSelection()
  selection.set(ids(chosen))
  const controls = createControls({
    known: () => knownFrom(match.view(BLUE), world.map), camera, motion: createMotion(), selection, send: (order) => void sent.push(order), say: () => {},
  })
  return { sent, controls, selection, on: (point: Point) => toScreen(camera, point) }
}

const holdStill = (ms: number): void => {
  const until = performance.now() + ms
  while (performance.now() < until);
}

export const army: Scenarios = {
  'a kind has its row from what it does: tough Units in front, shooters, Healers, then siege engines': () => {
    same('rows', TRAINABLE.map((kind) => [kind, rowOf(kind)]), [
      ['grunt', 'front'], ['giant', 'front'], ['archer', 'shooters'], ['outrider', 'front'], ['shieldbearer', 'front'],
      ['healer', 'helpers'], ['catapult', 'siege'], ['trebuchet', 'siege'], ['builder', 'helpers'],
    ])
  },

  'a group sent to fight stands in rows, facing the way it went, whichever way that is': () => {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0.6, -0.8]] as const) {
      const { world, match, run } = field()
      const units = crowd(world, 0, MIDDLE)
      match.send(BLUE, { type: 'attackMove', to: at(dx * 420, dy * 420), units: ids(units) })
      run(20)
      check('all there', units.every((unit) => unit.task.do === 'idle'))
      check(`in rows, going ${dx},${dy}`, inOrder(units, { x: dx, y: dy }))
      for (const { facing } of units) near('facing on', Math.cos(facing) * dx + Math.sin(facing) * dy, 1, 0.05)
    }
  },

  'and is in rows well before it gets there, however it was mixed up': () => {
    const { world, match, run } = field()
    const units = crowd(world, 0, at(-700))
    match.send(BLUE, { type: 'attackMove', to: at(500), units: ids(units) })
    check('mixed up', !inOrder(units, { x: 1, y: 0 }))
    run(9)
    check('still walking', units.every((unit) => unit.destination))
    const rows = reaches(units, { x: 1, y: 0 })
    check('shooters behind the first of the front', rows.get('shooters')!.on < rows.get('front')!.on - 20)
    check('Healers behind the shooters', rows.get('helpers')!.on < rows.get('shooters')!.on)
    check('siege engines last', rows.get('siege')!.on < rows.get('helpers')!.back)
  },

  "a group on its way to fight goes at its slowest one's pace, and doesn't wait for someone far behind or slow": () => {
    const { world, match, run } = field()
    const units = crowd(world, 0, at(-600), 8, ['giant', 'archer', 'outrider', 'archer'])
    const late = addBody(world, 'grunt', 0, BLUE, at(-1100))
    const engine = addBody(world, 'trebuchet', 0, BLUE, at(-600, 100))
    match.send(BLUE, { type: 'attackMove', to: at(500), units: ids([...units, late, engine]) })
    run(5)
    const from = units.map(({ x }) => x)
    run(4)
    const speeds = units.map(({ x }, i) => (x - from[i]!) / 4)
    for (const speed of speeds) check(`a Giant's ${BODIES.giant.speed}, or not much slower: ${speed}`, speed < BODIES.giant.speed + 6 && speed > BODIES.giant.speed * 0.7)
    check('the late one catches up', late.x - at(-1100).x > BODIES.grunt.speed * 8)
  },

  'marching Free, a group goes each at its own speed': () => {
    const { world, match, run } = field()
    const [slow, fast] = [addBody(world, 'giant', 0, BLUE, at(-300)), addBody(world, 'outrider', 0, BLUE, at(-300, 60))]
    slow.together = fast.together = false
    match.send(BLUE, { type: 'move', to: at(600), units: ids([slow, fast]) })
    run(3)
    near('the Giant', slow.x - at(-300).x, BODIES.giant.speed * 3, 6)
    near('the Outrider', fast.x - at(-300).x, BODIES.outrider.speed * 3, 6)
  },

  'along a line somebody drew the front row stands on it, facing left of the way it was drawn, for a move as for an attack': () => {
    for (const type of ['move', 'attackMove'] as const) {
      for (const [from, to, ahead] of [[at(200, -180), at(200, 180), { x: 1, y: 0 }], [at(200, 180), at(200, -180), { x: -1, y: 0 }], [at(-180, 100), at(180, 100), { x: 0, y: -1 }]] as const) {
        const { world, match, run } = field()
        const units = crowd(world, 0, MIDDLE)
        match.send(BLUE, { type, from, to, units: ids(units) })
        run(14)
        check('in rows', inOrder(units, ahead))
        const onLine = units.filter((unit) => Math.abs((unit.x - from.x) * ahead.x + (unit.y - from.y) * ahead.y) < 8)
        check(`several stand on it: ${onLine.length}`, onLine.length >= 6 && onLine.every((unit) => rowOf(unit.kind) === 'front'))
        const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
        for (const unit of onLine) check('and no further than its ends', away(unit, middle) < away(from, to) / 2 + 12)
      }
    }
  },

  'a longer line makes them wider, a shorter one deeper, and too long a one only so wide': () => {
    const wide = (length: number): number => {
      const { world, match, run } = field()
      const units = crowd(world, 0, MIDDLE, 10, ['grunt'])
      match.send(BLUE, { type: 'move', from: at(200, -length / 2), to: at(200, length / 2), units: ids(units) })
      run(12)
      return Math.max(...units.map(({ y }) => y)) - Math.min(...units.map(({ y }) => y))
    }
    const [short, long, longest, off] = [wide(90), wide(400), wide(900), wide(1200)]
    check(`${short} < ${long} < ${longest}`, short! < 100 && long! > 380 && long! < 410 && longest! > long!)
    near('no wider still', off!, longest!, 2)
    check('never too far apart', longest! <= 9 * (BODIES.grunt.radius * 2 + FORMATIONS.wide.spacing.widest) * 1.4)
  },

  'the preview shows where the server really puts them, among rocks and buildings too': () => {
    const random = createRandom(5)
    for (let seed = 0; seed < 12; seed++) {
      const world = createWorld(seed, seed % 3 ? [person(0), person(1)] : [person(0), person(0), person(0), person(1), person(1), person(1)])
      const { width, height } = worldSize(world.map)
      const core = world.entities.get(world.teams[0].core)!
      const blue = [...world.players.values()].find((player) => player.team === 0)!.id
      addBuilding(world, 'house', 0, blue, { x: core.x + 240, y: core.y })
      addBuilding(world, 'wall', 0, blue, { x: core.x + 340, y: core.y + 20 })
      const units = MIXED.map((kind, i) => addBody(world, kind, 0, blue, { x: core.x + 130 + (i % 4) * 30, y: core.y + 60 + Math.floor(i / 4) * 30 }))
      // all in one formation, or some in each
      units.forEach((unit, i) => { unit.formation = FORMATION_KINDS[(seed < 6 ? seed : i) % 3]! })
      const match = matchFrom(world)
      for (let i = 0; i < 12; i++) {
        const known = knownFrom(match.view(blue), world.map)
        const nearby = i < 6
        const point = (): Point => nearby
          ? { x: core.x + random.whole(100, 420), y: core.y + random.whole(-200, 200) }
          : { x: random.whole(-50, width + 50), y: random.whole(-50, height + 50) }
        const line: DrawnLine = { type: i % 2 ? 'move' : 'attackMove', from: point(), to: point() }
        const going = ids(units)
        const { standing, facing } = placesAlong(known, going, line)
        // where they stand as the browser has them, before the tick moves anyone
        for (const unit of units) Object.assign(unit, { x: Math.round(unit.x), y: Math.round(unit.y) })
        const again = placesAlong(knownFrom(match.view(blue), world.map), going, line)
        match.send(blue, { ...line, units: going })
        match.tick()
        units.forEach(({ task }, n) => {
          // one that stands there already is done at once
          if (task.do === 'idle' && away(units[n]!, again.standing[n]!.at) < 8) return
          check('sent', task.do === line.type)
          if (task.do === 'move' || task.do === 'attackMove') same(`map ${seed}, line ${i}, ${units[n]!.kind}`, [task.to, task.facing], [again.standing[n]!.at, again.facing])
        })
        near('the same before', facing, again.facing, 1e-9)
        same('of the same kinds', standing.map(({ kind }) => kind), again.standing.map(({ kind }) => kind))
      }
    }
  },

  'the server takes only a line it can use, and one off the map puts nobody off it': () => {
    const order = (more: object): boolean => parseToServer(JSON.stringify({ type: 'order', order: { type: 'move', to: { x: 5, y: 5 }, units: [1, 2], ...more } })) !== null
    check('a line', order({ from: { x: 900, y: 5 } }))
    check('without one', order({}))
    for (const from of [null, 7, {}, { x: 'a', y: 5 }, { x: -1, y: 5 }, { x: 1e9, y: 5 }, { x: 5 }]) check(`not ${JSON.stringify(from)}`, !order({ from }))
    const { world, match, run } = field()
    const { width, height } = worldSize(world.map)
    const units = crowd(world, 0, { x: width - 300, y: height - 300 }, 12)
    match.send(BLUE, { type: 'attackMove', from: { x: 1e6, y: 0 }, to: { x: 1e6, y: 1e6 }, units: ids(units) })
    run(3)
    for (const { task } of units) if (task.do === 'attackMove') check('on the map', task.to.x > 0 && task.to.x < width && task.to.y > 0 && task.to.y < height)
  },

  'on Hold a Unit keeps its place and fights only what comes in reach': () => {
    const { world, match, run } = field()
    const [holds, idles] = [addBody(world, 'grunt', 0, BLUE, at(0, -300)), addBody(world, 'grunt', 0, BLUE, at(0, 300))]
    const foes = [-300, 300].map((dy) => addBody(world, 'giant', 1, RED, at(150, dy)))
    for (const foe of foes) foe.readyAt = Infinity
    match.send(RED, { type: 'hold', units: ids(foes) })
    match.send(BLUE, { type: 'hold', units: [holds.id] })
    run(3)
    same('it stays', { x: holds.x, y: holds.y }, at(0, -300))
    check('the other went to fight', idles.x > at(40).x && foes[1]!.health < foes[1]!.maxHealth)
    same('nothing was in reach', foes[0]!.health, foes[0]!.maxHealth)
    put(foes[0]!, at(60, -300))
    run(1)
    check('now it is', foes[0]!.health < foes[0]!.maxHealth)
    same('and still it stays', { x: holds.x, y: holds.y }, at(0, -300))
  },

  'an Archer on Hold never steps back, and a Healer on Hold heals only who is in reach': () => {
    const { world, match, run } = field()
    const archer = addBody(world, 'archer', 0, BLUE, MIDDLE)
    const foe = addBody(world, 'shieldbearer', 1, RED, at(55))
    foe.readyAt = Infinity
    const healer = addBody(world, 'healer', 0, BLUE, at(0, 300))
    const [near1, far] = [addBody(world, 'giant', 0, BLUE, at(100, 300)), addBody(world, 'giant', 0, BLUE, at(260, 300))]
    near1.health = 700
    far.health = 100
    match.send(RED, { type: 'hold', units: [foe.id] })
    match.send(BLUE, { type: 'hold', units: ids([archer, healer]) })
    run(4)
    same('the Archer', { x: archer.x, y: archer.y }, MIDDLE)
    check('shot', foe.health < foe.maxHealth)
    same('the Healer', { x: healer.x, y: healer.y }, at(0, 300))
    check('healed', near1.health > 700)
    same('out of reach', far.health, 100)
  },

  'pushed off its place, a Unit on Hold walks back to it': () => {
    const { world, match, run } = field()
    const unit = addBody(world, 'grunt', 0, BLUE, MIDDLE)
    match.send(BLUE, { type: 'hold', units: [unit.id] })
    run(1)
    unit.x += 50
    run(2)
    check(`back: ${away(unit, MIDDLE)}`, away(unit, MIDDLE) <= TUNING.fight.placeWithin + 1)
    same('and still on Hold', unit.task.do, 'hold')
  },

  'told to Hold just as they reach their row, Units still end in their own places': () => {
    const { world, match, run } = field()
    const units = crowd(world, 0, MIDDLE)
    match.send(BLUE, { type: 'move', from: at(200, -180), to: at(200, 180), units: ids(units) })
    match.tick()
    const places = units.map(({ task }) => (task.do === 'move' ? task.to : MIDDLE))
    for (let i = 0; i < 20 && units.some(({ task }) => task.do !== 'idle'); i++) run(1)
    match.send(BLUE, { type: 'hold', units: ids(units) })
    run(6)
    units.forEach((unit, i) => check(`${unit.kind} in its place`, unit.task.do === 'hold' && away(unit, places[i]!) < 12))
  },

  'moving, attacking or stopping ends Hold, and Builders never hold': () => {
    const { world, match } = field()
    const unit = addBody(world, 'grunt', 0, BLUE, MIDDLE)
    const builder = addBody(world, 'builder', 0, BLUE, at(0, 100))
    const foe = addBody(world, 'grunt', 1, RED, at(120))
    const orders: Order[] = [{ type: 'move', to: at(-200) }, { type: 'attackMove', to: at(-200) }, { type: 'attack', target: foe.id }, { type: 'stop' }]
    for (const order of orders) {
      match.send(BLUE, { type: 'hold', units: ids([unit, builder]) })
      match.tick()
      same('holding', [unit.task.do, builder.task.do], ['hold', 'idle'])
      match.send(BLUE, { ...order, units: [unit.id] } as Order)
      match.tick()
      check(order.type, unit.task.do !== 'hold')
    }
    match.send(RED, { type: 'hold', units: [unit.id] })
    match.tick()
    check("nor by the other Team's word", unit.task.do !== 'hold')
  },

  'friends never stand inside each other: in a battle, or all at one target': () => {
    const most = (name: string, seconds: number, set: (world: World, match: Match) => void): void => {
      const { world, match, run } = field()
      set(world, match)
      let worst = 0
      for (let i = 0; i < seconds * TICKS_PER_SECOND; i++) {
        run(1 / TICKS_PER_SECOND)
        if (i > 5) worst = Math.max(worst, overlap(world))
      }
      check(`${name}: ${worst.toFixed(3)}`, worst < 0.1)
    }
    most('a battle', 20, (world, match) => {
      const armies = [crowd(world, 0, at(-350), 40), crowd(world, 1, at(350), 40)]
      armies.forEach((units, team) => match.send(team as PlayerId, { type: 'attackMove', to: MIDDLE, units: ids(units) }))
    })
    for (const kind of ['giant', 'barracks'] as const) {
      most(`all at one ${kind}`, 15, (world, match) => {
        const target = kind === 'giant' ? addBody(world, kind, 1, RED, MIDDLE) : addBuilding(world, kind, 1, RED, at(20, 20))
        target.health = target.maxHealth = 1e6
        refreshTerrain(world)
        const units = crowd(world, 0, at(-200), 24, ['grunt', 'grunt', 'shieldbearer'])
        match.tick()
        match.send(BLUE, { type: 'attack', target: target.id, units: ids(units) })
      })
    }
  },

  'but friends going opposite ways squeeze past each other in a lane one tile wide': () => {
    const { world, match, run } = field()
    const { tile } = world.map
    const [x, y] = [Math.round(MIDDLE.x / tile), Math.round(MIDDLE.y / tile)]
    world.map.rocks = [{ x: x - 5, y: y - 6, w: 10, h: 6 }, { x: x - 5, y: y + 1, w: 10, h: 6 }]
    refreshTerrain(world)
    const lane = (y + 0.5) * tile
    const line = (side: number): Body[] =>
      Array.from({ length: 6 }, (_, i) => addBody(world, i % 3 ? 'grunt' : 'shieldbearer', 0, BLUE, { x: x * tile + side * (240 + i * 30), y: lane }))
    const [east, west] = [line(-1), line(1)]
    match.send(BLUE, { type: 'move', to: { x: x * tile + 320, y: lane }, units: ids(east) })
    match.send(BLUE, { type: 'move', to: { x: x * tile - 320, y: lane }, units: ids(west) })
    run(16)
    const through = east.filter((it) => it.x > (x + 5) * tile).length + west.filter((it) => it.x < (x - 5) * tile).length
    same('everyone is through', through, 12)
  },

  'the same battle turned half round comes out the same: rows, lines and Hold favor neither Team': () => {
    const { width, height } = worldSize(openWorld().map)
    const turn = ({ x, y }: Point): Point => ({ x: width - x, y: height - y })
    let fell = 0
    for (let seed = 0; seed < 6; seed++) {
      const { world, match, run } = field()
      const random = createRandom(seed + 70)
      const armies = [crowd(world, 0, at(-300, 40), 30), crowd(world, 1, turn(at(-300, 40)), 30)]
      for (let step = 0; step < 14; step++) {
        const from = random.next() < 0.6 ? at(random.whole(-250, 100), random.whole(-250, 250)) : undefined
        const to = at(random.whole(-150, 150), random.whole(-250, 250))
        const type = random.pick(['attackMove', 'attackMove', 'move', 'hold'] as const)
        const some = random.next() < 0.5 ? 0 : random.whole(1, 20)
        for (const team of [0, 1] as const) {
          const turned = (point: Point): Point => (team === 0 ? point : turn(point))
          // listed the other way round, which must change nothing
          const units = ids(armies[team]!.slice(some)).sort((a, b) => a - b)
          match.send(team as unknown as PlayerId, type === 'hold' ? { type, units } : { type, to: turned(to), units, ...(from && { from: turned(from) }) })
        }
        run(2.5)
        const twin = twins(world)
        for (const entity of world.entities.values()) {
          const odd = twin(entity)
          if (odd) throw new Error(`battle ${seed}, step ${step}: no twin for ${odd}`)
        }
      }
      fell += 60 - armies.flat().filter((unit) => world.entities.has(unit.id)).length
    }
    check(`they fought: ${fell} fell`, fell > 60)
  },

  'a right-click sends them at the press, as before. Only dragging on from it draws a line': () => {
    const { world, match } = field()
    const units = crowd(world, 0, at(-200), 6)
    const { sent, controls, on } = screen(world, match, units)
    controls.rightClick(on(at(100)))
    same('sent at once', sent.map((order) => [order.type, 'from' in order]), [['move', false]])
    controls.drag({ x: on(at(100)).x + 90, y: on(at(100)).y })
    controls.release()
    same('a quick click with a shaky hand is still a click', sent.length, 1)

    controls.rightClick(on(at(100, -100)))
    holdStill(140)
    controls.drag(on(at(100, 100)))
    check('it shows', controls.line() !== null)
    controls.release()
    const last = sent.at(-1)!
    check('a line', sent.length === 3 && last.type === 'move' && last.from !== undefined)
    if (last.type === 'move') {
      near('from the press', away(last.from!, at(100, -100)), 0, 1)
      near('to the end', away(last.to, at(100, 100)), 0, 1)
      same('for them', [...last.units!].sort(), ids(units).sort())
    }
    same('and is over', controls.line(), null)
  },

  'A and a left drag draws a line to attack along, Esc drops one, and a press on an enemy never starts one': () => {
    const { world, match } = field()
    const units = crowd(world, 0, at(-200), 6)
    const foe = addBody(world, 'giant', 1, RED, at(-60))
    match.tick()
    const { sent, controls, on } = screen(world, match, units)
    const drag = (): void => {
      holdStill(140)
      controls.drag(on(at(100, 100)))
    }
    controls.startAttackMove()
    check('used by aiming', controls.press(on(at(100, -100)), false))
    drag()
    controls.release()
    same('attack-moves', sent.map((order) => [order.type, 'from' in order && order.from !== undefined]), [['attackMove', false], ['attackMove', true]])

    controls.rightClick(on(at(100, -100)))
    drag()
    controls.cancel()
    controls.release()
    same('dropped', sent.length, 3)
    controls.rightClick(on(foe))
    drag()
    controls.release()
    same('one attack', [sent.length, sent.at(-1)!.type], [4, 'attack'])
  },

  'H is Hold with Army Units selected, and a House or a Healer the rest of the time': () => {
    const { world, match } = field()
    const units = crowd(world, 0, at(-200), 4)
    const { sent, controls, selection } = screen(world, match, units)
    check('Hold', controls.holdKey())
    same('sent', sent, [{ type: 'hold', units: sent[0]!.type === 'hold' ? sent[0]!.units : [] }])
    controls.toggleMenu('build')
    check('with a menu open, its letter', !controls.holdKey())
    controls.toggleMenu('build')
    selection.set([champion(world, 0).id])
    check('with only a Champion, not', !controls.holdKey())
    same('nothing more', sent.length, 1)
  },
}

// Formations: how a group stands, what that does for it, and marching Together or Free.

import { createCamera, useMap } from '../src/client/camera.ts'
import { createControls, type Mark } from '../src/client/controls.ts'
import { effectsOf, formationState, FORMATION_KEYS } from '../src/client/formations.ts'
import { placesFor } from '../src/client/order-options/footprint.ts'
import { createMotion } from '../src/client/motion.ts'
import { createSelection } from '../src/client/selection.ts'
import { formOuting } from '../src/ai/formations.ts'
import type { Look, Mind } from '../src/ai/mind.ts'
import { AI } from '../src/ai/tuning.ts'
import { withComputers } from '../src/ai/computers.ts'
import { parseToServer } from '../src/protocol.ts'
import { TICKS_PER_SECOND, ticks, type PlayerId, type Point, type TeamId } from '../src/sim/basics.ts'
import { FORMATION_KINDS, FORMATIONS, FORMING, type FormationKind } from '../src/sim/content/formations.ts'
import { BODIES, bodyOf, BUILDINGS, type BodyKind } from '../src/sim/content/kinds.ts'
import { worldSize } from '../src/sim/map/shape.ts'
import { matchFrom, type Match } from '../src/sim/match.ts'
import type { Order } from '../src/sim/orders.ts'
import { createRandom } from '../src/sim/random.ts'
import { gathered, rowOf } from '../src/sim/shared/formation.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { effectsOn, inFormation } from '../src/sim/systems/formations.ts'
import { rateOf, speedOf } from '../src/sim/systems/stats.ts'
import { addBody, addBuilding, createWorld, type Body, type Hit, type World } from '../src/sim/world.ts'
import { twins } from './fairness.ts'
import { away, champion, check, MIDDLE, near, openWorld, person, put, same, type Scenarios } from './harness.ts'

const BLUE = 0 as PlayerId
const RED = 1 as PlayerId
const at = (dx: number, dy = 0): Point => ({ x: MIDDLE.x + dx, y: MIDDLE.y + dy })
const ids = (units: readonly Body[]) => units.map((unit) => unit.id)

/** Flat ground, with the Champions out of the way. */
function field(players = [person(0), person(1)]) {
  const world = openWorld(players)
  const { width, height } = worldSize(world.map)
  for (const player of world.players.values()) put(champion(world, player.id), player.team === 0 ? { x: 60, y: 60 } : { x: width - 60, y: height - 60 })
  const match = matchFrom(world)
  const run = (seconds: number): void => { for (let i = 0; i < Math.round(seconds * TICKS_PER_SECOND); i++) match.tick() }
  const form = (units: readonly Body[], formation?: FormationKind, together?: boolean): void => {
    match.send(units[0]!.owner!, { type: 'formation', units: ids(units), ...(formation && { formation }), ...(together !== undefined && { together }) })
  }
  return { world, match, run, form }
}

/** In a loose crowd round a place. */
function crowd(world: World, team: TeamId, middle: Point, count: number, kinds: readonly BodyKind[] = ['grunt'], gap = 34): Body[] {
  const across = Math.ceil(Math.sqrt(count))
  const turn = team === 0 ? 1 : -1
  return Array.from({ length: count }, (_, i) => addBody(world, kinds[(i * 7) % kinds.length]!, team, team as unknown as PlayerId, {
    x: middle.x + turn * ((i % across) - (across - 1) / 2) * gap, y: middle.y + turn * (Math.floor(i / across) - (across - 1) / 2) * gap,
  }))
}

/** What a hit takes from someone, by how it came. */
function taken(world: World, match: Match, victim: Body, by: Body, way?: Hit['way']): number {
  const before = victim.health
  world.hits.push({ victim: victim.id, amount: 10, team: by.team, player: by.owner, by: by.id, byKind: by.kind, ...(way && { way }) })
  match.tick()
  return before - victim.health
}

function screen(world: World, match: Match, chosen: readonly Body[]) {
  const sent: Order[] = []
  const camera = { ...createCamera(), width: 1280, height: 720 }
  useMap(camera, world.map)
  const selection = createSelection()
  selection.set(ids(chosen))
  const controls = createControls({
    known: () => knownFrom(match.view(BLUE), world.map), camera, motion: createMotion(), selection, send: (order) => void sent.push(order), say: () => {},
  })
  return { sent, controls, selection }
}

export const formations: Scenarios = {
  'a burst catches more of them Tight than Wide, and about half as many Loose': () => {
    for (const [way, to] of [['right', at(500)], ['up', at(0, -500)]] as const) {
      const caught = FORMATION_KINDS.map((kind) => {
        const { world, match, run, form } = field()
        const units = crowd(world, 0, MIDDLE, 40)
        form(units, kind)
        match.send(BLUE, { type: 'move', to, units: ids(units) })
        run(16)
        check('all there', units.every((unit) => unit.task.do === 'idle'))
        const middle = { x: units.reduce((sum, { x }) => sum + x, 0) / 40, y: units.reduce((sum, { y }) => sum + y, 0) / 40 }
        // round each of those near the middle, so that where the rows fall doesn't matter
        const some = [...units].sort((a, b) => away(a, middle) - away(b, middle)).slice(0, 6)
        // a Catapult's, a Trebuchet's and a Tower's, to the edge of whoever stands near
        const bursts = [BODIES.catapult, BODIES.trebuchet, BUILDINGS.tower].map(({ attack }) => attack.splash + BODIES.grunt.radius)
        return bursts.reduce((all, reach) => all + some.reduce((sum, one) => sum + units.filter((unit) => away(unit, one) < reach).length, 0) / some.length, 0) / bursts.length
      })
      const [wide, tight, loose] = caught as [number, number, number]
      check(`${way}: tight ${tight} > wide ${wide}`, tight > wide * 1.2)
      check(`${way}: loose ${loose}, about half of ${wide}`, loose < wide * 0.6)
    }
  },

  'Wide shoots faster, Tight takes less and is slower, Loose is faster and takes more up close': () => {
    const [grunt, archer] = [BODIES.grunt, BODIES.archer]
    for (const kind of FORMATION_KINDS) {
      const { world, match, run, form } = field()
      const units = crowd(world, 0, MIDDLE, 9, ['grunt', 'archer'])
      const foe = addBody(world, 'giant', 1, RED, at(700))
      foe.readyAt = Infinity
      form(units, kind)
      run(3)
      const front = units.find((it) => it.kind === 'grunt')!
      const back = units.find((it) => it.kind === 'archer')!
      const does = FORMATIONS[kind].effects as { speed?: number; shootersRate?: number; takesClose?: number; takesAfar?: number }
      near(`${kind}: speed`, speedOf(world, front), grunt.speed * (does.speed ?? 1), 0.01)
      near(`${kind}: an Archer's speed`, speedOf(world, back), archer.speed * (does.speed ?? 1), 0.01)
      same(`${kind}: only shooters shoot faster`, [rateOf(world, back), rateOf(world, front)], [does.shootersRate ?? 1, 1])
      near(`${kind}: up close`, taken(world, match, front, foe, 'close'), 10 * (does.takesClose ?? 1), 0.01)
      near(`${kind}: from afar`, taken(world, match, front, foe, 'afar'), 10 * (does.takesAfar ?? 1), 0.01)
      near(`${kind}: a burst or an ability`, taken(world, match, front, foe), 10, 0.01)
    }
  },

  "a Grunt's blow is up close and an Archer's shot from afar, and a Tower's or a Catapult's burst is neither": () => {
    const lost = (kind: BodyKind | 'tower', gap: number, formation: FormationKind): number => {
      const { world, match, run, form } = field()
      const units = crowd(world, 0, MIDDLE, 9, ['grunt'], 32)
      for (const unit of units) unit.readyAt = Infinity
      match.send(BLUE, { type: 'hold', units: ids(units) })
      form(units, formation)
      run(5)
      const front = units.reduce((best, it) => (it.x > best.x ? it : best))
      const by = kind === 'tower' ? addBuilding(world, kind, 1, RED, { x: front.x + gap, y: front.y }) : addBody(world, kind, 1, RED, { x: front.x + gap, y: front.y })
      if (kind !== 'tower') match.send(RED, { type: 'hold', units: [by.id] })
      while (units.every(({ health, maxHealth }) => health === maxHealth)) run(1 / TICKS_PER_SECOND)
      return Math.max(...units.map(({ health, maxHealth }) => maxHealth - health))
    }
    near('a Grunt', lost('grunt', 50, 'tight') / lost('grunt', 50, 'wide'), 0.8, 0.001)
    near('an Archer', lost('archer', 150, 'tight') / lost('archer', 150, 'wide'), 0.8, 0.001)
    near('a Giant, whose blow bursts too', lost('giant', 45, 'tight') / lost('giant', 45, 'wide'), 0.8, 0.001)
    for (const kind of ['tower', 'catapult'] as const) near(kind, lost(kind, 200, 'tight') / lost(kind, 200, 'wide'), 1, 0.001)
    near('Loose, up close', lost('grunt', 50, 'loose') / lost('grunt', 50, 'wide'), 1.15, 0.001)
    near('and from afar', lost('archer', 150, 'loose') / lost('archer', 150, 'wide'), 1, 0.001)
  },

  'it takes six near each other, of one owner and in one formation, though a long row of them will do': () => {
    const works = (set: (world: World) => Body[]): boolean[] => {
      const { world, run } = field([person(0), person(0), person(1)])
      const units = set(world)
      run(1)
      return units.map((unit) => inFormation(world, unit))
    }
    const row = (world: World, count: number, gap: number, owner = 0) => Array.from({ length: count }, (_, i) => addBody(world, 'grunt', 0, owner as PlayerId, at(0, i * gap)))
    same('five', works((world) => row(world, 5, 30)), Array(5).fill(false))
    same('six', works((world) => row(world, 6, 30)), Array(6).fill(true))
    same('six in a long row', works((world) => row(world, 6, FORMING.near - 5)), Array(6).fill(true))
    same('six far apart', works((world) => row(world, 6, FORMING.near + 5)), Array(6).fill(false))
    same('two owners', works((world) => [...row(world, 3, 30), ...row(world, 3, 30, 1)]), Array(6).fill(false))
    same('two formations', works((world) => row(world, 6, 30).map((unit, i) => Object.assign(unit, { formation: i % 2 ? 'wide' : 'loose' }))), Array(6).fill(false))
    same('a Champion is none of them', works((world) => {
      put(champion(world, 0), at(0, -30))
      return row(world, 5, 30)
    }), Array(5).fill(false))
  },

  'changing takes a moment in which neither one counts, and pressing the same again starts nothing over': () => {
    const { world, run, form } = field()
    const units = crowd(world, 0, MIDDLE, 9)
    const [one] = units
    run(1)
    check('Wide at the start', units.every((unit) => unit.formation === 'wide' && unit.together && inFormation(world, unit)))
    form(units, 'tight')
    run(0.1)
    same('neither', effectsOn(world, one!), {})
    run(FORMING.change - 0.3)
    form(units, 'tight')
    run(0.1)
    same('not yet', effectsOn(world, one!), {})
    run(0.4)
    same('now', effectsOn(world, one!), FORMATIONS.tight.effects)
    form(units, 'tight')
    run(0.1)
    same('and still', effectsOn(world, one!), FORMATIONS.tight.effects)
  },

  'Free ends a formation at once, good and bad, and Together takes the moment': () => {
    const { world, run, form } = field()
    const units = crowd(world, 0, MIDDLE, 9)
    form(units, 'tight')
    run(3)
    check('slowed', units.every((unit) => speedOf(world, unit) < BODIES.grunt.speed))
    form(units, undefined, false)
    run(1 / TICKS_PER_SECOND)
    check('at once', units.every((unit) => speedOf(world, unit) === BODIES.grunt.speed && unit.formation === 'tight'))
    form(units, undefined, true)
    run(FORMING.change - 0.1)
    check('not yet', units.every((unit) => !inFormation(world, unit)))
    run(0.4)
    check('again', units.every((unit) => inFormation(world, unit)))
  },

  'shooters stand well behind whoever fights in front, and still reach what those are fighting': () => {
    for (const formation of ['wide', 'tight', 'loose'] as const) {
      const { world, match, run, form } = field()
      const units = crowd(world, 0, at(-400), 12, ['grunt', 'archer'])
      form(units, formation)
      match.send(BLUE, { type: 'attackMove', to: at(200), units: ids(units) })
      run(14)
      const those = (kind: BodyKind) => units.filter((unit) => unit.kind === kind).map(({ x }) => x)
      const gap = Math.min(...those('grunt')) - Math.max(...those('archer'))
      check(`${formation}: ${Math.round(gap)} behind`, gap > (formation === 'tight' ? 55 : 85))
      check(`${formation}: the first row of them reaches past the front`, gap + bodyOf('grunt').attack!.reach < bodyOf('archer').attack!.reach)
    }
  },

  'pulled apart in a fight they keep it a little longer, and then lose it': () => {
    const { world, run } = field()
    const units = crowd(world, 0, MIDDLE, 6)
    run(1)
    const [first] = units
    put(first!, at(600))
    run(FORMING.lasts - 0.5)
    check('still', units.every((unit) => inFormation(world, unit)))
    run(1)
    check('gone', units.every((unit) => !inFormation(world, unit)))
  },

  'Together a group goes as fast as its slowest, for a move as for an attack. Free, each goes at its own': () => {
    const kinds: readonly BodyKind[] = ['giant', 'outrider', 'grunt', 'archer', 'shieldbearer', 'healer']
    for (const type of ['move', 'attackMove'] as const) {
      const speeds = (together: boolean): Map<BodyKind, number> => {
        const { world, match, run, form } = field()
        const units = kinds.map((kind, i) => addBody(world, kind, 0, BLUE, at(-700 + (i % 2) * 40, i * 40 - 100)))
        form(units, undefined, together)
        match.send(BLUE, { type, to: at(700), units: ids(units) })
        run(together ? 8 : 5) // by then the rows have formed, with the shooters well back
        const from = units.map(({ x }) => x)
        run(3)
        return new Map(units.map((unit, i) => [unit.kind, (unit.x - from[i]!) / 3]))
      }
      for (const [kind, speed] of speeds(true)) near(`${type}, Together: a ${kind}`, speed, BODIES.giant.speed, 8)
      for (const [kind, speed] of speeds(false)) near(`${type}, Free: a ${kind}`, speed, bodyOf(kind).speed, 6)
    }
  },

  'sent after one thing far off they go Together, until it is near': () => {
    const { world, match, run } = field()
    const target = addBuilding(world, 'house', 1, RED, at(720))
    const units = (['grunt', 'outrider', 'outrider', 'giant'] as const).map((kind, i) => addBody(world, kind, 0, BLUE, at(-700, i * 40 - 60)))
    addBody(world, 'grunt', 0, BLUE, at(640, 130)).readyAt = Infinity // so that it's in sight all the way
    run(0.5)
    match.send(BLUE, { type: 'attack', target: target.id, units: ids(units) })
    run(10)
    const xs = units.map(({ x }) => x)
    check(`side by side: ${xs}`, Math.max(...xs) - Math.min(...xs) < 60)
    near("at the Giant's pace", xs[3]!, at(-700).x + BODIES.giant.speed * 10, 30)
    run(20)
    const outrider = units[1]!
    check('near it, the quick ones go ahead', outrider.x > units[3]!.x + 60 || target.health < target.maxHealth)
  },

  'a new formation goes where the old one stands, facing the same way, and nobody changes places for nothing': () => {
    const { world, match, run, form } = field()
    const units = crowd(world, 0, MIDDLE, 24, ['grunt', 'archer', 'grunt'])
    match.send(BLUE, { type: 'move', to: at(400), units: ids(units) })
    run(12)
    const middle = (): Point => ({ x: units.reduce((sum, { x }) => sum + x, 0) / 24, y: units.reduce((sum, { y }) => sum + y, 0) / 24 })
    const first = middle()
    for (const kind of ['tight', 'loose', 'wide', 'loose', 'wide'] as const) {
      const from = middle()
      const before = units.map(({ x, y }) => ({ x, y }))
      form(units, kind)
      run(7)
      check(`${kind}: ${away(from, middle())}`, away(from, middle()) < 30)
      const shooters = units.filter((it) => rowOf(it.kind) === 'shooters')
      const front = units.filter((it) => rowOf(it.kind) === 'front')
      check(`${kind}: shooters behind`, Math.max(...shooters.map(({ x }) => x)) < Math.min(...front.map(({ x }) => x)))
      // no two of a kind would have walked less in each other's place
      for (const some of [shooters, front]) for (const a of some) for (const b of some) {
        const [from1, from2] = [before[units.indexOf(a)]!, before[units.indexOf(b)]!]
        const walked = away(from1, a) ** 2 + away(from2, b) ** 2
        const swapped = away(from1, b) ** 2 + away(from2, a) ** 2
        check(`${kind}: no crossing`, walked <= swapped + 400)
      }
    }
    check(`and changing again and again moves them nowhere: ${away(first, middle())}`, away(first, middle()) < 6)
  },

  'clicking again and again where they go never has them turn round, and neither does walking back': () => {
    const { world, match, run } = field()
    const units = crowd(world, 0, at(-300), 20, ['grunt', 'archer'])
    match.send(BLUE, { type: 'move', to: MIDDLE, units: ids(units) })
    run(9)
    const front = units.filter((it) => it.kind === 'grunt')
    const back = units.filter((it) => it.kind === 'archer')
    const inFront = (): boolean => Math.min(...front.map(({ x }) => x)) > Math.max(...back.map(({ x }) => x))
    check('in rows', inFront())
    const places = (): Point[] => units.map(({ task, post }) => (task.do === 'move' ? task.to : post))
    const spread = (points: Point[]): Point[] => {
      const mean = { x: points.reduce((sum, { x }) => sum + x, 0) / 20, y: points.reduce((sum, { y }) => sum + y, 0) / 20 }
      return points.map(({ x, y }) => ({ x: x - mean.x, y: y - mean.y }))
    }
    const stood = spread(places())
    const random = createRandom(3)
    for (let click = 0; click < 12; click++) {
      match.send(BLUE, { type: 'move', to: at(random.whole(-40, 60), random.whole(-60, 60)), units: ids(units) })
      run(0.3)
      spread(places()).forEach((place, i) => check(`click ${click}: its own place, ${away(place, stood[i]!)}`, away(place, stood[i]!) < 3))
    }
    // and then back the way they came
    match.send(BLUE, { type: 'move', to: at(-600), units: ids(units) })
    run(5)
    check('walking backward, the front row is still between', inFront())
    match.send(BLUE, { type: 'move', to: at(-650, 30), units: ids(units) })
    run(8)
    check('and once there', inFront())
    // an attack does turn them
    match.send(BLUE, { type: 'attackMove', to: at(-1100), units: ids(units) })
    run(9)
    check('to fight, they face it', Math.max(...front.map(({ x }) => x)) < Math.min(...back.map(({ x }) => x)))
  },

  'changing on the march they go on to where they were sent, and on Hold they still hold': () => {
    const { world, match, run, form } = field()
    const units = crowd(world, 0, at(-400), 12, ['grunt', 'archer'])
    const line = { from: at(200, -200), to: at(200, 200) }
    match.send(BLUE, { type: 'move', ...line, units: ids(units) })
    run(2)
    form(units, 'loose')
    run(10)
    for (const unit of units.filter((it) => it.kind === 'grunt')) near('on the line that was drawn', unit.x, at(200).x, 6)
    match.send(BLUE, { type: 'hold', units: ids(units) })
    run(1)
    const middle = units.reduce((sum, { x }) => sum + x, 0)
    form(units, 'tight')
    run(4)
    check('holding', units.every((unit) => unit.task.do === 'hold'))
    check('closer', units.every((a) => units.some((b) => a !== b && away(a, b) < 40)))
    near('where they were', units.reduce((sum, { x }) => sum + x, 0) / 12, middle / 12, 25)
  },

  'whoever is fighting goes on fighting': () => {
    const { world, match, run, form } = field()
    const units = crowd(world, 0, MIDDLE, 8)
    const foe = addBody(world, 'giant', 1, RED, at(130))
    foe.health = foe.maxHealth = 1e5
    foe.readyAt = Infinity
    match.send(RED, { type: 'hold', units: [foe.id] })
    match.send(BLUE, { type: 'attackMove', to: at(400), units: ids(units) })
    run(4)
    const fighting = units.filter((unit) => unit.target === foe.id && !unit.destination)
    check('some fight', fighting.length >= 4)
    const before = fighting.map(({ x, y }) => ({ x, y }))
    form(units, 'tight')
    run(1)
    fighting.forEach((unit, i) => check(`it stays on it: ${away(unit, before[i]!)}`, unit.target === foe.id && away(unit, before[i]!) < 12))
  },

  'two armies picked at once each take the new formation where they are': () => {
    const { world, run, form } = field()
    const [left, right] = [crowd(world, 0, at(-500), 8), crowd(world, 0, at(500), 8)]
    form([...left, ...right], 'tight')
    run(5)
    for (const unit of left) check('left', away(unit, at(-500)) < 90)
    for (const unit of right) check('right', away(unit, at(500)) < 90)
  },

  "the setting is each Unit's own, only ever its owner's to change, and never a Champion's": () => {
    const { world, match, run, form } = field()
    const [some, others] = [crowd(world, 0, at(-300), 8), crowd(world, 0, at(300), 8)]
    const theirs = crowd(world, 1, at(0, 500), 6)
    form(some, 'tight')
    match.send(BLUE, { type: 'formation', formation: 'loose', together: false, units: ids([...theirs, champion(world, 0)]) })
    run(3)
    same('two groups differ', [some[0]!.formation, others[0]!.formation], ['tight', 'wide'])
    check('and both count', [...some, ...others].every((unit) => inFormation(world, unit)))
    check("not the other Team's", theirs.every((unit) => unit.formation === 'wide' && unit.together))
    same('nor a Champion', [champion(world, 0).formation, champion(world, 0).together], ['wide', true])
    check('nobody was sent anywhere by it', theirs.every((unit) => unit.task.do === 'idle'))
  },

  'a new Unit comes in the formation most of the army is in': () => {
    const { world, match, run, form } = field()
    const units = crowd(world, 0, MIDDLE, 5)
    const player = world.players.get(BLUE)!
    player.gold = 1000
    const next = (): Body => {
      const before = new Set(world.entities.keys())
      match.send(BLUE, { type: 'train', kind: 'grunt' })
      run(bodyOf('grunt').time! + 1)
      return [...world.entities.values()].find((it): it is Body => it.shape === 'body' && it.kind === 'grunt' && !before.has(it.id))!
    }
    same('Wide', next().formation, 'wide')
    form(units, 'tight', false)
    const late = next()
    same('as most are', [late.formation, late.together], ['tight', false])
  },

  'the server takes only a formation there is': () => {
    const takes = (order: object): boolean => parseToServer(JSON.stringify({ type: 'order', order: { type: 'formation', ...order } })) !== null
    check('one', takes({ formation: 'tight', units: [1, 2] }))
    check('Free', takes({ together: false, units: [1] }))
    check('both', takes({ formation: 'wide', together: true, units: [] }))
    for (const bad of [{ formation: 'box', units: [1] }, { together: 1, units: [1] }, { formation: 'wide' }, { formation: 'wide', units: 'all' }]) check(JSON.stringify(bad), !takes(bad))
  },

  'the other Team sees a formation only on six or more of it in sight, and never the setting itself': () => {
    const { world, match, run, form } = field([person(0), person(1), person(1)])
    const units = Array.from({ length: 10 }, (_, i) => addBody(world, 'grunt', 1, RED, at(0, i * 40)))
    form(units, 'tight')
    match.send(RED, { type: 'hold', units: ids(units) })
    run(4)
    const eye = champion(world, 0)
    eye.readyAt = Infinity
    for (const unit of units) unit.readyAt = Infinity
    const seenFrom = (place: Point) => {
      put(eye, place)
      match.tick()
      return match.view(BLUE).entities.filter((it) => it.owner === RED && it.kind === 'grunt')
    }
    const { sight } = bodyOf(eye.kind)
    const all = seenFrom(at(-200, 180))
    same('all of them', [all.length, new Set(all.map((it) => it.formed))], [10, new Set(['tight'])])
    let few = 0
    for (let dy = -sight; dy < 0; dy += 20) {
      const some = seenFrom(at(0, dy))
      if (some.length === 0 || some.length >= FORMING.needs) continue
      few++
      check(`only ${some.length} in sight`, some.every((it) => it.formed === null))
    }
    check('tested', few > 1)
    for (const id of [0, 2] as PlayerId[]) check('never the setting', match.view(id).entities.every((it) => it.owner === id || (!('formation' in it) && !('together' in it))))
    same("its owner's teammate sees it", match.view(2 as PlayerId).entities.filter((it) => it.formed === 'tight').length, 10)
  },

  'what the other Team cannot tell changes not one byte: a formation too small, or set and not yet counting': () => {
    const sent = (['wide', 'tight'] as const).map((kind) => {
      const { world, match, form } = field()
      put(champion(world, 0), at(-200))
      champion(world, 0).readyAt = Infinity
      const units = Array.from({ length: 5 }, (_, i) => addBody(world, 'grunt', 1, RED, at(0, i * 90)))
      const more = Array.from({ length: 5 }, (_, i) => addBody(world, 'grunt', 1, RED, at(1100, i * 40)))
      for (const unit of units) unit.readyAt = Infinity
      match.tick()
      // the ones in sight keep the places they have
      for (const unit of [...units, ...more]) unit.together = false
      form([...units, ...more], kind)
      for (let i = 0; i < 90; i++) match.tick()
      return JSON.stringify(match.view(BLUE))
    })
    same('not one byte', sent[1], sent[0])
  },

  'the same battle turned half round comes out the same, whatever formations they change to': () => {
    const { width, height } = worldSize(openWorld().map)
    const turn = ({ x, y }: Point): Point => ({ x: width - x, y: height - y })
    let fell = 0
    for (let seed = 0; seed < 8; seed++) {
      const { world, match, run } = field()
      const random = createRandom(seed + 900)
      const kinds: readonly BodyKind[] = ['grunt', 'archer', 'shieldbearer', 'archer', 'giant', 'healer', 'grunt', 'outrider', 'catapult']
      const armies = [crowd(world, 0, at(-320, 60), 26, kinds, 28), crowd(world, 1, turn(at(-320, 60)), 26, kinds, 28)]
      for (let step = 0; step < 18; step++) {
        const what = random.pick(['form', 'form', 'march', 'march', 'march', 'hold'] as const)
        const formation = random.pick(FORMATION_KINDS)
        const together = random.next() < 0.75
        const to = at(random.whole(-250, 250), random.whole(-250, 250))
        const from = random.next() < 0.3 ? at(random.whole(-250, 250), random.whole(-250, 250)) : null
        const type = random.pick(['attackMove', 'attackMove', 'move'] as const)
        const some = random.next() < 0.5 ? 0 : random.whole(1, 18)
        for (const team of [0, 1] as const) {
          const turned = (point: Point): Point => (team === 0 ? point : turn(point))
          const units = ids(armies[team]!.slice(some)).sort((a, b) => a - b)
          const player = team as unknown as PlayerId
          if (what === 'form') match.send(player, { type: 'formation', formation, together, units })
          else if (what === 'hold') match.send(player, { type: 'hold', units })
          else match.send(player, { type, to: turned(to), units, ...(from && { from: turned(from) }) })
        }
        run(1.7)
        const twin = twins(world)
        for (const entity of world.entities.values()) {
          const odd = twin(entity)
          if (odd) throw new Error(`battle ${seed}, step ${step}: no twin for ${odd}`)
        }
      }
      fell += 52 - armies.flat().filter((unit) => world.entities.has(unit.id)).length
    }
    check(`they fought: ${fell} fell`, fell > 60)
  },

  'Z, X, C and F are for army Units you have picked, and mean what they always did without': () => {
    const { world, match } = field()
    const units = crowd(world, 0, MIDDLE, 8)
    match.tick()
    const { sent, controls, selection } = screen(world, match, units)
    for (const key of ['z', 'x', 'c', 'f']) controls.formationKey(key)
    // they're Wide and Together already
    same('sent', sent.map((order) => order.type === 'formation' && [order.formation, order.together, order.units.length]), [['tight', true, 8], ['loose', true, 8], [undefined, false, 8]])
    check('and shown', controls.formed()?.sign === 'free')
    selection.set([champion(world, 0).id])
    for (const key of Object.keys(FORMATION_KEYS)) check(`${key} with a Champion`, !controls.formationKey(key))
    selection.set(ids(units))
    controls.toggleMenu('factory')
    for (const key of Object.keys(FORMATION_KEYS)) check(`${key} while building`, !controls.formationKey(key))
    controls.toggleMenu('army')
    same('while training, only the letters it has', ['z', 'x', 'f'].map((key) => controls.formationKey(key)), [false, true, true])
    controls.toggleMenu('army')
    controls.startPlace('house')
    check('nor with something in hand', !controls.formationKey('x'))
    controls.cancel()
    selection.set([])
    const before = sent.length
    controls.form('loose')
    same('a button, with none picked, is for the whole army', sent.slice(before).map((order) => order.type === 'formation' && order.units.length), [8])
  },

  'a mixed selection says so, and one press makes it one': () => {
    const { world, match, run, form } = field()
    const units = crowd(world, 0, MIDDLE, 12)
    form(units.slice(0, 6), 'tight')
    form(units.slice(6), undefined, false)
    run(3)
    const state = () => formationState(match.view(BLUE), (id) => units.some((unit) => unit.id === id))
    same('mixed', [state().in.wide, state().in.tight, state().in.loose.share, state().together], [{ share: 'some', count: 6, works: 0 }, { share: 'some', count: 6, works: 6 }, 'none', 'some'])
    const { sent, controls } = screen(world, match, units)
    controls.toggleTogether()
    controls.form('wide')
    same('Together first', sent.map((order) => order.type === 'formation' && [order.formation, order.together]), [[undefined, true], ['wide', true]])
    for (const order of sent) match.send(BLUE, order)
    run(3)
    same('one', [state().in.wide, state().together], [{ share: 'all', count: 12, works: 12 }, 'all'])
  },

  'a right-click shows the places the server then gives them, in every formation, there and back': () => {
    for (const kind of FORMATION_KINDS) for (const seed of [1, 2, 3]) {
      const { world, match, run, form } = field()
      const random = createRandom(seed + 70)
      const units = crowd(world, 0, at(-300), 14, ['grunt', 'archer', 'shieldbearer', 'healer', 'catapult'])
      form(units, kind)
      run(2)
      // a walk, on a little, on, back the way they came, and to a fight
      const orders = [['move', at(200, 60)], ['move', at(240, 40)], ['move', at(500, -300)], ['move', at(-100, 0)], ['attackMove', at(100, 300)]] as const
      orders.forEach(([type, to], step) => {
        const known = knownFrom(match.view(BLUE), world.map)
        const mark = { kind: type, at: to, clicked: to, target: null, goes: ids(units), cant: false, since: 0, held: false, after: false } as unknown as Mark
        const shown = placesFor({ known }, mark)!
        match.send(BLUE, { type, to, units: ids(units) })
        match.tick()
        units.forEach(({ task }, i) => {
          if (task.do !== type) throw new Error('not sent')
          // the browser is told where they are to the nearest pixel or so, so two of a kind may be told apart differently
          const nearest = Math.min(...shown.filter((_, n) => units[n]!.kind === units[i]!.kind).map((place) => away(place.at, task.to)))
          check(`${kind}, ${seed}, step ${step}: ${nearest}`, nearest < 3)
        })
        run(random.whole(1, 8))
      })
    }
    const { world, match, run, form } = field()
    const units = crowd(world, 0, MIDDLE, 9)
    form(units, undefined, false)
    run(1)
    same('Free, a square', placesFor({ known: knownFrom(match.view(BLUE), world.map) }, { kind: 'move', at: at(200), goes: ids(units) } as unknown as Mark), null)
  },

  'a tooltip says what the rules do, in their own numbers': () => {
    same('Wide', effectsOf('wide'), { helps: ['Shooters hit 15% faster'], costs: ['Thin, so it breaks in the middle'] })
    same('Tight', effectsOf('tight'), { helps: ['20% less damage from attacks'], costs: ['25% slower', 'Bursts and abilities hit more of them, as hard as ever'] })
    same('Loose', effectsOf('loose'), { helps: ['Bursts hit about half as many', '10% faster'], costs: ['15% more damage from attacks up close'] })
  },

  'those in reach of each other, one to the next, are one group': () => {
    same('two', gathered([0, 1, 2, 9, 10, 3].map((x) => ({ x, y: 0 })), 1).map((group) => [...group].sort()), [[0, 1, 2, 5], [3, 4]])
    same('none', gathered([], 1), [])
  },

  'computer players set out Together and go Free to get away': () => {
    const seen = { together: 0, apart: 0, free: 0 }
    const setup = [0, 1].map((team) => ({ name: 'AI', team: team as TeamId, ai: true }))
    const world = createWorld(5, setup)
    const inner = matchFrom(world)
    const match = withComputers({
      ...inner,
      send(player, order) {
        if (order.type === 'formation' && order.together === false) seen.free++
        inner.send(player, order)
      },
    }, setup, 'normal', 5)
    const enough = (): boolean => seen.together > 100 && seen.free > 0
    for (let tick = 0; tick < ticks(13 * 60) && world.winner === null && !enough(); tick++) {
      match.tick()
      if (tick % 3 === 0) match.updateSent()
      if (tick % 30) continue
      for (const body of world.entities.values()) if (body.shape === 'body' && bodyOf(body.kind).role === 'army' && body.task.do === 'attackMove') seen[body.together ? 'together' : 'apart']++
    }
    check(JSON.stringify(seen), enough() && seen.apart * 20 < seen.together)
  },

  'a computer player stands Loose while something that bursts is near, and not for one far off': () => {
    const { world, match, run } = field()
    const units = crowd(world, 0, MIDDLE, 8)
    const mind = { formAt: 0 } as Mind
    const look = (seconds: number): void => {
      const known = knownFrom(match.view(BLUE), world.map)
      formOuting({ mind, known, seconds, send: (order) => match.send(BLUE, order) } as Look, known.view.entities.filter((it) => units.some((unit) => unit.id === it.id)))
      run(0.1)
    }
    const all = (formation: FormationKind): boolean => units.every((unit) => unit.formation === formation)
    run(1)
    look(1)
    check('nothing there', all('wide'))
    const engine = addBody(world, 'catapult', 1, RED, at(150))
    match.send(RED, { type: 'hold', units: [engine.id] })
    engine.readyAt = Infinity
    run(0.2)
    look(2)
    check('Loose', all('loose'))
    world.entities.delete(engine.id)
    run(0.2)
    look(5)
    check('not back at once', all('loose'))
    look(2 + AI.formations.keepsFor + 1)
    check('and then Wide', all('wide'))
  },
}

import { withComputers } from '../src/ai/computers.ts'
import { createCamera, lookAt, toScreen, useMap } from '../src/client/camera.ts'
import { createControls } from '../src/client/controls.ts'
import { heardIn } from '../src/client/heard.ts'
import { createMotion } from '../src/client/motion.ts'
import { helpMarks } from '../src/client/request-marks.ts'
import { sends } from '../src/client/requests.ts'
import { createSelection } from '../src/client/selection.ts'
import { clearOf, edgeToward } from '../src/client/signal-marks.ts'
import { createSignalDrag, pickedBy, SIGNAL_LOOK } from '../src/client/signal-ring.ts'
import { parseToServer } from '../src/protocol.ts'
import { distance, ticks, type PlayerId, type Point } from '../src/sim/basics.ts'
import { SIGNALS, type SignalKind } from '../src/sim/content/signals.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { areaCentre } from '../src/sim/map/shape.ts'
import { matchFrom } from '../src/sim/match.ts'
import type { Order } from '../src/sim/orders.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { centreOf } from '../src/sim/shared/tiles.ts'
import { addBody, addBuilding, createWorld, type PlayerSetup } from '../src/sim/world.ts'
import { champion, check, noFinds, peaceful, person, put, same, startServer, type Scenarios } from './harness.ts'
import { yard } from './yard.ts'

const RULES = TUNING.requests
const [PETER, ANNA, BOB, RED] = [0, 1, 2, 3] as const
const HERE = { x: 900, y: 900 }

/** Three people on Blue and one on Red. */
function team(setup: PlayerSetup[] = [person(0, 'Peter'), person(0, 'Anna'), person(0, 'Bob'), person(1, 'Red')]) {
  const it = yard(setup)
  const view = (by: number) => it.match.view(by as PlayerId)
  return {
    ...it, view,
    known: (by: number) => knownFrom(view(by), it.world.map),
    signal: (kind: SignalKind, to: Point = HERE, by: number = PETER) => it.ask({ type: 'signal', kind, to }, by),
    attacks: () => it.world.teams[0].requests.filter(({ need }) => need === 'attack'),
    /** What they were told by what `act` does. */
    told(by: number, act: () => void): string[] {
      it.player(by).told = []
      act()
      return it.player(by).told.map(({ text }) => text)
    },
  }
}

/** Peter with a computer Hero or Army, and a computer Engineer, in a real match with no monsters but the Camps' unless `camps` is off. */
function withAi(peter: 'army' | 'hero', camps = false) {
  const ai = (team: 0 | 1, role: 'army' | 'hero' | 'engineer'): PlayerSetup => ({ name: `Computer ${role}`, team, ai: true, role })
  const setup: PlayerSetup[] = [{ ...person(0, 'Peter'), role: peter }, ai(0, peter === 'army' ? 'hero' : 'army'), ai(0, 'engineer'), ai(1, 'hero'), ai(1, 'army'), ai(1, 'engineer')]
  const world = createWorld(2, setup)
  if (!camps) peaceful(world)
  noFinds(world)
  const match = withComputers(matchFrom(world), setup, 'normal', 2)
  const mate = world.players.get(ANNA as PlayerId)!
  const run = (seconds: number, until: () => boolean = () => false): boolean => {
    for (let i = 0; i < ticks(seconds); i++) {
      match.tick()
      if (until()) return true
    }
    return false
  }
  run(2)
  const core = world.entities.get(world.teams[0].core)!
  const middle = { x: (world.map.width * world.map.tile) / 2, y: (world.map.height * world.map.tile) / 2 }
  return {
    world, run, mate, core,
    send: (order: Order) => match.send(PETER as PlayerId, order),
    signal: (to: Point) => match.send(PETER as PlayerId, { type: 'signal', kind: 'attack', to }),
    requests: () => world.teams[0].requests,
    onIt: () => world.teams[0].requests[0]?.onIt ?? [],
    said: () => world.players.get(PETER as PlayerId)!.told.map(({ text }) => text),
    grunts: (count: number, at: Point = core) => Array.from({ length: count }, (_, i) => addBody(world, 'grunt', 0, mate.id, { x: at.x + 90 + (i % 5) * 22, y: at.y - 60 + Math.floor(i / 5) * 22 })),
    out(away: number): Point {
      const whole = distance(core, middle)
      return { x: core.x + ((middle.x - core.x) * away) / whole, y: core.y + ((middle.y - core.y) * away) / whole }
    },
  }
}

/** One of Red's, with that tile in it. */
function yardHouse({ world }: ReturnType<typeof withAi>, first: { x: number; y: number }) {
  return addBuilding(world, 'house', 1, 4 as PlayerId, centreOf(world.map, 'house', first), { dir: 0 }).id
}

export const signals: Scenarios = {
  'a signal is marked at its place for every teammate, for a few seconds': () => {
    for (const kind of SIGNALS) {
      const it = team()
      same('sent', it.signal(kind), [])
      for (const by of [PETER, ANNA, BOB]) same(`${kind} for ${by}`, it.view(by).signals.map((mark) => [mark.kind, mark.by, mark.at]), [[kind, PETER, HERE]])
      same('not for Red', it.view(RED).signals, [])
      it.run(TUNING.signals.lasts - 0.5)
      same('still', it.view(ANNA).signals.length, 1)
      it.run(1)
      same('gone', it.view(ANNA).signals, [])
    }
  },

  'your last signal of a kind takes the place of the one before': () => {
    const it = team()
    it.signal('careful')
    it.signal('coming')
    it.signal('careful', { x: 1200, y: 900 })
    it.signal('careful', HERE, ANNA)
    same('one of each kind from each', it.view(BOB).signals.map(({ kind, by, at }) => [kind, by, at.x]), [['coming', PETER, 900], ['careful', PETER, 1200], ['careful', ANNA, 900]])
  },

  'signals and requests count together toward how often you may ask': () => {
    const it = team()
    for (let i = 0; i < RULES.inARow - 1; i++) same(`${i}`, it.signal('careful'), [])
    same('a request too', it.ask({ type: 'askDefense', to: HERE }), [])
    same('too many', it.signal('coming'), ['Too many requests at once. Wait a moment'])
    same('and not sent', it.view(ANNA).signals.map(({ kind }) => kind), ['careful'])
    same('each by themselves', it.signal('coming', HERE, ANNA), [])
    it.run(RULES.every)
    same('later', it.signal('coming'), [])
  },

  'with no teammates there is nobody to signal, and it says so': () => {
    const it = team([person(0), person(1)])
    same('said', it.signal('attack'), ['You have no teammates to signal'])
    same('nothing', [it.view(0).signals, it.view(0).requests], [[], []])
  },

  'Attack here is asked of teammates as well, and the other two are only marks': () => {
    const it = team()
    it.signal('coming')
    it.signal('careful')
    same('marks', it.view(ANNA).requests, [])
    it.signal('attack')
    same('asked', it.view(ANNA).requests.map(({ need, at, asks }) => [need, at, asks.map(({ by }) => by)]), [['attack', HERE, [PETER]]])
    same('not of Red', it.view(RED).requests, [])
    const id = it.attacks()[0]!.id
    same('Peter hears of it', it.told(PETER, () => it.ask({ type: 'answer', request: id, can: false }, ANNA)), ["Anna can't: attack"])
    it.ask({ type: 'answer', request: id, can: true }, BOB)
    same('who', [it.view(PETER).requests[0]?.onIt, it.view(PETER).requests[0]?.cant], [[BOB], [ANNA]])
  },

  'with only an Engineer to ask, Attack here is only a mark': () => {
    const it = team([{ ...person(0, 'Peter'), role: 'hero' }, { ...person(0, 'Anna'), role: 'engineer' }, { ...person(1, 'Red'), role: 'hero' }])
    same('sent', it.signal('attack'), [])
    same('marked for the Engineer', it.view(ANNA).signals.length, 1)
    same('nobody is asked', it.view(ANNA).requests, [])
  },

  'signalling an attack somewhere else moves it, and whoever was on it is told': () => {
    const it = team()
    it.signal('attack')
    it.ask({ type: 'answer', request: it.attacks()[0]!.id, can: true }, ANNA)
    it.signal('attack', { x: HERE.x + 60, y: HERE.y })
    same('near is the same one', it.attacks().map(({ onIt, at }) => [onIt, at!.x]), [[[ANNA], HERE.x + 60]])
    const told = it.told(ANNA, () => it.signal('attack', { x: 2000, y: 900 }))
    same('another', it.attacks().map(({ onIt, at }) => [onIt, at!.x]), [[[], 2000]])
    same('told', told, ['Peter wants to attack somewhere else'])
  },

  'two who signal the same place ask for one attack, and signalling again asks those who could not': () => {
    const it = team()
    it.signal('attack')
    it.signal('attack', { x: HERE.x + 40, y: HERE.y }, BOB)
    same('one', it.attacks().map(({ asks }) => asks.map(({ by }) => by)), [[PETER, BOB]])
    const { id } = it.attacks()[0]!
    it.ask({ type: 'answer', request: id, can: false }, ANNA)
    it.signal('attack')
    same('asked again', it.attacks().map((one) => [one.id, one.cant]), [[id, []]])
  },

  'three requests do not keep you from signalling an attack': () => {
    const it = team()
    for (const good of ['iron', 'steel', 'planks'] as const) {
      it.player(PETER).askedUntil = 0
      same(good, it.ask({ type: 'ask', need: good, count: 5, for: null }), [])
    }
    it.player(PETER).askedUntil = 0
    same('sent', it.signal('attack'), [])
    same('asked', it.attacks().length, 1)
    it.player(PETER).askedUntil = 0
    same('a fourth request is not', it.ask({ type: 'askDefense', to: HERE }).length, 1)
  },

  'an attack is over once whoever is on it is there, with nothing in sight to fight or break': () => {
    for (const what of ['nothing', 'monster', 'house', 'belt'] as const) {
      const it = team()
      const at = centreOf(it.world.map, 'belt', it.spot(8, 0))
      // nobody hits anything
      const thing = what === 'house' || what === 'belt' ? it.stand(what, it.spot(11, 0), 0, RED) : what === 'monster' ? addBody(it.world, 'beast', null, null, { x: at.x + 200, y: at.y }) : null
      it.signal('attack', at)
      put(champion(it.world, ANNA), at)
      champion(it.world, ANNA).readyAt = Infinity
      for (const by of [PETER, BOB]) {
        put(champion(it.world, by), { x: 200, y: 200 })
        champion(it.world, by).readyAt = Infinity
      }
      it.run(RULES.attacked.seconds + 2)
      same('nobody is on it', it.attacks().length, 1)
      it.ask({ type: 'answer', request: it.attacks()[0]!.id, can: true }, ANNA)
      it.run(RULES.attacked.seconds + 2)
      const stays = what === 'monster' || what === 'house'
      same(`with ${what} there`, it.attacks().length, stays ? 1 : 0)
      if (!stays) continue
      it.world.entities.delete(thing!.id)
      it.run(RULES.attacked.seconds + 2)
      same('then over', it.attacks(), [])
    }
  },

  'a browser cannot send a signal the game has no words for': () => {
    const sent = (order: unknown) => parseToServer(JSON.stringify({ type: 'order', order }))
    for (const kind of SIGNALS) check(kind, sent({ type: 'signal', kind, to: HERE }) !== null)
    for (const order of [{ type: 'signal', kind: 'gg', to: HERE }, { type: 'signal', to: HERE }, { type: 'signal', kind: 'attack' }, { type: 'signal', kind: 'attack', to: { x: -4, y: 2 } }, { type: 'signal', kind: ['attack'], to: HERE }])
      same(JSON.stringify(order), sent(order), null)
  },

  'signals come and go with the next update, as changes': () => {
    const game = startServer()
    const peter = game.connect('Peter', 0)
    const anna = game.connect('Anna', 0)
    game.connect('Red', 1)
    peter.say({ type: 'start' })
    game.update()
    peter.say({ type: 'order', order: { type: 'signal', kind: 'careful', to: { x: 400, y: 400 } } })
    game.update()
    same('Anna sees it', anna.view.signals.map(({ kind }) => kind), ['careful'])
    game.run(ticks(TUNING.signals.lasts) + 3)
    same('and it goes', anna.view.signals, [])
    same('one whole View', anna.messages.filter((m) => m.type === 'view').length, 1)
  },

  'Alt and a drag picks by the way it goes: up, right or left, and down or the middle is nothing': () => {
    const from = { x: 500, y: 300 }
    for (const far of [40, 400]) {
      same('up', pickedBy(from, { x: 500 + far * 0.3, y: 300 - far }), 'attack')
      same('right', pickedBy(from, { x: 500 + far, y: 300 + far * 0.3 }), 'coming')
      same('left', pickedBy(from, { x: 500 - far, y: 300 - far * 0.3 }), 'careful')
      same('down', pickedBy(from, { x: 500, y: 300 + far }), null)
    }
    same('the middle', pickedBy(from, { x: 508, y: 292 }), null)
    same('told apart by shape', new Set(SIGNALS.map((kind) => SIGNAL_LOOK[kind].sign)).size, SIGNALS.length)
  },

  'without the drag it stays an Alt-click, and Esc or going back to the middle sends nothing': () => {
    const done: string[] = []
    let ring: string | null = null
    const drag = createSignalDrag({ signal: (kind, to) => void done.push(`${kind} ${to.x}`), show: (at, picked) => { ring = at && `${at.x} ${picked}` } })
    const press = (): void => drag.press({ x: 500, y: 300 }, { x: 77, y: 88 }, () => void done.push('click'))
    press()
    drag.move({ x: 504, y: 303 })
    same('no ring', ring, null)
    drag.release({ x: 504, y: 303 })
    same('a click', done.splice(0), ['click'])
    press()
    drag.move({ x: 515, y: 300 })
    same('the ring, at the press', ring, '500 null')
    drag.move({ x: 545, y: 300 })
    same('on a picture', ring, '500 coming')
    drag.release({ x: 545, y: 300 })
    same('sent, for the place that was pressed', done.splice(0), ['coming 77'])
    same('put away', [ring, drag.active()], [null, false])
    press()
    drag.move({ x: 500, y: 250 })
    drag.release({ x: 502, y: 298 })
    same('the middle', done.splice(0), [])
    press()
    drag.move({ x: 500, y: 250 })
    check('Esc is for the ring', drag.cancel())
    drag.release({ x: 500, y: 250 })
    same('nothing', [done.splice(0), ring], [[], null])
    check('and then for the menu again', !drag.cancel())
    press()
    drag.release({ x: 500, y: 240 })
    same('a quick one', done, ['attack 77'])
  },

  'Alt-click asks about what was under it when it was pressed': () => {
    const it = team()
    const camera = { ...createCamera(), width: 1280, height: 720 }
    useMap(camera, it.world.map)
    const house = it.stand('house', it.spot(4, 2))
    lookAt(camera, house)
    const sent: Order[] = []
    const controls = createControls({ known: () => it.known(PETER), camera, motion: createMotion(), selection: createSelection(), send: (order) => void sent.push(order), say: () => {} })
    const click = controls.helpAt(toScreen(camera, house))
    // following the Champion
    lookAt(camera, { x: house.x + 600, y: house.y })
    click()
    same('the House', sent.map((order) => order.type === 'askDefense' && order.at), [house.id])
  },

  'signals of teammates are heard, and never your own': () => {
    const it = team()
    const before = it.view(ANNA)
    const mine = it.view(PETER)
    it.signal('attack')
    const heard = (view: typeof before, was: typeof before) => heardIn(was, { ...view, events: [], told: [] }, () => true)
    same('one sound for both the mark and the request', heard(it.view(ANNA), before), ['asked'])
    same('not Peter', heard(it.view(PETER), mine), [])
    same('once', heard(it.view(ANNA), it.view(ANNA)), [])
  },

  'an attack is marked as a signal first, and then for as long as it is asked for': () => {
    const it = team()
    it.signal('attack')
    same('only the signal', helpMarks(it.known(ANNA)).length, 0)
    it.run(TUNING.signals.lasts + 1)
    same('then the request', helpMarks(it.known(ANNA)).map(({ sign }) => sign), [SIGNAL_LOOK.attack.sign])
    it.ask({ type: 'answer', request: it.attacks()[0]!.id, can: false }, ANNA)
    same("not for who can't", helpMarks(it.known(ANNA)).length, 0)
  },

  'a place out of view is pointed to from the edge of what the panels leave clear': () => {
    const clear = clearOf(1280, 720, 80)
    same('in view', edgeToward({ x: 640, y: 300 }, clear), null)
    const right = edgeToward({ x: 5000, y: (clear.top + clear.bottom) / 2 }, clear)!
    same('right', [right.x, right.angle], [clear.right, 0])
    for (const at of [{ x: -900, y: -4000 }, { x: 3000, y: 2500 }, { x: 640, y: 715 }]) {
      const { x, y } = edgeToward(at, clear)!
      check(`${at.x} ${at.y}`, x > clear.left - 0.01 && x < clear.right + 0.01 && y > clear.top - 0.01 && y < clear.bottom + 0.01)
    }
  },

  "a click on an attack's picture sends an Army player's whole army, and nobody of a Hero's": () => {
    const role = (name: string, role: 'hero' | 'army' | 'engineer', team: 0 | 1 = 0) => ({ ...person(team, name), role })
    const it = team([role('Peter', 'engineer'), role('Anna', 'army'), role('Bob', 'hero'), role('Red', 'hero', 1)])
    addBody(it.world, 'grunt', 0, ANNA as PlayerId, { x: 700, y: 700 })
    addBody(it.world, 'catapult', 0, ANNA as PlayerId, { x: 740, y: 700 })
    it.signal('attack')
    const own = [...it.world.entities.values()].filter((body) => body.owner === ANNA).map(({ id }) => id)
    check('there is an army', own.length >= 2)
    const all = (by: number) => sends(it.known(by), it.view(by).requests[0]!)
    same('all of it', [...all(ANNA)].sort((a, b) => a - b), own.sort((a, b) => a - b))
    same('a Hero looks', all(BOB), [])
    same('so does whoever asked', all(PETER), [])
  },

  'an AI Army comes to an attack that is signalled, with all it has, and an AI Hero too': () => {
    for (const peter of ['hero', 'army'] as const) {
      const it = withAi(peter)
      const army = peter === 'hero' ? it.grunts(8) : []
      const at = it.out(900)
      it.signal(at)
      check('on it at once', it.run(2, () => it.onIt().includes(it.mate.id)))
      same('and no Engineer', it.requests()[0]!.cant.length + it.requests()[0]!.onIt.length, 1)
      const there = (): boolean => (army.length ? army.every((unit) => distance(unit, at) < 350) : distance(champion(it.world, ANNA), at) < 350)
      check(`${peter}: they come`, it.run(60, there))
      check('it ends', it.run(20, () => it.requests().length === 0))
      check('nobody said no', !it.said().some((text) => text.includes("can't")))
    }
  },

  'an AI Army breaks what stands where an attack is signalled': () => {
    const it = withAi('hero')
    const army = it.grunts(12)
    const at = it.out(1100)
    const { tile } = it.world.map
    const place = yardHouse(it, { x: Math.floor(at.x / tile), y: Math.floor(at.y / tile) })
    for (const unit of army.slice(0, 1)) put(unit, { x: at.x - 260, y: at.y })
    it.run(1)
    it.signal(at)
    check('it falls', it.run(120, () => !it.world.entities.has(place)))
    check('and it is over', it.run(20, () => it.requests().length === 0))
  },

  'an AI Army with too little for what is known to be there says it cannot': () => {
    const it = withAi('hero')
    it.grunts(6)
    const at = it.out(900)
    // Red's, seen by a Unit of Peter's Team that stands there
    for (let i = 0; i < 30; i++) addBody(it.world, 'grunt', 1, 4 as PlayerId, { x: at.x + (i % 6) * 22, y: at.y + Math.floor(i / 6) * 22 }).readyAt = Infinity
    const scout = addBody(it.world, 'builder', 0, 2 as PlayerId, { x: at.x - 60, y: at.y })
    scout.readyAt = Infinity
    champion(it.world, PETER).health = 1
    it.run(0.1)
    it.signal(at)
    check('it says so', it.run(3, () => it.said().some((text) => text.includes("can't: attack"))))
    same('and it is over', it.requests().length, 0)
  },

  'an AI Army measures itself against a Camp before it comes': () => {
    for (const [count, comes] of [[4, false], [30, true]] as const) {
      const it = withAi('hero', true)
      champion(it.world, PETER).health = 1
      for (const body of [...it.world.entities.values()]) if (body.shape === 'body' && body.owner === it.mate.id) it.world.entities.delete(body.id)
      it.grunts(count)
      const camps = it.world.map.camps.filter(({ kind }) => kind !== 'brute').map((camp) => areaCentre(it.world.map, { ...camp, w: 1, h: 1 }))
      const at = camps.sort((a, b) => distance(a, it.core) - distance(b, it.core))[0]!
      // it can only know of one its Team has found
      const scout = addBody(it.world, 'builder', 0, 2 as PlayerId, { x: at.x, y: at.y + 40 })
      it.run(0.2)
      it.world.entities.delete(scout.id)
      it.signal(at)
      it.run(3)
      same(`${count}`, [it.onIt().includes(it.mate.id), it.said().some((text) => text.includes("can't"))], [comes, !comes])
    }
  },

  'an AI Army defending its base does not leave for an attack': () => {
    const it = withAi('hero')
    it.grunts(8)
    for (let i = 0; i < 8; i++) addBody(it.world, 'grunt', 1, 4 as PlayerId, { x: it.core.x + 130 + i * 20, y: it.core.y + 100 }).readyAt = Infinity
    it.run(0.3)
    it.signal(it.out(1600))
    check('it says so', it.run(2, () => it.said().some((text) => text.includes("can't: attack"))))
  },

  'an AI Army leaves an attack to defend a teammate': () => {
    const it = withAi('hero')
    it.grunts(10)
    it.signal(it.out(1500))
    check('on it', it.run(2, () => it.onIt().includes(it.mate.id)))
    const defend: Order = { type: 'askDefense', to: { x: it.core.x, y: it.core.y + 420 } }
    it.send(defend)
    check('defending', it.run(3, () => it.requests().some(({ need, onIt }) => need === null && onIt.includes(it.mate.id))))
    check('and not both', it.run(2, () => !it.requests().some(({ need, onIt }) => need === 'attack' && onIt.includes(it.mate.id))))
  },
}

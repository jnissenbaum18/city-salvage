import { withComputers } from '../src/ai/computers.ts'
import { createCamera, lookAt, toScreen, useMap } from '../src/client/camera.ts'
import { createControls } from '../src/client/controls.ts'
import { createMotion } from '../src/client/motion.ts'
import { helpMarks } from '../src/client/request-marks.ts'
import { askText, haveText, makesText, shownRequests } from '../src/client/requests.ts'
import { createSelection } from '../src/client/selection.ts'
import { parseToServer } from '../src/protocol.ts'
import { distance, ticks, type PlayerId, type Point } from '../src/sim/basics.ts'
import { GOODS } from '../src/sim/content/items.ts'
import { buildingOf, makerOf, recipeFor } from '../src/sim/content/kinds.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { matchFrom } from '../src/sim/match.ts'
import type { Order } from '../src/sim/orders.ts'
import { beltsThrough } from '../src/sim/shared/belts.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { priced } from '../src/sim/shared/prices.ts'
import { inAll, shortOf, stillToBuild, type Purpose } from '../src/sim/shared/requests.ts'
import { centreOf, indexOf, type Dir } from '../src/sim/shared/tiles.ts'
import { tickVision } from '../src/sim/systems/vision.ts'
import { addBody, createWorld, type PlayerSetup } from '../src/sim/world.ts'
import { champion, check, noFinds, person, put, same, startServer, type Scenarios } from './harness.ts'
import { yard } from './yard.ts'

const RULES = TUNING.requests
const [PETER, ANNA, BOB, RED] = [0, 1, 2, 3] as const
const PLATE: Purpose = { type: 'gear', gear: 'guardPlate' }
const GIANT: Purpose = { type: 'train', kind: 'giant' }
const FORGE: Purpose = { type: 'build', kind: 'forge' }

/** Three people on Blue and one on Red, with nothing in Team storage. */
function team(setup = [person(0, 'Peter'), person(0, 'Anna'), person(0, 'Bob'), person(1, 'Red')]) {
  const it = yard(setup)
  const blue = it.world.teams[0]
  for (const good of GOODS) blue.goods[good] = 0
  const seen = (by: number) => it.match.view(by as PlayerId).requests
  return {
    ...it, blue, seen,
    known: (by: number) => knownFrom(it.match.view(by as PlayerId), it.world.map),
    only: (by: number = PETER) => {
      const all = seen(by)
      same('one request', all.length, 1)
      return all[0]!
    },
    /** What they were told, good and bad, by `act`. */
    told(by: number, act: () => void): string[] {
      it.player(by).told = []
      act()
      return it.player(by).told.map(({ text }) => text)
    },
    iron: (count: number, purpose: Purpose | null = PLATE, from: number = PETER) => it.ask({ type: 'ask', need: 'iron', count, for: purpose }, from),
  }
}

/** A line of Belts going east from here. */
function belts(it: ReturnType<typeof team>, dx: number, dy: number, count: number, dir: Dir = 0) {
  return Array.from({ length: count }, (_, i) => it.stand('belt', it.spot(dx + (dir === 0 ? i : 0), dy + (dir === 1 ? i : 0)), dir))
}

/** Peter with computer teammates, in a real match. With Roles: Hero, Army and Engineer, and Peter has the one named. */
function withAi(peter: 'army' | 'hero' | null, seed = 2) {
  const ai = (team: 0 | 1, role?: 'army' | 'hero' | 'engineer'): PlayerSetup => ({ name: 'Computer', team, ai: true, ...(role && { role }) })
  const setup: PlayerSetup[] = peter === null
    ? [person(0, 'Peter'), ai(0), ai(1)]
    : [{ ...person(0, 'Peter'), role: peter }, ai(0, peter === 'army' ? 'hero' : 'army'), ai(0, 'engineer'), ai(1, 'hero'), ai(1, 'army'), ai(1, 'engineer')]
  const world = createWorld(seed, setup)
  noFinds(world)
  const match = withComputers(matchFrom(world), setup, 'normal', seed)
  const run = (seconds: number, until: () => boolean = () => false): boolean => {
    for (let i = 0; i < ticks(seconds); i++) {
      match.tick()
      if (until()) return true
    }
    return false
  }
  run(2)
  return {
    world, match, run, ai: world.players.get(1 as PlayerId)!, peter: world.players.get(PETER as PlayerId)!,
    ask: (order: Order) => match.send(PETER as PlayerId, order),
    requests: () => world.teams[0].requests,
    /** So far out from the Core toward the middle. */
    out(away: number): Point {
      const core = world.entities.get(world.teams[0].core)!
      const middle = { x: (world.map.width * world.map.tile) / 2, y: (world.map.height * world.map.tile) / 2 }
      const whole = distance(core, middle)
      return { x: core.x + ((middle.x - core.x) * away) / whole, y: core.y + ((middle.y - core.y) * away) / whole }
    },
  }
}

export const requests: Scenarios = {
  'a computer teammate gives gold, all that is missing if that is no more than half of what it has': () => {
    for (const peter of ['army', 'hero', null] as const) {
      const it = withAi(peter)
      it.ai.gold = 400
      it.peter.gold = 0
      it.ask({ type: 'ask', need: 'gold', count: 100, for: null })
      check(`${peter}: there is enough`, it.run(3, () => it.peter.gold >= 100))
      it.run(0.1)
      same('and it is met', it.requests().length, 0)
    }
  },

  'one with too little gold gives a part once, and says it cannot do the rest': () => {
    const it = withAi('army')
    for (const { id } of it.world.players.values()) if (id !== PETER) it.world.players.get(id)!.gold = 100
    it.peter.gold = 0
    it.peter.told = []
    it.ask({ type: 'ask', need: 'gold', count: 500, for: null })
    it.run(3)
    const gave = it.peter.told.filter(({ text }) => text.includes('gave you'))
    check(`${gave.length} gifts from two teammates`, gave.length === 1 || gave.length === 2)
    check('and never more than half', it.peter.gold <= 110)
    check('it says so', it.peter.told.some(({ text }) => text.includes("can't")))
    same('and nobody is left to ask', it.requests().length, 0)
  },

  'an AI Hero and an AI Army go where defense is asked for, stay until it is safe, and get back to work': () => {
    for (const peter of ['army', 'hero'] as const) {
      const it = withAi(peter)
      const at = it.out(700)
      const near = (): boolean => [...it.world.entities.values()].some((body) => body.shape === 'body' && body.owner === it.ai.id && distance(body, at) < RULES.defended.within)
      check('nobody there yet', !near())
      it.ask({ type: 'askDefense', to: at })
      check('on it at once', it.run(2, () => it.requests()[0]?.onIt.includes(it.ai.id) === true))
      check('somebody comes', it.run(40, near))
      check('and it ends once it has been quiet', it.run(30, () => it.requests().length === 0))
      const heard = it.peter.told.map(({ text }) => text)
      check('nobody said no', !heard.some((text) => text.includes("can't")))
    }
  },

  'a computer teammate with nobody to send says it cannot': () => {
    const it = withAi('hero')
    for (const body of [...it.world.entities.values()]) if (body.shape === 'body' && body.owner === it.ai.id) it.world.entities.delete(body.id)
    it.peter.told = []
    it.ask({ type: 'askDefense', to: it.out(700) })
    check('gone', it.run(3, () => it.requests().length === 0))
    check('and Peter is told', it.peter.told.some(({ text }) => text.includes("can't: defense")))
  },

  'computer teammates make no goods for anyone, and asking says so': () => {
    const it = withAi('army')
    for (const good of GOODS) it.world.teams[0].goods[good] = 0
    it.peter.told = []
    it.ask({ type: 'ask', need: 'iron', count: 15, for: null })
    it.run(0.1)
    same('no request', it.requests().length, 0)
    check('said', it.peter.told.some(({ text }) => text.startsWith('Nobody to ask')))
  },

  'asking for goods tells every teammate who needs what, how many and what for': () => {
    const it = team()
    it.blue.goods.iron = 4
    same('nothing wrong', it.iron(15), [])
    for (const by of [PETER, ANNA, BOB]) {
      const { need, missing, asks } = it.only(by)
      same('seen', { need, missing, asks }, { need: 'iron', missing: 11, asks: [{ by: PETER, count: 15, for: PLATE }] })
    }
  },

  'only the other people on your Team can be asked: with none, it says so': () => {
    const alone = team([person(0, 'Peter'), { ...person(0, 'Computer'), ai: true }, person(1)])
    check('said', alone.iron(15)[0]?.startsWith('Nobody to ask') === true)
    same('no request', alone.seen(PETER), [])
    const it = team()
    for (const id of [ANNA, BOB]) it.player(id).connected = false
    same('nor anyone who has left', it.iron(15).length, 1)
  },

  'what you have already is not asked for': () => {
    const it = team()
    it.blue.goods.iron = 15
    same('iron', it.iron(15), ['You have the iron for that'])
    it.player().gold = 500
    same('gold', it.ask({ type: 'ask', need: 'gold', count: 250, for: PLATE }), ['You have the gold for that'])
    same('none', it.seen(PETER), [])
  },

  'requests for the same good are one, and what is in Team storage counts once': () => {
    const it = team()
    it.blue.goods.iron = 10
    it.iron(15)
    it.iron(20, GIANT, ANNA)
    const { missing, asks } = it.only(BOB)
    same('missing', missing, 25)
    same('both named', asks.map(({ by }) => by), [PETER, ANNA])
    it.iron(20, null, BOB)
    same('20 more on top', it.only().missing, 45)
    it.ask({ type: 'ask', need: 'planks', count: 5, for: null }, BOB)
    same('another good is another request', it.seen(PETER).length, 2)
  },

  'asking again for the same thing changes your part, and two who want the same building want one': () => {
    const it = team()
    it.iron(15)
    it.iron(15)
    same('not twice', it.only().missing, 15)
    it.iron(12, FORGE)
    it.iron(12, FORGE, ANNA)
    same('one Forge', it.only().missing, 27)
    const both = [{ by: PETER as PlayerId, count: 12, for: FORGE }, { by: ANNA as PlayerId, count: 12, for: FORGE }]
    same('counted', inAll(both, ({ count }) => count), 12)
  },

  'asking for some more of a good is that many more than there are': () => {
    const it = team()
    it.blue.goods.iron = 30
    it.iron(20, null)
    same('missing', it.only().missing, 20)
    it.blue.goods.iron = 45
    it.run(1)
    same('some came', it.only().missing, 5)
  },

  'a request is met once Team storage has the goods, and whoever asked is told': () => {
    const it = team()
    it.iron(15)
    it.blue.goods.iron = 14
    it.run(1)
    same('not yet', it.only().missing, 1)
    it.blue.goods.iron = 15
    same('told', it.told(PETER, () => it.run(1)), ['Team storage has your iron'])
    same('gone', it.seen(ANNA), [])
  },

  'more than Team storage has room for is met when it is full': () => {
    const it = team()
    it.iron(9999)
    const { room } = it.match.view(PETER as PlayerId).base
    same('missing', it.only().missing, room)
    it.blue.goods.iron = room
    it.run(1)
    same('gone', it.seen(PETER), [])
  },

  'buying what it was for ends that part, for a Unit, an upgrade, Gear and a building': () => {
    const buys: [Purpose, Order, (it: ReturnType<typeof team>) => void][] = [
      [{ type: 'train', kind: 'grunt' }, { type: 'train', kind: 'grunt' }, () => {}],
      [{ type: 'upgrade', kind: 'grunt', which: 0 }, { type: 'upgrade', kind: 'grunt' }, (it) => void it.stand('forge', it.spot(1, 5))],
      [{ type: 'gear', gear: 'sharpEdge' }, { type: 'buyGear', gear: 'sharpEdge' }, () => {}],
      [{ type: 'build', kind: 'house' }, { type: 'build', kind: 'house', first: { x: 0, y: 0 }, dir: 0 }, () => {}],
    ]
    for (const [purpose, order, before] of buys) {
      const it = team()
      before(it)
      it.iron(500, purpose)
      it.player().gold = 5000
      for (const good of GOODS) it.blue.goods[good] = 100
      same('asked', it.seen(PETER).length, 1)
      const now: Order = order.type === 'build' ? { ...order, first: it.spot(2, 1) } : order
      same(`bought: ${purpose.type}`, it.ask(now), [])
      same(`${purpose.type}: gone`, it.seen(PETER), [])
    }
  },

  'gold is asked for, and a gift that is enough ends it': () => {
    const it = team()
    it.player(PETER).gold = 100
    it.player(PETER).income = 0
    it.player(ANNA).gold = 300
    it.ask({ type: 'ask', need: 'gold', count: 250, for: PLATE })
    same('short of', it.only(ANNA).missing, 150)
    const tax = 1 - TUNING.income.giftTax
    it.ask({ type: 'gift', player: PETER as PlayerId, gold: 100 }, ANNA)
    same('less now', it.only(ANNA).missing, 150 - 100 * tax)
    it.ask({ type: 'gift', player: PETER as PlayerId, gold: 100 }, ANNA)
    same('gone', it.seen(PETER), [])
  },

  'nobody answering ends it after 45 seconds, and whoever asked is told': () => {
    const it = team()
    it.iron(15)
    it.run(RULES.patience - 1)
    same('still there', it.seen(ANNA).length, 1)
    same('told', it.told(PETER, () => it.run(2)), ['Nobody answered: iron'])
    same('gone', it.seen(ANNA), [])
  },

  'On it keeps it until it is met, and whoever asked sees that at once': () => {
    const it = team()
    it.iron(15)
    same('told', it.told(PETER, () => {
      it.match.send(ANNA as PlayerId, { type: 'answer', request: it.only().id, can: true })
      it.match.tick()
    }), ['Anna is on it: iron'])
    same('seen', [it.only().onIt, it.only().until], [[ANNA], null])
    it.run(RULES.patience * 2)
    same('still there', it.seen(BOB).length, 1)
    it.player(ANNA).connected = false
    it.run(RULES.patience + 1)
    same('but not for someone who left', it.seen(PETER), [])
  },

  "Can't is told, and once everyone who could help can't, it ends": () => {
    const it = team()
    it.iron(15)
    const { id } = it.only()
    it.ask({ type: 'answer', request: id, can: false }, ANNA)
    same('seen', it.only().cant, [ANNA])
    same("Anna's own list is free of it", shownRequests(it.known(ANNA)), [])
    it.ask({ type: 'answer', request: id, can: true }, ANNA)
    same('minds change', [it.only().cant, it.only().onIt], [[], [ANNA]])
    it.ask({ type: 'answer', request: id, can: false }, ANNA)
    it.ask({ type: 'answer', request: id, can: false }, BOB)
    same('gone', it.seen(PETER), [])
  },

  'you cannot answer what only you asked, nor take back what somebody else did': () => {
    const it = team()
    it.iron(15)
    const { id } = it.only()
    it.ask({ type: 'answer', request: id, can: true })
    same('no answer', it.only().onIt, [])
    it.ask({ type: 'unask', request: id }, ANNA)
    same('still there', it.seen(PETER).length, 1)
    it.ask({ type: 'answer', request: id, can: true }, RED)
    same("nor can the other Team", it.only().onIt, [])
  },

  'taking it back takes only your part, and whoever was on it is told once nobody needs it': () => {
    const it = team()
    it.iron(15)
    it.iron(20, GIANT, ANNA)
    const { id } = it.only()
    it.ask({ type: 'answer', request: id, can: true }, BOB)
    it.ask({ type: 'unask', request: id })
    same("Anna's is left", it.only().asks.map(({ by }) => by), [ANNA])
    same('told', it.told(BOB, () => { it.match.send(ANNA as PlayerId, { type: 'unask', request: id }); it.match.tick() }), ["Anna doesn't need it any more: iron"])
    same('gone', it.seen(PETER), [])
  },

  'one Player can only ask for so many things, and only so often': () => {
    const it = team()
    for (const need of ['iron', 'planks', 'stone'] as const) same(need, it.ask({ type: 'ask', need, count: 5, for: null }), [])
    same('a fourth', it.ask({ type: 'ask', need: 'steel', count: 5, for: null }).length, 1)
    same('three', it.seen(PETER).length, RULES.each)
    same('Anna still may', it.ask({ type: 'ask', need: 'steel', count: 5, for: null }, ANNA), [])
    const often = team()
    for (let i = 0; i < RULES.inARow; i++) same(`ask ${i + 1}`, often.iron(15 + i), [])
    same('too many', often.iron(40), ['Too many requests at once. Wait a moment'])
    often.run(RULES.every)
    same('then one more', often.iron(41), [])
    same('and no more', often.iron(42).length, 1)
  },

  'defense is asked for at a place, and near the same place it is one request': () => {
    const it = team()
    const at = centreOf(it.world.map, 'belt', it.spot(6, 0))
    same('nothing wrong', it.ask({ type: 'askDefense', to: at }), [])
    const { need, at: where, building } = it.only(ANNA)
    same('seen', { need, where, building }, { need: null, where: { x: Math.round(at.x), y: Math.round(at.y) }, building: null })
    it.ask({ type: 'askDefense', to: { x: at.x + RULES.samePlace / 2, y: at.y } }, ANNA)
    same('both ask', it.only().asks.map(({ by }) => by), [PETER, ANNA])
    it.ask({ type: 'askDefense', to: { x: at.x + RULES.samePlace * 2, y: at.y } }, ANNA)
    same('further off is another', it.seen(PETER).length, 2)
  },

  "defense of a building goes to it, and stays a place once it's destroyed": () => {
    const it = team()
    const house = it.stand('house', it.spot(3, 0))
    it.ask({ type: 'askDefense', to: { x: house.x + 9, y: house.y + 9 }, at: house.id })
    same('the building', [it.only().building, it.only().at], [house.id, { x: Math.round(house.x), y: Math.round(house.y) }])
    it.world.entities.delete(house.id)
    it.match.tick()
    same('the place', [it.only().building, it.only().at?.x], [null, Math.round(house.x)])
  },

  'two who ask about one Belt line ask once, however long it is': () => {
    const it = team()
    const line = belts(it, 1, 0, 14)
    it.ask({ type: 'askDefense', to: line[0]!, at: line[0]!.id })
    it.ask({ type: 'askDefense', to: line[13]!, at: line[13]!.id }, ANNA)
    same('one', it.only().asks.length, 2)
  },

  'a Belt line goes round corners, through Splitters, and straight on in an Underpass, but not into what only crosses it': () => {
    const it = team()
    const at = (dx: number, dy: number): number => indexOf(it.world.map, it.spot(dx, dy))
    const line = [...belts(it, 1, 0, 3)]
    it.stand('underpass', it.spot(4, 0))
    line.push(...belts(it, 5, 0, 1))
    it.stand('splitter', it.spot(6, 0))
    belts(it, 6, 1, 2, 1)
    // across it, under the Underpass
    it.stand('belt', it.spot(4, -1), 1)
    it.stand('belt', it.spot(4, 1), 1)
    // beside it, the other way, and handing nothing over
    it.stand('belt', it.spot(2, 1), 2)
    const world = it.known(PETER).lines()
    const all = [at(1, 0), at(2, 0), at(3, 0), at(4, 0), at(5, 0), at(6, 0), at(6, 1), at(6, 2)].sort((a, b) => a - b)
    for (const dx of [1, 3, 5, 6]) same(`from ${dx}`, beltsThrough(world, it.spot(dx, 0)), all)
    same('what crosses', beltsThrough(world, it.spot(4, 1)), [at(4, -1), at(4, 0), at(4, 1)].sort((a, b) => a - b))
    same('nothing', beltsThrough(world, it.spot(9, 9)), [])
    it.ask({ type: 'askDefense', to: line[0]!, at: line[0]!.id })
    same('all lit for Anna', helpMarks(it.known(ANNA))[0]?.belts.length, all.length)
  },

  'defense is met when whoever is on it has been there for a while with no enemy in sight': () => {
    const it = team()
    const at = centreOf(it.world.map, 'belt', it.spot(8, 0))
    it.ask({ type: 'askDefense', to: at })
    put(champion(it.world, ANNA), { x: at.x, y: 100 })
    for (const id of [PETER, BOB]) put(champion(it.world, id), at)
    it.run(RULES.defended.seconds + 2)
    same('nobody is on it', it.seen(PETER).length, 1)
    it.ask({ type: 'answer', request: it.only().id, can: true }, ANNA)
    it.run(RULES.defended.seconds + 2)
    same('Anna is on it, and elsewhere', it.seen(PETER).length, 1)
    put(champion(it.world, ANNA), { x: at.x, y: at.y + 30 })
    const foe = champion(it.world, RED)
    put(foe, { x: at.x + 60, y: at.y })
    foe.readyAt = Infinity
    it.run(RULES.defended.seconds + 2)
    same('an enemy is there', it.seen(PETER).length, 1)
    put(foe, { x: it.world.map.width * it.world.map.tile - 100, y: 100 })
    it.run(RULES.defended.seconds - 2)
    same('not yet', it.seen(PETER).length, 1)
    it.run(4)
    same('met', it.seen(PETER), [])
  },

  'an army Unit of whoever is on it defends as well as their Champion': () => {
    const it = team()
    const at = centreOf(it.world.map, 'belt', it.spot(8, 0))
    it.ask({ type: 'askDefense', to: at })
    it.ask({ type: 'answer', request: it.only().id, can: true }, ANNA)
    addBody(it.world, 'grunt', 0, ANNA as PlayerId, at)
    it.run(RULES.defended.seconds + 2)
    same('met', it.seen(PETER), [])
  },

  'a browser cannot send a request the game has no words for': () => {
    const sent = (order: unknown) => parseToServer(JSON.stringify({ type: 'order', order }))
    const good = [
      { type: 'ask', need: 'iron', count: 15, for: PLATE }, { type: 'ask', need: 'gold', count: 1, for: null },
      { type: 'askDefense', to: { x: 5, y: 5 } }, { type: 'askDefense', to: { x: 5, y: 5 }, at: 3 },
      { type: 'answer', request: 1, can: false }, { type: 'unask', request: 1 },
    ]
    for (const order of good) check(JSON.stringify(order), sent(order) !== null)
    const bad = [
      { type: 'ask', need: 'ore', count: 15, for: null }, { type: 'ask', need: 'iron', count: 0, for: null }, { type: 'ask', need: 'iron', count: 1.5, for: null },
      { type: 'ask', need: 'iron', count: 1e9, for: null }, { type: 'ask', need: 'iron', count: 5, for: 'send me your password' },
      { type: 'ask', need: 'iron', count: 5, for: { type: 'gear', gear: 'constructor' } }, { type: 'ask', need: 'iron', count: 5, for: { type: 'upgrade', kind: 'grunt', which: 3 } },
      { type: 'ask', need: 'iron', count: 5, for: { type: 'build', kind: 'core' } }, { type: 'ask', need: 'iron', count: 5, for: { type: 'train', kind: 'champion' } },
      { type: 'askDefense' }, { type: 'askDefense', to: { x: -5, y: 5 } }, { type: 'answer', request: 1, can: 1 }, { type: 'answer', can: true }, { type: 'unask', request: '1' },
    ]
    for (const order of bad) same(JSON.stringify(order), sent(order), null)
  },

  'answers and new requests come with the next update, as changes': () => {
    const game = startServer()
    const peter = game.connect('Peter', 0)
    const anna = game.connect('Anna', 0)
    game.connect('Red', 1)
    peter.say({ type: 'start' })
    game.update()
    peter.say({ type: 'order', order: { type: 'askDefense', to: { x: 400, y: 400 } } })
    game.update()
    same('Anna sees it', anna.view.requests.length, 1)
    anna.say({ type: 'order', order: { type: 'answer', request: anna.view.requests[0]!.id, can: true } })
    game.update()
    same('Peter sees who', peter.view.requests[0]?.onIt, [anna.view.you.player])
    same('one whole View each', peter.messages.filter((m) => m.type === 'view').length, 1)
  },

  'what is missing is asked for: goods first, and gold when only gold is': () => {
    const goods = { stone: 0, planks: 5, iron: 0, steel: 0, weapons: 0, plates: 0, parts: 0 }
    same('goods', shortOf(priced({ gold: 100, iron: 5, planks: 5 }), 0, goods), ['iron'])
    same('gold', shortOf(priced({ gold: 100, planks: 5 }), 99, goods), ['gold'])
    same('nothing', shortOf(priced({ gold: 100, planks: 5 }), 100, goods), [])
  },

  'the tooltip says who needs what and why, what makes it, and what is still to be built': () => {
    const it = team()
    it.iron(15)
    const known = it.known(ANNA)
    const request = shownRequests(known)[0]!
    same('who', askText(known, request, request.asks[0]!), 'Peter needs 15 iron for Guard Plate')
    same('what makes it', makesText('iron'), 'A Refiner makes it from iron ore and coal')
    same('nothing yet', haveText(known, 'iron'), 'Nobody in your Team makes it. Still to build: a Collector for iron ore, a Collector for coal and a Refiner for iron')
    it.stand('coal', it.spot(1, 4))
    it.stand('ore', it.spot(5, 4))
    same('a Refiner', haveText(it.known(ANNA), 'iron'), 'Nobody in your Team makes it. Still to build: a Refiner for iron')
    it.stand('iron', it.spot(1, 8))
    same('all of it', haveText(it.known(ANNA), 'iron'), 'Your Team has 1')
    same('gold', makesText('gold'), null)
  },

  'every good says what makes it, and its chain ends in something that digs or chops': () => {
    for (const good of GOODS) {
      check(good, makesText(good)?.includes(buildingOf(makerOf(good)!).name) === true)
      const chain = stillToBuild(good, () => false)
      same(`${good}: its maker is last`, chain.at(-1), good)
      check(`${good}: ${chain[0]} needs nothing first`, Object.keys(recipeFor(chain[0]!)!.from).length === 0)
      same('and with everything there, nothing', stillToBuild(good, () => true), [])
    }
  },

  'those who need an answer come first': () => {
    const it = team()
    it.ask({ type: 'ask', need: 'planks', count: 5, for: null }, ANNA)
    it.iron(5, null)
    it.ask({ type: 'ask', need: 'stone', count: 5, for: null }, BOB)
    const [planks] = it.seen(ANNA)
    it.ask({ type: 'answer', request: planks!.id, can: true }, PETER)
    same('for Peter', shownRequests(it.known(PETER)).map(({ need }) => need), ['stone', 'planks', 'iron'])
  },

  'Alt-click asks for defense of what is under it, and never says it was something of the other Team': () => {
    const it = team()
    const camera = { ...createCamera(), width: 1280, height: 720 }
    useMap(camera, it.world.map)
    const line = belts(it, 4, 2, 3)
    const theirs = it.stand('house', it.spot(4, 5), 0, RED)
    tickVision(it.world)
    lookAt(camera, line[1]!)
    const sent: Order[] = []
    const said: string[] = []
    const controls = createControls({
      known: () => it.known(PETER), camera, motion: createMotion(), selection: createSelection(), send: (order) => void sent.push(order), say: (text) => void said.push(text),
    })
    controls.helpAt(toScreen(camera, line[1]!))()
    controls.helpAt(toScreen(camera, theirs))()
    controls.minimapHelpAt({ x: line[2]!.x, y: line[2]!.y })()
    same('asked', sent.map((order) => (order.type === 'askDefense' ? order.at ?? null : order.type)), [line[1]!.id, null, line[2]!.id])
    sent.length = 0
    controls.askForAll(priced({ gold: 0, iron: 15, planks: 3 }), PLATE)
    controls.askFor('steel', 4, null)
    same('goods', sent, [
      { type: 'ask', need: 'planks', count: 3, for: PLATE }, { type: 'ask', need: 'iron', count: 15, for: PLATE }, { type: 'ask', need: 'steel', count: 4, for: null },
    ])
    for (const id of [ANNA, BOB]) it.player(id).connected = false
    sent.length = 0
    controls.askFor('steel', 4, null)
    same('nobody to ask', [sent.length, said.length], [0, 1])
  },
}

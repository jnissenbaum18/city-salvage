// The 3v3 with strict Roles: whose job each Order is, whose the army and its room are, and that the match goes on when somebody leaves.

import { withComputers } from '../src/ai/computers.ts'
import { createCamera } from '../src/client/camera.ts'
import { GROUPS, offersFor } from '../src/client/commands.ts'
import { createControls } from '../src/client/controls.ts'
import { createMotion } from '../src/client/motion.ts'
import { nextSteps } from '../src/client/next-steps.ts'
import { panelsFor, roleOf } from '../src/client/panels.ts'
import { createSelection } from '../src/client/selection.ts'
import { placesToTrain } from '../src/client/training.ts'
import type { DevAct } from '../src/dev-messages.ts'
import { startMatch } from '../src/server/matches.ts'
import { TEAMS, ticks, type EntityId, type PlayerId, type TeamId } from '../src/sim/basics.ts'
import { bodyOf } from '../src/sim/content/kinds.ts'
import { BRANCHES, stepsOf } from '../src/sim/content/talents.ts'
import { matchFrom } from '../src/sim/match.ts'
import type { Order } from '../src/sim/orders.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { whyNotYours, type Role } from '../src/sim/shared/roles.ts'
import { startingRoom } from '../src/sim/shared/starting.ts'
import { populationRoom, populationUsed } from '../src/sim/systems/stats.ts'
import { putRelic } from '../src/sim/systems/relics.ts'
import { addBody, createWorld, type PlayerSetup } from '../src/sim/world.ts'
import { champion, check, person, put, same, startServer, steady, type Scenarios } from './harness.ts'
import { yard } from './yard.ts'

const ROLES = ['hero', 'army', 'engineer'] as const
const [HERO, ARMY, ENGINEER, RED] = [0, 1, 2, 3] as const
const trio = (team: TeamId, ai = false): PlayerSetup[] => ROLES.map((role) => ({ ...person(team, role), ai, role }))
const both = (ai = false): PlayerSetup[] => TEAMS.flatMap((team) => trio(team, ai))
const NOT_YOURS = /^Only your Team's /

/** Blue's Hero, Army and Engineer, then Red's, on a bare map and rich. */
function threes() {
  const it = yard(both())
  for (const player of it.world.players.values()) player.gold = 1000
  return { ...it, known: (by: number) => knownFrom(it.match.view(by as PlayerId), it.world.map) }
}

function screen(it: ReturnType<typeof threes>, by: number) {
  const sent: Order[] = []
  const said: string[] = []
  const selection = createSelection()
  const controls = createControls({ known: () => it.known(by), camera: createCamera(), motion: createMotion(), selection, send: (order) => void sent.push(order), say: (text) => void said.push(text) })
  return { sent, said, controls, selection }
}

const HERE = { x: 500, y: 500 }
const id = 999 as EntityId
const ALL = [...ROLES]
/** Every Order there is, and who may send it. A new one doesn't compile until it's here. */
const EVERY: { [T in Order['type']]: { order: Extract<Order, { type: T }>; by: readonly Role[] } } = {
  move: { order: { type: 'move', to: HERE }, by: ALL },
  attackMove: { order: { type: 'attackMove', to: HERE }, by: ALL },
  attack: { order: { type: 'attack', target: id }, by: ALL },
  stop: { order: { type: 'stop' }, by: ALL },
  hold: { order: { type: 'hold' }, by: ALL },
  gift: { order: { type: 'gift', player: 1 as PlayerId, gold: 1 }, by: ALL },
  ask: { order: { type: 'ask', need: 'gold', count: 5, for: null }, by: ALL },
  askDefense: { order: { type: 'askDefense', to: HERE }, by: ALL },
  answer: { order: { type: 'answer', request: 1, can: true }, by: ALL },
  unask: { order: { type: 'unask', request: 1 }, by: ALL },
  cast: { order: { type: 'cast', slot: 'q', to: HERE }, by: ['hero'] },
  buyGear: { order: { type: 'buyGear', gear: 'guardPlate' }, by: ['hero'] },
  sellGear: { order: { type: 'sellGear', gear: 'guardPlate' }, by: ['hero'] },
  pressGear: { order: { type: 'pressGear', button: 'jump', to: HERE }, by: ['hero'] },
  talent: { order: { type: 'talent', talent: 'drill' }, by: ['army'] },
  upgrade: { order: { type: 'upgrade', kind: 'grunt' }, by: ['army'] },
  formation: { order: { type: 'formation', together: true, units: [id] }, by: ['army'] },
  rally: { order: { type: 'rally', to: HERE }, by: ['army'] },
  train: { order: { type: 'train', kind: 'grunt' }, by: ['army'] },
  untrain: { order: { type: 'untrain', from: id, job: 1 }, by: ['army', 'engineer'] },
  build: { order: { type: 'build', kind: 'house', first: { x: 5, y: 5 }, dir: 0 }, by: ['engineer'] },
  line: { order: { type: 'line', kind: 'belt', path: [{ x: 5, y: 5 }], turn: null }, by: ['engineer'] },
  remove: { order: { type: 'remove', target: id }, by: ['engineer'] },
  repair: { order: { type: 'repair', targets: [id] }, by: ['engineer'] },
  clearWreck: { order: { type: 'clearWreck', target: id }, by: ['engineer'] },
  work: { order: { type: 'work', target: id }, by: ['engineer'] },
  handIn: { order: { type: 'handIn', target: id }, by: ['engineer'] },
  trade: { order: { type: 'trade', target: id, item: 'stone', count: 1, into: true }, by: ['engineer'] },
  pickUp: { order: { type: 'pickUp', to: HERE }, by: ['engineer'] },
  make: { order: { type: 'make', kind: 'wall', count: 1 }, by: ['engineer'] },
}

export const roles: Scenarios = {
  'the server refuses every Order that is not the Role’s, says whose it is, and takes the rest': () => {
    for (const { order, by } of Object.values(EVERY)) {
      ROLES.forEach((role, player) => {
        const said = threes().ask(order, player).filter((text) => NOT_YOURS.test(text))
        same(`${role}: ${order.type}`, said.length, by.includes(role) ? 0 : 1)
        if (said[0]) check(`${order.type} names whose it is: ${said[0]}`, by.some((it) => said[0]!.toLowerCase().includes(it)))
      })
    }
  },

  'in today’s match nobody has a Role, and every Order is everyone’s': () => {
    const it = yard()
    same('no Role', [it.player().role, it.match.view(0 as PlayerId).players.map(({ role }) => role)], [null, [null, null]])
    for (const { order } of Object.values(EVERY)) {
      same(order.type, whyNotYours(null, order), null)
      check(`${order.type} is taken`, !yard().ask(order).some((text) => NOT_YOURS.test(text)))
    }
  },

  'an Order that is refused changes nothing': () => {
    const it = threes()
    const before = [...it.world.entities.keys()].length
    it.ask({ type: 'build', kind: 'house', first: it.spot(1, 0), dir: 0 }, HERO)
    it.ask({ type: 'train', kind: 'grunt' }, HERO)
    it.ask({ type: 'train', kind: 'builder' }, ARMY)
    same('nothing new', [...it.world.entities.keys()].length, before)
    same('nothing in training', [...it.world.entities.values()].flatMap((thing) => (thing.shape === 'building' ? thing.jobs : [])).length, 0)
    check('nothing paid', it.player(HERO).gold >= 1000 && it.player(ARMY).gold >= 1000)
  },

  'each buys talents from the Branch of their Role alone': () => {
    ROLES.forEach((role, player) => {
      for (const branch of BRANCHES) {
        const it = threes()
        it.player(player).points = 5
        const { id: talent } = stepsOf('champion', branch)[0]!.options[0]!
        it.ask({ type: 'talent', talent }, player)
        same(`${role} and ${branch}`, it.player(player).picks.length, role === branch ? 1 : 0)
      }
    })
  },

  'the whole starting army is the Army’s, and so is all the room': () => {
    const world = createWorld(4, both())
    for (const player of world.players.values()) {
      const army = [...world.entities.values()].filter((it) => it.owner === player.id && it.shape === 'body' && bodyOf(it.kind).role === 'army')
      same(`${player.name}: Units`, army.length, player.role === 'army' ? 10 : 0)
      same(`${player.name}: room`, populationRoom(world, player), startingRoom(1))
      same(`${player.name}: told of the Army’s Units`, populationUsed(world, player), 10)
    }
  },

  'an Engineer’s House is room for the Army, in full': () => {
    const it = threes()
    const before = populationRoom(it.world, it.player(ARMY))
    it.stand('house', it.spot(1, 0), 0, ENGINEER)
    same('4 more', populationRoom(it.world, it.player(ARMY)) - before, 4)
  },

  'a full army never stops an Engineer from training Builders, and they take none of its room': () => {
    const it = threes()
    const room = populationRoom(it.world, it.player(ARMY))
    it.learn(ENGINEER, 'bigCrew')
    for (let i = 0; i < room; i++) addBody(it.world, 'grunt', 0, ARMY as PlayerId, { x: 700 + i * 20, y: 700 })
    check('the Army is full', it.ask({ type: 'train', kind: 'grunt' }, ARMY)[0]!.startsWith('No room'))
    same('a Builder', it.ask({ type: 'train', kind: 'builder' }, ENGINEER), [])
    it.run(12)
    same('is there', [...it.world.entities.values()].filter((thing) => thing.kind === 'builder' && thing.owner === ENGINEER).length, 1)
    same('and takes no room', populationUsed(it.world, it.player(ARMY)), room)
  },

  'the Army trains at the Barracks its Engineer built, sets where its Units gather, and its talents work there': () => {
    const it = threes()
    const barracks = it.stand('barracks', it.spot(2, 0), 0, ENGINEER)
    it.learn(ENGINEER, 'bigCrew')
    it.learn(ARMY, 'massTraining')
    for (let i = 0; i < 2; i++) same('trains', it.ask({ type: 'train', kind: 'grunt', at: barracks.id }, ARMY), [])
    same('two at once', it.known(ARMY).byId.get(barracks.id)!.inside!.jobs.filter((job) => job.training).length, 2)
    same('gathers', it.ask({ type: 'rally', to: { x: 900, y: 900 }, at: barracks.id }, ARMY), [])
    same('there', barracks.rally, { x: 900, y: 900 })
    it.ask({ type: 'train', kind: 'builder', at: barracks.id }, ENGINEER)
    same('Builders come from the Core', barracks.jobs.map((job) => job.kind), ['grunt', 'grunt'])
    same('the Army is shown both', placesToTrain(it.match.view(ARMY as PlayerId)).map(({ kind }) => kind), ['core', 'barracks'])
    same('the Engineer only the Core', placesToTrain(it.match.view(ENGINEER as PlayerId)).map(({ kind }) => kind), ['core'])
  },

  'the other Team’s Barracks is no use to an Army': () => {
    const it = threes()
    const theirs = it.stand('barracks', it.spot(2, 0, 1, 3), 0, RED + 2)
    it.ask({ type: 'train', kind: 'grunt', at: theirs.id }, ARMY)
    same('nothing trains there', theirs.jobs.length, 0)
  },

  'an Engineer builds the Towers that a Belt feeds, and nobody the one that needs nothing': () => {
    const it = threes()
    it.learn(ENGINEER, 'bigCrew')
    for (const good of ['stone', 'planks', 'iron', 'parts'] as const) it.world.teams[0].goods[good] = 60
    const said = (kind: 'tower' | 'archerTower' | 'cannonTower', dy: number) => it.ask({ type: 'build', kind, first: it.spot(1, dy), dir: 0 }, ENGINEER)
    same('Archer Tower', said('archerTower', 0), [])
    same('Cannon Tower', said('cannonTower', 4), [])
    same('Tower', said('tower', -4), ['With Roles, every Tower needs a Belt that brings it arrows or shells'])
    const offered = offersFor(it.known(ENGINEER)).map(({ kind }) => kind)
    same('and it isn’t in the menu', GROUPS.towers.kinds.filter((kind) => offered.includes(kind)), ['archerTower', 'cannonTower'])
  },

  'with Roles only a Belt brings a Tower its arrows, and by hand they can only be taken out': () => {
    const it = threes()
    const tower = it.stand('archerTower', it.spot(3, 0), 0, ENGINEER)
    put(champion(it.world, ENGINEER), { x: tower.x, y: tower.y + 60 })
    it.player(ENGINEER).inventory = { arrow: 6 }
    const why = ['Only a Belt can bring a Tower its arrows or shells']
    same('put in', it.ask({ type: 'trade', target: tower.id, item: 'arrow', count: 6, into: true }, ENGINEER), why)
    same('handed in', [...it.ask({ type: 'handIn', target: tower.id }, ENGINEER), ...it.ask({ type: 'stop' }, ENGINEER)], why)
    same('it has none', tower.stock.arrow ?? 0, 0)
    tower.stock.arrow = 3
    same('taken out', it.ask({ type: 'trade', target: tower.id, item: 'arrow', count: 3, into: false }, ENGINEER), [])
    same('all of it', it.player(ENGINEER).inventory.arrow, 9)
    // the last tile of a line leads into it
    it.stand('belt', it.spot(2, 0), 0, ENGINEER).carried = { item: 'arrow', since: 0, dir: 0, from: null }
    it.run(3)
    check('and a Belt brings them', (tower.stock.arrow ?? 0) > 0)
  },

  'in today’s match a Tower can still be loaded by hand': () => {
    const it = yard()
    const tower = it.stand('archerTower', it.spot(3, 0))
    put(champion(it.world, 0), { x: tower.x, y: tower.y + 60 })
    it.player().inventory = { arrow: 6 }
    same('put in', it.ask({ type: 'trade', target: tower.id, item: 'arrow', count: 6, into: true }), [])
    same('it has them', tower.stock.arrow, 6)
  },

  'only a Hero picks up a Relic': () => {
    for (const [role, player] of [['hero', HERO], ['army', ARMY], ['engineer', ENGINEER]] as const) {
      const it = threes()
      const me = champion(it.world, player)
      put(me, { x: me.x + 200, y: me.y })
      putRelic(it.world, 'weak', me)
      it.run(12)
      same(role, it.player(player).gear.length, role === 'hero' ? 1 : 0)
    }
  },

  'a request goes to whoever’s job it is, and only they answer': () => {
    const it = threes()
    it.world.teams[0].goods.iron = 0
    it.ask({ type: 'ask', need: 'iron', count: 10, for: null }, HERO)
    const [iron] = it.world.teams[0].requests
    it.ask({ type: 'answer', request: iron!.id, can: true }, ARMY)
    same('not the Army', iron!.onIt, [])
    it.ask({ type: 'answer', request: iron!.id, can: true }, ENGINEER)
    same('the Engineer', iron!.onIt, [ENGINEER])
    same('it’s an Engineer’s own job', it.ask({ type: 'ask', need: 'iron', count: 10, for: null }, ENGINEER), ["That's your own job"])
    it.ask({ type: 'askDefense', to: { x: champion(it.world, HERO).x, y: champion(it.world, HERO).y } }, ENGINEER)
    const defense = it.world.teams[0].requests.find(({ need }) => need === null)!
    it.ask({ type: 'answer', request: defense.id, can: true }, HERO)
    it.ask({ type: 'answer', request: defense.id, can: true }, ARMY)
    same('Hero and Army defend', defense.onIt, [HERO, ARMY])
  },

  'the screen has your Role’s panel, menus and talents, and nothing of the others’': () => {
    const it = threes()
    ROLES.forEach((role, player) => {
      const known = it.known(player)
      same('the Role in the View', roleOf(known.view), role)
      same('panels', panelsFor(roleOf(known.view)), [role])
      const offers = offersFor(known)
      same(`${role}: builds`, offers.some(({ menu }) => menu === 'build'), role === 'engineer')
      same(`${role}: trains`, [offers.some(({ kind }) => kind === 'grunt'), offers.some(({ kind }) => kind === 'builder')], [role === 'army', role === 'engineer'])
      for (const { do: act } of nextSteps(known)) check(`${role} isn't told to do another's job`, 'place' in act ? role === 'engineer' : 'train' in act ? role === 'army' : true)
    })
  },

  'keys and clicks of another Role send nothing, and say whose job it is': () => {
    const it = threes()
    it.learn(ENGINEER, 'bigCrew')
    const hero = screen(it, HERO)
    hero.controls.startPlace('house')
    hero.controls.startRemove()
    hero.controls.startRally()
    hero.controls.train('grunt', false)
    same('Hero: nothing in hand', [hero.sent, hero.controls.mode()], [[], null])
    check('and said', hero.said.length === 4 && hero.said.every((text) => NOT_YOURS.test(text)))
    hero.controls.toggleShop(true)
    same('the Shop is the Hero’s', hero.controls.shopOpen(), true)

    const army = screen(it, ARMY)
    army.controls.castAt('q', { x: 0, y: 0 })
    army.controls.toggleShop(true)
    army.controls.toggleMenu('items')
    army.controls.toggleMenu('build')
    same('Army', [army.sent, army.controls.shopOpen(), army.controls.menu()], [[], false, null])
    army.controls.toggleMenu('army')
    same('its own list', army.controls.menu(), 'army')

    const engineer = screen(it, ENGINEER)
    check('V trains a Builder', engineer.controls.letter('v', false))
    same('sent', engineer.sent, [{ type: 'train', kind: 'builder' }])
  },

  'nothing the screen offers is refused for the Role': () => {
    const it = threes()
    ROLES.forEach((role, player) => {
      const { controls, sent } = screen(it, player)
      for (const offer of offersFor(it.known(player))) if (offer.menu === 'army') controls.train(offer.kind, false)
      check(`${role}: ${JSON.stringify(sent)}`, sent.every((order) => whyNotYours(role, order) === null))
    })
  },

  'a room opens on today’s game, and only the host changes it to 3v3 Roles': () => {
    const game = startServer()
    const host = game.connect('A', 0)
    const other = game.connect('B', 1)
    same('today’s', [host.state.lobby?.game, host.state.lobby?.seats[0].length], ['open', 5])
    other.say({ type: 'setGame', game: 'roles' })
    same('still', host.state.lobby?.game, 'open')
    host.say({ type: 'setGame', game: 'roles' })
    same('Roles', [host.state.lobby?.game, ...TEAMS.map((team) => host.state.lobby?.seats[team].length)], ['roles', 3, 3])
    same('everyone kept their Team', TEAMS.map((team) => host.state.lobby?.seats[team][0]?.member), [host.state.you, other.state.you])
    host.say({ type: 'setGame', game: 'open' })
    same('and back', [host.state.lobby?.game, host.state.lobby?.seats[0].map(({ kind }) => kind)], ['open', ['open', 'closed', 'closed', 'closed', 'closed']])
  },

  'going from five seats to three leaves nobody in two places': () => {
    const game = startServer()
    const people = ['A', 'B', 'C', 'D', 'E'].map((name) => game.connect(name, 0))
    people[0]!.say({ type: 'setGame', game: 'roles' })
    const { seats, members } = people[0]!.state.lobby!
    const seated = TEAMS.flatMap((team) => seats[team].flatMap(({ member }) => member ?? []))
    same('all five have a seat', [...seated].sort(), members.map((member) => member.id).sort())
    same('two went over', seats[1].filter(({ member }) => member !== null).length, 2)
  },

  'a Role is taken by one person, first come, first served, and sets what they may do in the match': () => {
    const game = startServer()
    const [a, b] = [game.connect('A', 0), game.connect('B', 0)]
    a.say({ type: 'setGame', game: 'roles' })
    a.say({ type: 'sit', team: 0, seat: 2 })
    b.say({ type: 'sit', team: 0, seat: 2 })
    same('A has it', a.state.lobby?.seats[0][2]?.member, a.state.you)
    check('B is told', b.state.notice !== null)
    b.say({ type: 'sit', team: 0, seat: 1 })
    a.say({ type: 'start' })
    same('Roles', [a, b].map(({ view }) => roleOf(view)), ['engineer', 'army'])
    same('AI has the rest', a.view.players.map(({ team, role, ai }) => [team, role, ai]), TEAMS.flatMap((team) => ROLES.map((role) => [team, role, team === 1 || role === 'hero'])))
  },

  'AI takes over a Role after a minute away, as that Role alone, and hands it back': () => {
    const setup = both()
    const world = createWorld(6, setup)
    const inner = matchFrom(world)
    const sent: { player: PlayerId; order: Order }[] = []
    const match = withComputers({ ...inner, send(player, order) { sent.push({ player, order }); inner.send(player, order) } }, setup, 'normal', 5)
    const run = (seconds: number) => { for (let i = 0; i < ticks(seconds); i++) match.tick() }
    const { gold } = world.players.get(ENGINEER as PlayerId)!
    match.setConnected(ENGINEER as PlayerId, false)
    run(58)
    same('not within the minute', sent.length, 0)
    check('its gold waits', world.players.get(ENGINEER as PlayerId)!.gold >= gold)
    run(40)
    check('then it builds', sent.some(({ order }) => order.type === 'build'))
    check('for them only, and only their job', sent.every(({ player, order }) => player === ENGINEER && whyNotYours('engineer', order) === null))
    check('from their Branch', world.players.get(ENGINEER as PlayerId)!.picks.length > 0)
    const theirs = [...world.entities.values()].filter((it) => it.shape === 'building' && it.owner === ENGINEER).length
    check('what it builds is theirs', theirs > 0)
    match.setConnected(ENGINEER as PlayerId, true)
    const before = sent.length
    run(70)
    same('hands back', sent.length, before)
  },

  'dev mode sets up a base, armies and a late match with Roles, each thing for whoever has that job': () => {
    const world = createWorld(5, both())
    const match = steady(world)
    const act = (it: DevAct) => { match.dev.act(HERO as PlayerId, it); if (match.dev.busy()) match.tick() }
    const owners = (kind: string) => new Set([...world.entities.values()].filter((it) => it.kind === kind).map((it) => it.owner))
    act({ type: 'setup', setup: 'base' })
    same('the Engineer has the base', [...owners('smelter')], [ENGINEER])
    act({ type: 'setup', setup: 'armies' })
    same('the Army players have the armies', [...owners('grunt')].sort(), [ARMY, RED + 1])
    act({ type: 'setup', setup: 'late' })
    same('late too', [...owners('trebuchet')].sort(), [ARMY, RED + 1])
    same('and both bases', [...owners('smelter')].sort(), [ENGINEER, RED + 2])
    for (const { role, picks, gear } of world.players.values()) {
      check(`${role}: their own talents`, picks.length > 0 && picks.every((talent) => whyNotYours(role, { type: 'talent', talent }) === null))
      same(`${role}: items`, gear.length > 0, role === 'hero')
    }
  },

  'six computer players with Roles keep a match going, and none is refused for its Role': () => {
    const match = startMatch(5, 5, [...trio(0, true), ...trio(1, true)].map((it) => ({ ...it, hero: null, lean: it.role! })), { test: 'off', difficulty: 'normal', roles: false })
    const refused: string[] = []
    for (let i = 0; i < ticks(8 * 60); i++) {
      match.tick()
      if (i % 30 === 0) for (let player = 0; player < 6; player++) refused.push(...match.view(player as PlayerId).told.filter(({ text }) => NOT_YOURS.test(text)).map(({ text }) => text))
    }
    same('refused', refused, [])
    for (const team of TEAMS) {
      const views = ROLES.map((_, i) => match.view((team * 3 + i) as PlayerId))
      const own = (role: number, kinds: (kind: string) => boolean) => views[role]!.entities.filter((it) => it.owner === team * 3 + role && kinds(it.kind)).length
      check(`${team}: a base`, own(2, (kind) => ['goldMine', 'barracks', 'quarry'].includes(kind)) >= 3)
      const players = views[0]!.players.filter((player) => player.team === team)
      players.forEach(({ role, picks }) => check(`${role} buys its own talents: ${picks}`, picks.length > 0 && picks.every((talent) => whyNotYours(role, { type: 'talent', talent }) === null)))
      same('nobody has a plain Tower', views[0]!.entities.filter((it) => it.kind === 'tower').length, 0)
      check(`${team}: an army`, own(1, (kind) => ['grunt', 'archer', 'giant', 'outrider', 'shieldbearer', 'healer', 'catapult'].includes(kind)) > 0 || views[1]!.you.population > 0)
      check('only the Army has Units', views[1]!.entities.every((it) => it.team !== team || it.owner === null || !['grunt', 'archer', 'giant'].includes(it.kind) || it.owner === team * 3 + 1))
    }
  },
}

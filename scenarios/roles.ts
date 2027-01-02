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
import { TEAMS, ticks, type EntityId, type PlayerId, type Point, type TeamId } from '../src/sim/basics.ts'
import { bodyOf, kindOf, RECIPES, TRAINABLE, type BodyKind } from '../src/sim/content/kinds.ts'
import { BRANCHES, FREE_WITH_ROLES, stepsOf, talentOf, type TalentId } from '../src/sim/content/talents.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { matchFrom } from '../src/sim/match.ts'
import type { Order } from '../src/sim/orders.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { inWordsOf, whyNotYours, type Role } from '../src/sim/shared/roles.ts'
import { centreOf } from '../src/sim/shared/tiles.ts'
import { levelsFor, strengthLevel, toNextLevel } from '../src/sim/shared/levels.ts'
import { mayHaveBoth, whyNotBuy, whyUntrainable } from '../src/sim/shared/talents.ts'
import { startingRoom } from '../src/sim/shared/starting.ts'
import { populationRoom, populationUsed } from '../src/sim/systems/stats.ts'
import { giveXp } from '../src/sim/systems/rewards.ts'
import { putRelic } from '../src/sim/systems/relics.ts'
import { addBody, createWorld, type Body, type PlayerSetup, type World } from '../src/sim/world.ts'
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

/** One of Blue's Engineer's. */
const builderAt = (world: World, at: Point): Body => addBody(world, 'builder', 0, ENGINEER as PlayerId, at)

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
  signal: { order: { type: 'signal', kind: 'attack', to: HERE }, by: ALL },
  cast: { order: { type: 'cast', slot: 'q', to: HERE }, by: ['hero', 'army'] },
  buyGear: { order: { type: 'buyGear', gear: 'guardPlate' }, by: ['hero'] },
  sellGear: { order: { type: 'sellGear', gear: 'guardPlate' }, by: ['hero'] },
  pressGear: { order: { type: 'pressGear', button: 'jump', to: HERE }, by: ['hero'] },
  open: { order: { type: 'open', target: id }, by: ['hero'] },
  recall: { order: { type: 'recall' }, by: ['hero'] },
  comeBack: { order: { type: 'comeBack' }, by: ['hero'] },
  talent: { order: { type: 'talent', talent: 'drill' }, by: ['army'] },
  upgrade: { order: { type: 'upgrade', kind: 'grunt' }, by: ['army'] },
  formation: { order: { type: 'formation', together: true, units: [id] }, by: ['army'] },
  rally: { order: { type: 'rally', to: HERE }, by: ['army'] },
  train: { order: { type: 'train', kind: 'grunt' }, by: ['army'] },
  untrain: { order: { type: 'untrain', from: id, job: 1 }, by: ['army', 'engineer'] },
  build: { order: { type: 'build', kind: 'house', first: { x: 5, y: 5 }, dir: 0 }, by: ['engineer'] },
  line: { order: { type: 'line', kind: 'belt', path: [{ x: 5, y: 5 }], turn: null }, by: ['engineer'] },
  remove: { order: { type: 'remove', target: id }, by: ['engineer'] },
  set: { order: { type: 'set', target: id, make: 'stone' }, by: ['engineer'] },
  repair: { order: { type: 'repair', targets: [id] }, by: ['engineer'] },
  clearWreck: { order: { type: 'clearWreck', target: id }, by: ['engineer'] },
  work: { order: { type: 'work', target: id }, by: ['engineer'] },
  handIn: { order: { type: 'handIn', target: id }, by: ['engineer'] },
  trade: { order: { type: 'trade', target: id, item: 'stone', count: 1, into: true }, by: ['engineer'] },
  pickUp: { order: { type: 'pickUp', to: HERE }, by: ['engineer'] },
  make: { order: { type: 'make', kind: 'wall', count: 1 }, by: ['engineer'] },
}

export const roles: Scenarios = {
  'with Roles there are 20 Levels and a talent point for each, for the XP that 14 take without': () => {
    const inAll = (role: Role | null) => Array.from({ length: levelsFor(role).most - 1 }, (_, i) => toNextLevel(i + 1, role)!).reduce((sum, xp) => sum + xp, 0)
    for (const role of ROLES) {
      check(`${role}: ${inAll(role)} XP for ${inAll(null)}`, Math.abs(inAll(role) / inAll(null) - 1) < 0.002)
      check('each is quicker', Array.from({ length: 13 }, (_, i) => i + 1).every((level) => toNextLevel(level, role)! < toNextLevel(level, null)!))
    }
    for (const [roles, most] of [[true, 20], [false, 14]] as const) {
      const world = createWorld(1, TEAMS.flatMap((team) => ROLES.map((role) => ({ ...person(team), ...(roles && { role }) }))))
      const id = [...world.players.keys()][0]!
      const player = world.players.get(id)!
      giveXp(world, 0, id, 1e6)
      same('Level and points', [player.level, player.points], [most, most])
    }
  },

  'the highest Level counts as much with Roles as without, and so does the first': () => {
    for (const role of ROLES) same(role, [strengthLevel(1, role), strengthLevel(20, role)], [strengthLevel(1, null), strengthLevel(14, null)])
  },

  'with Roles you may have both Talents of a row, but one ability for each key, and rows still go in order': () => {
    const why = (picks: Parameters<typeof whyNotBuy>[1], id: Parameters<typeof whyNotBuy>[3], role: Role | null) => whyNotBuy('champion', picks, 20, id, role)
    same('the other one', why(['drill'], 'spoils', 'army'), null)
    same('and without Roles', why(['drill'], 'spoils', null), 'You chose the other one in this match')
    same('one is enough to go on', why(['drill'], 'skyward', 'army'), null)
    same('two of a row are still one row', why(['drill', 'spoils'], 'giants', 'army'), 'Buy the row above it in Army first')
    same('twice', why(['drill', 'spoils'], 'spoils', 'army'), 'Already bought')
    same('W', why(['drill', 'skyward', 'giants'], 'patchUp', 'army'), 'You chose the other one in this match')
    same('E of a Hero', why(['brawler', 'dash'], 'warCry', 'hero'), 'You chose the other one in this match')
    same('R of a Hero', why(['brawler', 'dash', 'earthquake', 'meteor'], 'rage', 'hero'), 'You chose the other one in this match')
    same('what changes an ability you have is no choice of one', why(['brawler', 'dash', 'earthquake'], 'tripleBolt', 'hero'), null)
  },

  'both Talents of a row do what they say, at once': () => {
    const it = threes()
    const player = it.player(1)
    player.points = 9
    for (const talent of ['drill', 'spoils', 'skyward', 'giants', 'standFast', 'outriders', 'shieldbearers'] as const) it.ask({ type: 'talent', talent }, 1)
    same('bought', player.picks, ['drill', 'spoils', 'skyward', 'giants', 'standFast', 'outriders', 'shieldbearers'])
    same('for what they cost', player.points, 2)
    for (const kind of ['outrider', 'shieldbearer'] as const) same(kind, whyUntrainable(player.picks, kind, 'army'), null)
  },

  'the Engineer’s tree takes 10 points at one a row and 17 for all of it, and with Roles the first is free': () => {
    const steps = stepsOf('champion', 'engineer', 'engineer')
    same('one a row', steps.reduce((sum, { points }) => sum + points, 0), 10)
    same('all', steps.reduce((sum, { points, options }) => sum + points * options.length, 0), 17)
    same('with Roles', [threes().player(ENGINEER).picks, threes().player(ARMY).picks, threes().player(HERO).picks], [['woodAndStone'], [], []])
    same('without', yard().player(0).picks, [])
    const it = threes()
    same('its first point is for the second row', it.ask({ type: 'talent', talent: 'bigCrew' }, ENGINEER), [])
    same('spent', [it.player(ENGINEER).points, it.player(ENGINEER).picks], [0, ['woodAndStone', 'bigCrew']])
  },

  'no Unit opens before the Engineer can make what it costs, at a point a Level': () => {
    /** The first Level with the points for this and every row above it. */
    const levelFor = (role: Role, id: TalentId): number => {
      const steps = stepsOf('champion', role, role)
      const at = steps.findIndex(({ options }) => options.some((it) => it.id === id))
      return steps.slice(0, at + 1).filter(({ options }) => !options.some((it) => FREE_WITH_ROLES[role].includes(it.id))).reduce((sum, { points }) => sum + points, 0)
    }
    const MADE = ['weapons', 'plates', 'parts'] as const
    for (const kind of TRAINABLE) {
      const { needs, cost } = bodyOf(kind)
      const made = MADE.find((it) => cost?.[it])
      if (!needs || !made) continue
      check(`${kind}: ${levelFor('army', needs)} after ${levelFor('engineer', RECIPES[made].needs)}`, levelFor('army', needs) > levelFor('engineer', RECIPES[made].needs))
    }
  },

  'computer players buy down their tree first, and then the rest of it': () => {
    for (const role of ROLES) {
      const world = createWorld(1, TEAMS.flatMap((team) => ROLES.map((role) => ({ name: 'AI', team, ai: true, role }))))
      const setup = TEAMS.flatMap((team) => ROLES.map((role) => ({ name: 'AI', team, ai: true, role })))
      const match = withComputers(matchFrom(world), setup, 'normal', 1)
      const player = [...world.players.values()].find((it) => it.role === role)!
      const steps = stepsOf(player.hero, role, role)
      player.points = steps.reduce((sum, { points }) => sum + points, 0)
      for (let i = 0; i < ticks(5); i++) match.tick()
      check(`${role}: one of each row`, steps.every(({ options }) => options.some(({ id }) => player.picks.includes(id))))
      player.points = 40
      for (let i = 0; i < ticks(5); i++) match.tick()
      for (const step of steps) same(`${role}: ${step.options[0]!.id}`, step.options.filter(({ id }) => player.picks.includes(id)).length, mayHaveBoth(player.hero, step, role) ? step.options.length : 1)
    }
  },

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
        // the Engineer has its first row
        const { id: talent } = stepsOf('champion', branch)[branch === 'engineer' ? 1 : 0]!.options[0]!
        it.ask({ type: 'talent', talent }, player)
        same(`${role} and ${branch}`, it.player(player).picks.includes(talent), role === branch)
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
    it.openAll(ENGINEER)
    for (let i = 0; i < room; i++) addBody(it.world, 'grunt', 0, ARMY as PlayerId, { x: 700 + i * 20, y: 700 })
    check('the Army is full', it.ask({ type: 'train', kind: 'grunt' }, ARMY)[0]!.startsWith('No room'))
    same('a Builder', it.ask({ type: 'train', kind: 'builder' }, ENGINEER), [])
    it.run(12)
    same('is there', [...it.world.entities.values()].filter((thing) => thing.kind === 'builder' && thing.owner === ENGINEER).length, 1)
    same('and takes no room', populationUsed(it.world, it.player(ARMY)), room)
  },

  'the Army trains at the Mini-Core its Engineer built, and sets where its Units gather, and the Engineer its Builders': () => {
    const it = threes()
    const miniCore = it.stand('miniCore', it.spot(2, 0), 0, ENGINEER)
    it.openAll(ENGINEER)
    it.learn(ARMY, 'massTraining')
    for (let i = 0; i < 2; i++) same('trains', it.ask({ type: 'train', kind: 'grunt', at: miniCore.id }, ARMY), [])
    same('one at a time', it.known(ARMY).byId.get(miniCore.id)!.inside!.jobs.filter((job) => job.training).length, 1)
    same('gathers', it.ask({ type: 'rally', to: { x: 900, y: 900 }, at: miniCore.id }, ARMY), [])
    same('there', miniCore.rally, { x: 900, y: 900 })
    it.ask({ type: 'train', kind: 'builder', at: miniCore.id }, ENGINEER)
    same('Builders too', miniCore.jobs.map((job) => job.kind), ['grunt', 'grunt', 'builder'])
    same('the Army is shown both', placesToTrain(it.match.view(ARMY as PlayerId)).map(({ kind }) => kind), ['core', 'miniCore'])
    same('and the Engineer', placesToTrain(it.match.view(ENGINEER as PlayerId)).map(({ kind }) => kind), ['core', 'miniCore'])
    it.ask({ type: 'rally', to: { x: 500, y: 500 }, at: miniCore.id }, ENGINEER)
    same('the rest is the Army’s to set', miniCore.rally, { x: 900, y: 900 })
  },

  'the other Team’s Mini-Core is no use to an Army': () => {
    const it = threes()
    const theirs = it.stand('miniCore', it.spot(2, 0, 1, 3), 0, RED + 2)
    it.ask({ type: 'train', kind: 'grunt', at: theirs.id }, ARMY)
    same('nothing trains there', theirs.jobs.length, 0)
  },

  'an Engineer builds every Tower, the plain one too, and nobody else builds any': () => {
    const it = threes()
    it.openAll(ENGINEER)
    for (const good of ['stone', 'planks', 'iron', 'parts'] as const) it.world.teams[0].goods[good] = 60
    const said = (kind: 'tower' | 'ballistaTower' | 'cannonTower', dy: number, by: number = ENGINEER) => it.ask({ type: 'build', kind, first: it.spot(1, dy), dir: 0 }, by)
    same('Ballista Tower', said('ballistaTower', 0), [])
    same('Cannon Tower', said('cannonTower', 4), [])
    same('Tower', said('tower', -4), [])
    const offered = offersFor(it.known(ENGINEER)).map(({ kind }) => kind)
    same('all in the menu', GROUPS.towers.kinds.filter((kind) => !offered.includes(kind)), [])
    for (const by of [HERO, ARMY]) check('not theirs', NOT_YOURS.test(said('tower', 8, by)[0]!))
  },

  'a Tower can be loaded by hand, by a Builder with Roles and a Champion without': () => {
    for (const it of [threes(), yard()]) {
      const by = it.world.players.size > 2 ? ENGINEER : 0
      const tower = it.stand('ballistaTower', it.spot(3, 0), 0, by)
      const beside = { x: tower.x, y: tower.y + 60 }
      if (by) builderAt(it.world, beside)
      else put(champion(it.world, 0), beside)
      it.player(by).inventory = { bolt: 6 }
      same('put in', it.ask({ type: 'trade', target: tower.id, item: 'bolt', count: 6, into: true }, by), [])
      same('it has them', tower.stock.bolt, 6)
    }
  },

  'only the Hero has a Champion, and nobody else’s ever comes': () => {
    const world = createWorld(4, both())
    const match = matchFrom(world)
    const champions = () => [...world.entities.values()].filter((it) => it.shape === 'body' && bodyOf(it.kind).role === 'champion').map((it) => it.owner)
    same('one a Team', champions(), [HERO, RED])
    for (let i = 0; i < ticks(5); i++) match.tick()
    same('still', champions(), [HERO, RED])
    ROLES.forEach((role, player) => {
      const view = match.view(player as PlayerId)
      same(`${role}: its own`, view.you.champion !== null, role === 'hero')
      same(`${role}: not waiting for one`, view.players[player]!.respawnAt, null)
    })
  },

  'Army and Engineer earn XP with no Champion there, and spend their points': () => {
    const it = threes()
    const foe = addBody(it.world, 'giant', 1, RED + 1 as PlayerId, { x: 900, y: 900 })
    it.world.hits.push({ victim: foe.id, amount: 1e6, team: 0, player: HERO as PlayerId, by: it.player(HERO).champion!, byKind: 'champion' })
    it.run(0.1)
    const [hero, army, engineer] = [HERO, ARMY, ENGINEER].map((by) => it.player(by).xp)
    check('an even share each', army! > 0 && Math.abs(army! - engineer!) < 1e-6 && hero! > army!)
    it.player(ARMY).points = it.player(ENGINEER).points = 1
    same('Army', it.ask({ type: 'talent', talent: 'drill' }, ARMY), [])
    same('Engineer', it.ask({ type: 'talent', talent: 'thrifty' }, ENGINEER), [])
    same('spent', [it.player(ARMY).points, it.player(ENGINEER).points], [0, 0])
  },

  'an Army has its starting Units in hand from the first second, and picks them by number': () => {
    const world = createWorld(4, both())
    const match = matchFrom(world)
    const known = () => knownFrom(match.view(ARMY as PlayerId), world.map)
    const selection = createSelection()
    const sent: Order[] = []
    const controls = createControls({ known, camera: createCamera(), motion: createMotion(), selection, send: (order) => void sent.push(order), say: () => {} })
    selection.update(known().view)
    same('all ten', selection.ids().length, 10)
    controls.startAttackMove()
    controls.press({ x: 10, y: 10 }, false)
    check('and they go', sent[0]?.type === 'attackMove' && sent[0].units?.length === 10)
    selection.set([])
    check('1 is everyone', controls.armyDigit(1) && selection.ids().length === 10)
    check('2 is the Grunts', controls.armyDigit(2) && selection.ids().length > 0 && selection.ids().every((it) => world.entities.get(it)?.kind === 'grunt'))
    selection.set([])
    selection.update(known().view)
    same('and nothing is picked again', selection.ids(), [])
  },

  'with nobody picked and no Champion, a click on the ground sends nothing': () => {
    const it = threes()
    for (const by of [ARMY, ENGINEER]) {
      const { sent, controls } = screen(it, by)
      controls.rightClick({ x: 0, y: 0 })
      controls.minimapRightClick({ x: 600, y: 600 })
      controls.stop()
      controls.hold()
      same('nothing', [sent, controls.meaning({ x: 0, y: 0 })], [[], null])
    }
  },

  'with Roles too, a Team sees nothing where it has nobody': () => {
    const it = threes()
    const far = { x: it.world.map.width * it.world.map.tile / 2, y: 200 }
    const tile = Math.floor(far.y / it.world.map.tile) * it.world.map.width + Math.floor(far.x / it.world.map.tile)
    it.run(0.1)
    for (const by of [ARMY, ENGINEER]) check('dark', !it.known(by).canSee(tile))
    builderAt(it.world, far)
    it.run(0.1)
    for (const by of [HERO, ARMY, ENGINEER]) check('a Builder there shows it to all of them', it.known(by).canSee(tile))
  },

  'an Engineer begins with two Builders, trains more with no talent, and the first talent adds its own': () => {
    const world = createWorld(4, both())
    const count = () => [...world.entities.values()].filter((it) => it.kind === 'builder' && it.owner === ENGINEER).length
    same('at the start', count(), TUNING.start.builders)
    same('the Army has none', [...world.entities.values()].filter((it) => it.kind === 'builder' && it.owner === ARMY).length, 0)
    const match = matchFrom(world)
    match.send(ENGINEER as PlayerId, { type: 'train', kind: 'builder' })
    match.tick()
    same('one in training', match.view(ENGINEER as PlayerId).entities.flatMap((it) => it.inside?.jobs ?? []).map(({ kind }) => kind), ['builder'])
    match.send(ENGINEER as PlayerId, { type: 'talent', talent: 'bigCrew' })
    match.tick()
    same('and the talent’s', count(), TUNING.start.builders + TUNING.training.bigCrew)
    check('without Roles they still need the talent', yard().ask({ type: 'train', kind: 'builder' })[0]!.includes('first Engineer talent'))
  },

  'with no Builders left the next one is free, and only that one': () => {
    const it = threes()
    const engineer = it.player(ENGINEER)
    const price = () => offersFor(it.known(ENGINEER)).find(({ kind }) => kind === 'builder')!.price.gold
    engineer.gold = 0
    same('shown as free', price(), 0)
    same('trained', it.ask({ type: 'train', kind: 'builder' }, ENGINEER), [])
    check('the second is not', price() > 0 && it.ask({ type: 'train', kind: 'builder' }, ENGINEER)[0]!.startsWith('Not enough gold'))
    const core = it.world.entities.get(it.world.teams[0].core)!
    const { gold } = engineer
    if (core.shape === 'building') it.ask({ type: 'untrain', from: core.id, job: core.jobs[0]!.id }, ENGINEER)
    check('cancelling pays nothing', engineer.gold - gold < 1)
    it.ask({ type: 'train', kind: 'builder' }, ENGINEER)
    it.run(12)
    same('there', it.known(ENGINEER).builders.length, 1)
    check('and the next is paid for', price() > 0)
  },

  'a building goes to the Builders picked, or else to the nearest free one, and the others stay free': () => {
    const it = threes()
    const [near, far] = [it.spot(3, 0), it.spot(3, 6)].map((spot) => builderAt(it.world, centreOf(it.world.map, 'belt', spot)))
    const place = (dy: number, units?: EntityId[]) => {
      same('taken', it.ask({ type: 'build', kind: 'house', first: it.spot(5, dy), dir: 0, ...(units && { units }) }, ENGINEER), [])
      return it.at(it.spot(5, dy))!
    }
    const first = place(0)
    same('the nearest', [near!.job, far!.job], [first.id, null])
    it.run(1)
    same('the other is left free', far!.job, null)
    const second = place(-4)
    same('then the one that’s free', [near!.job, far!.job], [first.id, second.id])
    const third = place(4)
    same('with none free it waits', [near!.job, far!.job], [first.id, second.id])
    it.run(40)
    check('and all get built', [first, second, third].every((site) => site.built >= 1))
    const fourth = place(8, [near!.id, far!.id])
    same('those picked', [near!.job, far!.job], [fourth.id, fourth.id])
  },

  'Builders repair what an Engineer points at, and put Wreckage right': () => {
    const it = threes()
    const builder = builderAt(it.world, centreOf(it.world.map, 'belt', it.spot(1, 0)))
    const house = it.stand('house', it.spot(4, 0), 0, ENGINEER)
    // too little for them to see to by themselves
    house.health = house.maxHealth * 0.97
    it.run(1)
    same('left alone', builder.job, null)
    it.ask({ type: 'work', target: house.id }, ENGINEER)
    it.run(5)
    check('whole', house.health > house.maxHealth - 1e-6)
    it.world.hits.push({ victim: house.id, amount: 1e6, team: 1, player: null, by: it.world.teams[1].core, byKind: 'core' })
    it.run(0.1)
    const [wreck] = it.world.wrecks.values()
    same('repair', it.ask({ type: 'repair', targets: [wreck!.id], units: [builder.id] }, ENGINEER), [])
    it.run(20)
    same('stands again', it.at(it.spot(4, 0))?.built, 1)
  },

  'a Builder carries for the Engineer, into the one Backpack, and goes back to where it was': () => {
    const it = threes()
    const builder = builderAt(it.world, { ...centreOf(it.world.map, 'belt', it.spot(8, 0)) })
    const was = { x: builder.x, y: builder.y }
    const heap = centreOf(it.world.map, 'belt', it.spot(8, 6))
    const tile = it.spot(8, 6).y * it.world.map.width + it.spot(8, 6).x
    it.world.lying.set(tile, Array.from({ length: 25 }, () => 'stone'))
    same('sent', it.ask({ type: 'pickUp', to: heap }, ENGINEER), [])
    it.run(6)
    same('as many as the Backpack holds', [it.player(ENGINEER).inventory.stone, it.world.lying.get(tile)?.length], [TUNING.inventory.holds, 25 - TUNING.inventory.holds])
    const { stone } = it.world.teams[0].goods
    it.ask({ type: 'handIn', target: it.world.teams[0].core }, ENGINEER)
    it.run(8)
    same('home', [it.player(ENGINEER).inventory, it.world.teams[0].goods.stone - stone], [{}, TUNING.inventory.holds])
    it.run(8)
    check('back where it was', Math.hypot(builder.x - was.x, builder.y - was.y) < 40)
    it.ask({ type: 'move', to: heap, units: [builder.id] }, ENGINEER)
    it.run(10)
    check('and it stays where it’s sent', Math.hypot(builder.x - heap.x, builder.y - heap.y) < 40)
  },

  'taking out and putting in is done by whichever Builder is there': () => {
    const it = threes()
    const core = it.world.entities.get(it.world.teams[0].core)!
    const away = builderAt(it.world, { x: core.x + 700, y: core.y })
    const there = builderAt(it.world, { x: core.x + 90, y: core.y })
    it.world.teams[0].goods.stone = 30
    it.ask({ type: 'trade', target: core.id, item: 'stone', count: 5, into: false }, ENGINEER)
    same('at once, and nobody walks', [it.player(ENGINEER).inventory.stone, away.task.do, there.task.do], [5, 'idle', 'idle'])
  },

  'an Engineer’s Walls are made beside a Builder at the Core, and set down near any Builder': () => {
    const it = threes()
    const wall = (dx: number) => it.ask({ type: 'build', kind: 'wall', first: it.spot(dx, 0), dir: 0 }, ENGINEER)
    const make: Order = { type: 'make', kind: 'wall', count: 2 }
    same('with none', it.ask(make, ENGINEER), ['You have no Builders. Train one at your Core'])
    const builder = builderAt(it.world, centreOf(it.world.map, 'belt', it.spot(1, 0)))
    it.world.teams[0].goods.stone = 40
    same('made', it.ask(make, ENGINEER), [])
    same('two', it.player(ENGINEER).inventory.wall, 2)
    same('too far', wall(14), ['Too far from your Builders'])
    put(builder, centreOf(it.world.map, 'belt', it.spot(12, 0)))
    it.run(0.1)
    same('near one', wall(14), [])
    same('one left', it.player(ENGINEER).inventory.wall, 1)
  },

  'Forward base is round an Engineer’s Builders, and what it says of Champions names them': () => {
    const it = threes()
    it.learn(ENGINEER, 'bigCrew', 'forwardBase')
    it.world.teams[0].goods.stone = 60
    const at = it.spot(40, 0)
    const tower = () => it.ask({ type: 'build', kind: 'tower', first: at, dir: 0 }, ENGINEER)
    check('nobody there', tower().length === 1)
    builderAt(it.world, centreOf(it.world.map, 'belt', { x: at.x - 3, y: at.y }))
    it.run(0.1)
    same('with a Builder there', tower(), [])
    const { about } = talentOf('forwardBase').talent
    check('its text', inWordsOf('engineer', about).includes('one of your Builders') && !inWordsOf('engineer', about).includes('Champion') && inWordsOf(null, about) === about)
  },

  'only a Hero opens a chest, and only Heroes get what is in it': () => {
    for (const [role, player] of [['hero', HERO], ['army', ARMY], ['engineer', ENGINEER]] as const) {
      const it = threes()
      const at = { x: 900, y: 900 }
      if (role === 'hero') put(champion(it.world, HERO), at)
      else addBody(it.world, role === 'army' ? 'grunt' : 'builder', 0, player as PlayerId, at)
      const { id } = putRelic(it.world, 'weak', at)
      it.run(0.1)
      const told = it.ask({ type: 'open', target: id }, player as PlayerId)
      it.run(4)
      same(role, [it.player(player).gear.length, told.length], role === 'hero' ? [1, 0] : [0, 1])
      same('nobody else', [HERO, ARMY, ENGINEER].map((who) => it.player(who).gear.length + it.player(who).kept.length), role === 'hero' ? [1, 0, 0] : [0, 0, 0])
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
      for (const { do: act } of nextSteps(known)) check(`${role} isn't told to do another's job`, 'place' in act ? role === 'engineer' : 'train' in act ? role === (act.train === 'builder' ? 'engineer' : 'army') : true)
    })
  },

  'keys and clicks of another Role send nothing, and say whose job it is': () => {
    const it = threes()
    it.openAll(ENGINEER)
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

  'with Roles the host picks wild or open land, and the match is played on it': () => {
    const played = (land: 'wild' | 'open' | null): number[] => {
      const game = startServer((players, options) => createWorld(5, players, undefined, 'off', options.land))
      const [host, other] = [game.connect('A', 0), game.connect('B', 1)]
      host.say({ type: 'setGame', game: 'roles' })
      same('to begin with', host.state.lobby?.mapKind, 'wild')
      other.say({ type: 'setMapKind', mapKind: 'open' })
      same('not for others to change', host.state.lobby?.mapKind, 'wild')
      if (land) host.say({ type: 'setMapKind', mapKind: land })
      host.say({ type: 'start' })
      const { width, height } = host.state.map!
      return [width, height]
    }
    same('as it comes', played(null), [240, 150])
    same('wild', played('wild'), [240, 150])
    same('open', played('open'), [136, 85])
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
    same('the Engineer has the base', [...owners('refiner')], [ENGINEER])
    act({ type: 'setup', setup: 'armies' })
    same('the Army players have the armies', [...owners('grunt')].sort(), [ARMY, RED + 1])
    act({ type: 'setup', setup: 'late' })
    same('late too', [...owners('trebuchet')].sort(), [ARMY, RED + 1])
    same('and both bases', [...owners('refiner')].sort(), [ENGINEER, RED + 2])
    for (const { role, picks, gear } of world.players.values()) {
      check(`${role}: their own talents`, picks.length > 0 && picks.every((talent) => whyNotYours(role, { type: 'talent', talent }) === null))
      same(`${role}: items`, gear.length > 0, role === 'hero')
    }
    act({ type: 'talents', who: [ENGINEER as PlayerId], all: false })
    same('with no talents, the Engineer still has its first', world.players.get(ENGINEER as PlayerId)!.picks, ['woodAndStone'])
  },

  'an Engineer that is AI, with no gold, trains another when it has lost all its Builders': () => {
    const setup = both(true).map((it) => ({ ...it, lean: it.role! }))
    const world = createWorld(6, setup)
    const match = withComputers(matchFrom(world), setup, 'normal', 5)
    const builders = () => [...world.entities.values()].filter((it) => it.kind === 'builder' && it.owner === ENGINEER)
    for (const { id } of builders()) world.entities.delete(id)
    world.players.get(ENGINEER as PlayerId)!.gold = 0
    for (let i = 0; i < ticks(20); i++) match.tick()
    check('back', builders().length > 0)
  },

  'dev mode gives nobody a Champion but a Hero': () => {
    const world = createWorld(5, both())
    const match = steady(world)
    match.dev.act(HERO as PlayerId, { type: 'bring', who: [HERO, ARMY, ENGINEER] as PlayerId[], to: { x: 700, y: 700 } })
    same('only the Hero', [HERO, ARMY, ENGINEER].map((by) => world.players.get(by as PlayerId)!.champion !== null), [true, false, false])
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
      check(`${team}: a base`, own(2, (kind) => ['miniCore', 'collector', 'refiner'].includes(kind)) >= 3)
      const players = views[0]!.players.filter((player) => player.team === team)
      players.forEach(({ role, picks }) => check(`${role} buys its own talents: ${picks}`, picks.length > 0 && picks.every((talent) => whyNotYours(role, { type: 'talent', talent }) === null)))
      check('Towers', own(2, (kind) => kind === 'tower') > 0)
      same('no Champion but the Hero’s', views[0]!.entities.filter((it) => it.team === team && it.owner !== team * 3 && kindOf(it.kind).shape === 'body' && bodyOf(it.kind as BodyKind).role === 'champion').length, 0)
      check(`${team}: an army`, own(1, (kind) => ['grunt', 'archer', 'giant', 'outrider', 'shieldbearer', 'healer', 'catapult'].includes(kind)) > 0 || views[1]!.you.population > 0)
      check('only the Army has Units', views[1]!.entities.every((it) => it.team !== team || it.owner === null || !['grunt', 'archer', 'giant'].includes(it.kind) || it.owner === team * 3 + 1))
    }
  },
}

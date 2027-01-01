// Dev mode: what its panel can do, that one match's never reaches another, and that nobody can hold up the server with it.

import { readdirSync } from 'node:fs'
import { effectTexts, gainText } from '../src/client/gear-pictures.ts'
import { stepped } from '../src/client/dev-panel.ts'
import { allowed, CONTENT, findNumbers, GAME_NUMBERS, NOT_TUNED, numberAt, numbersAsText, withNumbers } from '../src/dev-numbers.ts'
import type { DevAct } from '../src/dev-messages.ts'
import { landOf } from '../src/sim/shared/land.ts'
import { withComputers } from '../src/ai/computers.ts'
import { MOST_BODIES } from '../src/server/dev/acts.ts'
import { devMatch } from '../src/server/dev/match.ts'
import { startMatch } from '../src/server/matches.ts'
import { TEAMS, ticks, type PlayerId, type Point } from '../src/sim/basics.ts'
import { HEROES, isHero } from '../src/sim/content/heroes.ts'
import { FIND_HOLDS } from '../src/sim/content/finds.ts'
import { GOODS } from '../src/sim/content/items.ts'
import { BODY_KINDS, bodyOf, BUILDING_KINDS, buildingOf, type Kind } from '../src/sim/content/kinds.ts'
import { GEAR, GEAR_ABILITIES, GEAR_IDS, SHOP, type GearId } from '../src/sim/content/gear.ts'
import { MOST_UPGRADES, UNIT_KINDS, type UnitKind } from '../src/sim/content/upgrades.ts'
import { saysOf, upgradesOf } from '../src/sim/shared/upgrades.ts'
import { effectOf } from '../src/sim/shared/gear.ts'
import { rulesFor } from '../src/sim/shared/shop.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { centreOf } from '../src/sim/shared/tiles.ts'
import { teamLevelOf } from '../src/sim/systems/stats.ts'
import { matchFrom, type Match } from '../src/sim/match.ts'
import { addBody, createWorld, type World } from '../src/sim/world.ts'
import { champion, check, near, openWorld, person, put, same, startServer, steady, type Scenarios } from './harness.ts'

const ME = 0 as PlayerId
const FOE = 1 as PlayerId
const SPOT: Point = { x: 1200, y: 800 }

function playing(world: World = openWorld()) {
  const match = steady(world)
  const act = (it: DevAct) => {
    const answer = match.dev.act(ME, it)
    if (match.dev.busy()) match.tick() // with the clock stopped, all of it at once
    return answer
  }
  return {
    world, match, act,
    run: (seconds: number): void => { for (let i = 0; i < ticks(seconds); i++) match.tick() },
    of: (kind: Kind, team: number | null = 0) => [...world.entities.values()].filter((it) => it.kind === kind && it.team === team),
    ok: (it: DevAct): void => same(JSON.stringify(it), act(it).why, null),
  }
}

export const dev: Scenarios = {
  'every number in the content files can be found, but for the files left out on purpose': () => {
    const files = readdirSync(new URL('../src/sim/content/', import.meta.url))
    same('files', files.filter((file) => !(file in CONTENT) && !NOT_TUNED.includes(file)), [])
    for (const path of ['BODIES.grunt.health', 'BUILDINGS.tower.attack.damage', 'GEAR.sharpEdge.gains.damage', 'GEAR_ABILITIES.stepJump.cooldown', 'WAVES.every', 'RELICS.opens', 'GEAR.weakRelic.sells', 'SHOP.sellsFor', 'TIERS.top.goods.steel', 'MOST_GAIN.sooner', 'FORMATIONS.tight.effects.takesClose', 'FORMING.needs'])
      check(path, numberAt(path) !== undefined)
    for (const it of GAME_NUMBERS) same(`${it.path} may stay as it is`, allowed(it, it.usual), it.usual)
    same('paths', new Set(GAME_NUMBERS.map(({ path }) => path)).size, GAME_NUMBERS.length)
  },

  'part of a name finds a number': () => {
    same('grunt hea', findNumbers('grunt hea')[0]?.path, 'BODIES.grunt.health')
    same('sharp dam', findNumbers('sharp dam')[0]?.path, 'GEAR.sharpEdge.gains.damage')
    same('tight form', findNumbers('tight form').every(({ path }) => path.startsWith('FORMATIONS.tight.')), true)
    same('nothing typed', findNumbers('  '), [])
  },

  'a changed number counts at once, and only in its own match': () => {
    const usual = bodyOf('grunt').health
    const one = playing()
    const other = playing()
    one.act({ type: 'add', kind: 'grunt', who: [ME], to: SPOT, count: 1, dir: 0 })
    other.act({ type: 'add', kind: 'grunt', who: [ME], to: SPOT, count: 1, dir: 0 })
    one.act({ type: 'numbers', to: [{ path: 'BODIES.grunt.health', value: usual * 2 }] })
    same('one standing', one.of('grunt')[0]!.maxHealth, usual * 2)
    same('the other match', other.of('grunt')[0]!.maxHealth, usual)
    one.run(1)
    other.run(1)
    one.act({ type: 'add', kind: 'grunt', who: [ME], to: SPOT, count: 1, dir: 0 })
    same('a new one', one.of('grunt')[1]!.maxHealth, usual * 2)
    same('the rules between ticks', bodyOf('grunt').health, usual)
    same('listed', one.match.dev.state(ME)!.numbers, { 'BODIES.grunt.health': usual * 2 })
    check('to paste', numbersAsText({ 'BODIES.grunt.health': usual * 2 }).includes(`${usual} -> ${usual * 2}  (BODIES.grunt.health in src/sim/content/kinds.ts)`))
    one.act({ type: 'numbers', to: [{ path: 'BODIES.grunt.health', value: null }] })
    same('put back', [one.of('grunt')[0]!.maxHealth, one.match.dev.state(ME)!.numbers], [usual, {}])
  },

  'numbers are put back even when something fails while they are in place': () => {
    const usual = TUNING.xp.eachItem
    try {
      withNumbers({ 'TUNING.xp.eachItem': 50 }, () => { throw new Error('on purpose') })
    } catch { /* as it should */ }
    same('put back', TUNING.xp.eachItem, usual)
  },

  'a number that would break the match is brought inside its limits': () => {
    const it = playing()
    it.act({ type: 'numbers', to: [{ path: 'BODIES.grunt.health', value: -5 }, { path: 'TUNING.maxTeamSize', value: 9 }, { path: 'BODIES.__proto__.x', value: 9 }, { path: 'WAVES.every', value: 0 }] })
    same('taken', it.match.dev.state(ME)!.numbers, { 'BODIES.grunt.health': 1, 'WAVES.every': 5 })
  },

  'any Unit or monster can be added where you point, for either Team': () => {
    const it = playing()
    for (const kind of BODY_KINDS) {
      const { role } = bodyOf(kind)
      if (role === 'champion') continue
      const team = role === 'monster' ? null : 1
      it.ok({ type: 'add', kind, who: [FOE], to: SPOT, count: 3, dir: 0 })
      same(kind, it.of(kind, team).length, kind === 'bigMonster' ? 1 : 3)
      for (const thing of it.of(kind, team)) check(`${kind} is where you pointed`, Math.hypot(thing.x - SPOT.x, thing.y - SPOT.y) < 120)
    }
    it.run(5)
  },

  'any building can be added, finished, where it could stand': () => {
    for (const kind of BUILDING_KINDS) {
      if (kind === 'core') continue
      const it = playing()
      const { on, beside, size } = buildingOf(kind)
      const first = { x: 30, y: 20 }
      it.world.map.nodes = on ? [{ kind: on, contested: false, ...first, w: 4, h: 3 }] : beside ? [{ kind: beside, contested: false, x: first.x + size, y: first.y, w: 4, h: 3 }] : []
      it.world.map.rocks = [] // so that the map is surveyed again
      const to = centreOf(it.world.map, kind, first)
      it.ok({ type: 'add', kind, who: [FOE], to, count: 1, dir: 0 })
      same(kind, it.of(kind, 1).map((thing) => thing.shape === 'building' && [thing.built, thing.x, thing.y]), [[1, to.x, to.y]])
      if (!buildingOf(kind).flat) check('not on top of another', it.act({ type: 'add', kind, who: [ME], to, count: 1, dir: 0 }).why !== null)
      it.run(1)
    }
  },

  'gold, goods, points, Levels, talents and items are given, and taken back': () => {
    const it = playing()
    const me = it.world.players.get(ME)!
    const team = it.world.teams[0]
    const who = [ME]
    const gold = me.gold
    it.ok({ type: 'gold', who, more: 500 })
    same('gold', me.gold, gold + 500)
    it.ok({ type: 'goods', who, full: true })
    check('goods', GOODS.every((good) => team.goods[good] === TUNING.room.base))
    const health = champion(it.world, 0).maxHealth
    it.ok({ type: 'level', who, level: 10 })
    same('Level and points', [me.level, me.points], [10, 10])
    check('it grew', champion(it.world, 0).maxHealth > health)
    it.ok({ type: 'teamLevel', who, level: 3 })
    same('Team level', teamLevelOf(team), 3)
    it.ok({ type: 'talents', who, all: true })
    check('E and R', me.abilities.e !== null && me.abilities.r !== null)
    const { e } = me.abilities
    it.ok({ type: 'swap', who, slot: 'e' })
    check('the other E', me.abilities.e !== null && me.abilities.e !== e)
    it.run(1)
    it.ok({ type: 'talents', who, all: false })
    same('none, and the points back', [me.picks, me.points, me.abilities.e], [[], 10, null])
    same('the other Team', it.world.players.get(FOE)!.level, 1)
  },

  'every item is given in a click, taken away in another, and one too many goes in place of the last': () => {
    const it = playing()
    const me = it.world.players.get(ME)!
    const held = (): GearId[] => me.gear.map((has) => has.gear)
    const give = (gear: GearId): void => it.ok({ type: 'gear', who: [ME], gear })
    const usual = champion(it.world, 0).maxHealth
    for (const gear of GEAR_IDS) {
      const { most } = rulesFor(gear)
      for (let i = 0; i < most; i++) give(gear)
      same(gear, held(), Array(most).fill(gear))
      check('its health', (champion(it.world, 0).maxHealth > usual) === (GEAR[gear].gains.health !== undefined))
      give(gear)
      same(`${gear} taken away`, [held(), champion(it.world, 0).maxHealth], [[], usual])
    }
    const five: GearId[] = ['redGrip', 'twinBlade', 'guardPlate', 'stepBoots', 'emberShell']
    five.forEach(give)
    same('no more than fit', held().length, SHOP.holds)
    same('the last gave way', held(), [...five.slice(0, SHOP.holds - 1), 'emberShell'])
    it.ok({ type: 'dropGear', who: [ME], at: 1 })
    same('one place emptied', held(), ['redGrip', 'guardPlate', 'emberShell'])
    it.ok({ type: 'dropGear', who: [ME], at: null })
    same('all of them', held(), [])
    same('the other Team', it.world.players.get(FOE)!.gear, [])
  },

  'an upgrade for any kind of Unit is given and taken back in a click, without a Forge': () => {
    const it = playing()
    const me = it.world.players.get(ME)!
    const grunt = addBody(it.world, 'grunt', 0, ME, SPOT)
    const usual = grunt.maxHealth
    const give = (kind: UnitKind | null, take = false): void => it.ok({ type: 'upgrade', who: [ME], kind, take })
    for (let i = 0; i < MOST_UPGRADES + 1; i++) give('grunt')
    same('no more than there are', me.upgrades, { grunt: MOST_UPGRADES })
    check('it works', grunt.maxHealth > usual)
    for (let i = 0; i < MOST_UPGRADES + 1; i++) give('grunt', true)
    same('all back', [me.upgrades.grunt, grunt.maxHealth], [0, usual])
    give(null)
    same('one for every kind', UNIT_KINDS.map((kind) => me.upgrades[kind]), UNIT_KINDS.map(() => 1))
    same('the other Team', it.world.players.get(FOE)!.upgrades, {})
  },

  "every number of an upgrade can be found and changed, and it's felt and said at once": () => {
    for (const kind of UNIT_KINDS) for (let i = 0; i < MOST_UPGRADES; i++) check(`${kind} ${i}`, GAME_NUMBERS.some((it) => it.kind === kind && it.path.startsWith(`UPGRADES.${kind}.${i}.does.`)))
    check('by name', findNumbers('grunt upgrade').some(({ path }) => path === 'UPGRADES.grunt.0.does.damage'))
    withNumbers({ 'UPGRADES.grunt.0.does.damage': 0.5 }, () => same('said', saysOf('grunt', upgradesOf('grunt')[0]!), 'Grunts hit 50% harder'))
  },

  'a Relic goes on the ground where you point, and the strong one into a Core and out of it': () => {
    const it = playing()
    it.ok({ type: 'relic', kind: 'weak', to: SPOT })
    it.ok({ type: 'relic', kind: 'strong', to: { x: SPOT.x + 80, y: SPOT.y } })
    same('there', it.world.relics.map(({ kind, x, y, guarded }) => [kind, x, y, guarded]), [['weak', SPOT.x, SPOT.y, false], ['strong', SPOT.x + 80, SPOT.y, false]])
    it.ok({ type: 'coreRelic', who: [FOE], has: true })
    it.ok({ type: 'coreRelic', who: [FOE], has: true })
    same("in the other Team's Core", [it.world.teams[0].relics, it.world.teams[1].relics], [0, 1])
    it.ok({ type: 'coreRelic', who: [FOE], has: false })
    same('and out', it.world.teams[1].relics, 0)
  },

  'a find goes on the ground where you point, and the big one lands when called': () => {
    const it = playing()
    for (const holds of FIND_HOLDS) it.ok({ type: 'find', holds, to: SPOT })
    same('there', it.world.finds.map(({ holds, x, y, big }) => [holds, x, y, big]), FIND_HOLDS.map((holds) => [holds, SPOT.x, SPOT.y, false]))
    it.ok({ type: 'bigFind' })
    it.run(0.1)
    same('and the big one', it.world.finds.filter(({ big }) => big).length, 1)
  },

  "every number of every item can be found by the item's name, and changed": () => {
    const paths = new Set(GAME_NUMBERS.map(({ path }) => path))
    const numbersIn = (value: object, path: string): string[] => Object.entries(value).flatMap(([key, it]) =>
      (typeof it === 'number' ? [`${path}.${key}`] : typeof it === 'object' && it ? numbersIn(it, `${path}.${key}`) : []))
    for (const gear of GEAR_IDS) {
      const { name, button } = GEAR[gear]
      const all = numbersIn(GEAR[gear], `GEAR.${gear}`)
      if (button) all.push(...numbersIn(GEAR_ABILITIES[button.ability], `GEAR_ABILITIES.${button.ability}`))
      check(gear, all.length > 1)
      const found = findNumbers(name).map(({ path }) => path)
      same(`${name}: listed`, all.filter((path) => !paths.has(path)), [])
      same(`${name}: found by name`, all.filter((path) => !found.includes(path)), [])
      for (const path of all) {
        const it = numberAt(path)!
        const text = numbersAsText({ [path]: stepped(it, it.usual, 1) })
        check(`${path} is copied with its item and file`, text.includes(name) && text.includes(`${path} in src/sim/content/gear.ts`))
      }
    }
  },

  "a changed item counts at once: in the Shop's words, in its Champion and in a fight": () => {
    const it = playing()
    const me = it.world.players.get(ME)!
    it.ok({ type: 'gear', who: [ME], gear: 'thickCoat' })
    const before = champion(it.world, 0).maxHealth
    it.act({ type: 'numbers', to: [{ path: 'GEAR.thickCoat.gains.health', value: 1 }, { path: 'GEAR.redGrip.effects.leech.share', value: 0.5 }] })
    check('health', champion(it.world, 0).maxHealth > before * 1.5)
    withNumbers(it.match.dev.state(ME)!.numbers, () => {
      same('words', gainText('thickCoat'), '+100% health')
      check('effect', effectTexts('redGrip').some((text) => text.includes('50%')))
    })
    // resting heals as well, so what the change adds is the difference
    const fight = (share: number) => {
      const other = playing()
      other.ok({ type: 'gear', who: [ME], gear: 'redGrip' })
      other.act({ type: 'numbers', to: [{ path: 'GEAR.redGrip.effects.leech.share', value: share }] })
      other.act({ type: 'practice', target: 'champion' })
      const [mine, foe] = [champion(other.world, 0), champion(other.world, 1)]
      put(mine, { x: foe.x - 60, y: foe.y })
      mine.health = 1
      other.match.send(ME, { type: 'attack', target: foe.id })
      other.run(3)
      return other.match.dev.state(ME)!.meter.total
    }
    const [none, half] = [fight(0), fight(0.5)]
    same('as much damage', half.champion, none.champion)
    near('half of it healed', half.healed - none.healed, half.champion / 2, 2)
    it.ok({ type: 'gear', who: [ME], gear: 'redGrip' })
    same('put back', effectOf(me.gear, 'leech')!.share, 0.12)
  },

  'a Champion can be another hero, and come here at once, even while it is down': () => {
    const it = playing()
    for (const hero of HEROES) {
      it.ok({ type: 'hero', who: [ME], hero })
      same('kind', champion(it.world, 0).kind, hero)
      it.ok({ type: 'talents', who: [ME], all: true })
      it.run(0.5)
    }
    it.ok({ type: 'picked', how: 'kill', ids: [champion(it.world, 0).id] })
    check('down', it.world.players.get(ME)!.respawnAt !== null)
    it.ok({ type: 'bring', who: [ME], to: SPOT })
    near('here', Math.hypot(champion(it.world, 0).x - SPOT.x, champion(it.world, 0).y - SPOT.y), 0, 5)
    same('back', it.world.players.get(ME)!.respawnAt, null)
  },

  "whatever's picked is healed, hurt, killed or removed, and nobody is paid": () => {
    const it = playing()
    it.act({ type: 'add', kind: 'giant', who: [FOE], to: SPOT, count: 1, dir: 0 })
    const giant = it.of('giant', 1)[0]!
    const ids = [giant.id]
    const before = it.world.players.get(ME)!.gold
    it.ok({ type: 'picked', how: 'hurt', ids })
    near('hurt', giant.health, giant.maxHealth * 0.75, 0.01)
    for (let i = 0; i < 9; i++) it.act({ type: 'picked', how: 'hurt', ids })
    check('hurting never kills', it.of('giant', 1).length === 1 && giant.health > 0)
    it.ok({ type: 'picked', how: 'heal', ids })
    same('healed', giant.health, giant.maxHealth)
    it.ok({ type: 'picked', how: 'kill', ids })
    same('killed', it.of('giant', 1), [])
    same('gold', it.world.players.get(ME)!.gold, before)
    const core = it.world.teams[1].core
    check('a Core stays', it.act({ type: 'picked', how: 'remove', ids: [core] }).why !== null && it.world.entities.has(core))
    it.act({ type: 'add', kind: 'bigMonster', who: [], to: SPOT, count: 1, dir: 0 })
    it.act({ type: 'picked', how: 'remove', ids: [it.world.bigMonster.id!] })
    same('the big monster can come back', it.world.bigMonster.id, null)
    it.run(1)
  },

  'a wave and the big monster come when asked': () => {
    const it = playing()
    it.ok({ type: 'wave' })
    it.ok({ type: 'bigMonster' })
    it.match.tick()
    same('waves sent', it.world.waves.sent, 1)
    same('big monster', it.of('bigMonster', null).length, 1)
  },

  'Units it adds come in the formation the army is in': () => {
    const it = playing()
    it.act({ type: 'add', kind: 'grunt', who: [ME], to: SPOT, count: 2, dir: 0 })
    for (const unit of it.of('grunt')) if (unit.shape === 'body') unit.formation = 'tight'
    it.act({ type: 'add', kind: 'archer', who: [ME], to: SPOT, count: 6, dir: 0 })
    same('Tight', it.of('archer').map((unit) => unit.shape === 'body' && unit.formation), Array(6).fill('tight'))
  },

  'the whole map is in sight for one Team, explored too, until it is turned off': () => {
    const it = playing()
    const seen = (): number => it.match.view(ME).visible.length
    const usual = seen()
    const tiles = it.world.map.width * it.world.map.height
    it.ok({ type: 'sight', all: true })
    it.run(1)
    same('in sight', [seen(), it.match.view(ME).explored.length], [tiles, tiles])
    same('and all that lies on the ground', it.match.view(ME).land.length, landOf(it.world.map).length)
    check("the other Team's too", it.match.view(ME).entities.some((thing) => thing.id === champion(it.world, 1).id))
    check('and the other Team sees what it did', it.match.view(FOE).visible.length < tiles)
    it.ok({ type: 'sight', all: false })
    it.run(1)
    same('back', seen(), usual)
  },

  'speed is times the usual, and computer players can be frozen': () => {
    const it = playing()
    it.ok({ type: 'speed', speed: 4 })
    it.run(1)
    same('ticks', it.world.tick, 120)
    it.ok({ type: 'speed', speed: 0.25 })
    it.run(4)
    same('ticks', it.world.tick, 150)
    const match = startMatch(3, 4, [person(0), { ...person(1), ai: true }], { test: 'off', difficulty: 'normal', roles: false })
    match.dev.act(ME, { type: 'sight', all: true })
    // Builders go on by themselves, and what's trained walks out: only what's sent stops
    const theirs = () => match.view(ME).entities.filter((thing) => thing.team === 1 && isHero(thing.kind)).map(({ id, x, y }) => [id, x, y])
    for (let i = 0; i < 90; i++) match.tick()
    match.dev.act(ME, { type: 'freeze', frozen: true })
    for (let i = 0; i < 30; i++) match.tick()
    const stood = theirs()
    for (let i = 0; i < 150; i++) match.tick()
    same('stood still', theirs(), stood)
    match.dev.act(ME, { type: 'freeze', frozen: false })
    for (let i = 0; i < 600; i++) match.tick()
    check('playing again', JSON.stringify(theirs()) !== JSON.stringify(stood))
  },

  'abilities never wait and gold never runs out, until turned off': () => {
    const it = playing()
    const me = it.world.players.get(ME)!
    const had = [me.gold, { ...it.world.teams[0].goods }]
    it.ok({ type: 'quick', who: [ME], on: true })
    it.ok({ type: 'free', who: [ME], on: true })
    const core = it.world.entities.get(it.world.teams[0].core)!
    put(champion(it.world, 0), { x: core.x + 130, y: core.y })
    it.match.send(ME, { type: 'cast', slot: 'q', to: SPOT })
    it.match.send(ME, { type: 'buyGear', gear: 'sharpEdge' })
    it.match.tick()
    same('ready again', me.ready.q, 0)
    same('bought', me.gear.length, 1)
    check('still rich', me.gold > 10_000)
    it.ok({ type: 'quick', who: [ME], on: false })
    it.ok({ type: 'free', who: [ME], on: false })
    same('what they had', [me.gold, it.world.teams[0].goods], had)
    it.match.send(ME, { type: 'cast', slot: 'q', to: SPOT })
    it.match.tick()
    check('waiting', me.ready.q > it.world.tick)
    it.ok({ type: 'ready', who: [ME] })
    same('ready', me.ready.q, 0)
  },

  "Gear's own waits end too: its jump, and its barrier when low": () => {
    const it = playing()
    const me = it.world.players.get(ME)!
    for (const gear of ['stepBoots', 'guardPlate'] as const) it.ok({ type: 'gear', who: [ME], gear })
    const jump = (): void => {
      it.match.send(ME, { type: 'pressGear', button: 'jump', to: SPOT })
      it.run(0.5)
    }
    jump()
    check('waiting', me.gearReady.jump! > it.world.tick)
    me.gearReady.guard = it.world.tick + ticks(30)
    it.ok({ type: 'ready', who: [ME] })
    same('ready', me.gearReady, {})
    it.ok({ type: 'quick', who: [ME], on: true })
    const from = champion(it.world, 0).x
    jump()
    check('jumped', champion(it.world, 0).x > from + 50)
    same('and ready again', me.gearReady, {})
  },

  'practice targets stand still, never hit back, and are whole again once left alone': () => {
    const it = playing()
    put(champion(it.world, 0), SPOT)
    for (const target of ['champion', 'crowd', 'siege'] as const) it.ok({ type: 'practice', target })
    same('there', [it.of('grunt', 1).length, it.of('catapult', 1).length, it.match.dev.state(ME)!.targets], [12, 1, 14])
    const foe = champion(it.world, 1)
    const at = { x: foe.x, y: foe.y }
    const mine = champion(it.world, 0)
    put(mine, { x: foe.x - 60, y: foe.y })
    it.match.send(ME, { type: 'attack', target: foe.id })
    it.run(3)
    check('hurt', foe.health < foe.maxHealth)
    check('nobody hit back', mine.health === mine.maxHealth)
    near('still there', Math.hypot(foe.x - at.x, foe.y - at.y), 0, 5)
    it.match.send(ME, { type: 'move', to: { x: at.x - 700, y: at.y } })
    it.run(7)
    same('whole again', foe.health, foe.maxHealth)
    it.ok({ type: 'practice', target: null })
    same('gone', [it.of('grunt', 1).length, it.match.dev.state(ME)!.targets], [0, 0])
    check('and the Champion went home', Math.hypot(foe.x - at.x, foe.y - at.y) > 300)
  },

  'the meter counts the damage really done, whose it was, and health got back': () => {
    const it = playing()
    it.act({ type: 'practice', target: 'champion' })
    const foe = champion(it.world, 1)
    const mine = champion(it.world, 0)
    put(mine, { x: foe.x - 60, y: foe.y })
    foe.maxHealth = foe.health = 5000
    it.match.send(ME, { type: 'attack', target: foe.id })
    it.run(3)
    const { total, rate } = it.match.dev.state(ME)!.meter
    near('all it lost', total.champion, 5000 - foe.health, 1)
    check('each second', rate.champion > 0 && total.units === 0)
    same('not theirs', it.match.dev.state(FOE)!.meter.total.champion, 0)
    near('what they took', it.match.dev.state(FOE)!.meter.total.taken, total.champion, 1)
    it.act({ type: 'clearMeter' })
    same('cleared', it.match.dev.state(ME)!.meter.total.champion, 0)
  },

  'two mixed armies stand face to face, and fight when told': () => {
    const it = playing()
    const { look } = it.act({ type: 'setup', setup: 'armies' })
    const armies = () => TEAMS.map((team) => [...it.world.entities.values()].filter((thing) => thing.team === team && thing.shape === 'body' && bodyOf(thing.kind).role === 'army').length)
    const [mine, theirs] = armies()
    check('as many each', mine === theirs && mine! > 20)
    check('where to look', look !== undefined)
    it.run(5)
    same('nobody has died', armies(), [mine, theirs])
    it.act({ type: 'attack', who: [FOE] })
    it.run(12)
    check('they fought', armies().some((left) => left < mine!))
  },

  'a big base comes with its factories running': () => {
    const it = playing(startWorld())
    it.act({ type: 'setup', setup: 'base' })
    const made = it.world.players.get(ME)!.stats.made
    check('it makes things', made > 0)
    for (const kind of ['quarry', 'masonry', 'lumberCamp', 'sawmill', 'smelter', 'tower', 'barracks', 'wall', 'house'] as const) check(kind, it.of(kind).length > 0)
    it.run(20)
    check('and goes on', it.world.players.get(ME)!.stats.made > made)
    same('talents are as they were', it.world.players.get(ME)!.picks, [])
    const { width, height } = it.world.map
    check('and most of the map is still black', it.match.view(ME).explored.length < (width * height) / 2)
  },

  'a late match has bases, Levels and armies on both sides, and can be played on': () => {
    const it = playing(startWorld())
    it.act({ type: 'setup', setup: 'late' })
    check('twenty minutes in', it.world.tick >= ticks(20 * 60))
    for (const player of it.world.players.values()) check('Level, talents and items', player.level > 9 && player.picks.length > 8 && player.gear.length > 0)
    for (const team of TEAMS) check('base and army', it.of('smelter', team).length > 0 && it.of('trebuchet', team).length > 0)
    it.run(20)
  },

  'the panel works while paused, and after coming back': () => {
    const game = startServer()
    const me = game.connect('Me', 0)
    me.say({ type: 'start' })
    me.say({ type: 'pause', paused: true })
    const sent = me.wire.length
    me.say({ type: 'dev', act: { type: 'gold', who: [ME], more: 500 } })
    game.update()
    check('told while paused', me.wire.length > sent && me.view.you.gold >= 700)
    me.say({ type: 'dev', act: { type: 'freeze', frozen: true } })
    me.leave()
    const again = game.connect('Me', 0)
    check('told what is on', again.wire.some((text) => text.includes('"frozen":true')))
  },

  '− and + always change a number, by a little': () => {
    for (const it of GAME_NUMBERS) for (const by of [1, -1] as const) {
      const next = stepped(it, it.usual, by)
      check(`${it.path} by ${by}`, Math.sign(next - it.usual) === by && Math.abs(next - it.usual) <= Math.max(1, Math.abs(it.usual) * 0.51))
    }
  },

  'the page forgets dev mode when the match is over': () => {
    const game = startServer()
    const me = game.connect('Me', 0)
    me.say({ type: 'start' })
    same('nothing until it is used', me.state.dev, null)
    me.say({ type: 'dev', act: { type: 'numbers', to: [{ path: 'BODIES.grunt.health', value: 999 }] } })
    check('on', me.state.dev !== null)
    me.say({ type: 'end' })
    same('off', me.state.dev, null)
    me.say({ type: 'start' })
    game.update()
    same('and off in the next', me.state.dev, null)
  },

  'anyone playing can use it, on either Team, and everyone hears who did last and what': () => {
    const game = startServer()
    const { blue, red } = game.duel()
    blue.say({ type: 'dev', act: { type: 'numbers', to: [{ path: 'BODIES.grunt.health', value: 999 }] } })
    game.update()
    for (const them of [blue, red]) {
      same('who and what', them.state.dev?.last, { by: 'Blue', what: 'changed Grunt: health' })
      same('the same numbers', them.state.dev?.numbers, { 'BODIES.grunt.health': 999 })
    }
    red.say({ type: 'dev', act: { type: 'add', kind: 'archer', who: [FOE], to: SPOT, count: 5, dir: 0 } })
    game.update()
    same('the last', blue.state.dev?.last, { by: 'Red', what: 'added 5 of: Archer' })
    red.leave()
    same('and after coming back', game.connect('Red', 1).state.dev?.last?.by, 'Red')
    // what it refused changed nothing
    blue.say({ type: 'dev', act: { type: 'add', kind: 'champion', who: [ME], to: SPOT, count: 1, dir: 0 } })
    same('refused', blue.state.dev?.last?.by, 'Red')
  },

  'someone without a seat, or in the lobby, gets nothing for asking and changes nothing': () => {
    const game = startServer()
    const early = game.connect('Early', 0)
    const before = early.wire.length
    early.say({ type: 'dev', act: { type: 'gold', who: [ME], more: 500 } })
    same('in the lobby', early.wire.length, before)
    early.leave()
    const other = startServer()
    const { blue, world } = other.duel()
    const watching = other.connect('Watching')
    const heard = watching.wire.length
    const { gold } = world.players.get(ME)!
    watching.say({ type: 'dev', act: { type: 'gold', who: [ME], more: 500 } })
    other.update()
    same('nothing heard', watching.wire.slice(heard).filter((text) => text.includes('"dev"')), [])
    check('nothing changed', world.players.get(ME)!.gold < gold + 100 && blue.state.dev === null)
  },

  "one match's numbers never reach another on the same server, whichever goes first": () => {
    const usual = bodyOf('grunt').health
    const play = (changed: boolean) => {
      const game = startServer((players) => createWorld(11, players))
      const start = (room: string) => {
        const people = [game.connect('Blue', 0, room, `blue-${room}`), game.connect('Red', 1, room, `red-${room}`)] as const
        people[0].say({ type: 'start' })
        return people
      }
      const [first, middle, last] = [start('first'), start('middle'), start('last')]
      if (changed) middle[0].say({ type: 'dev', act: { type: 'numbers', to: [
        { path: 'BODIES.grunt.health', value: 999 }, { path: 'BODIES.champion.speed', value: 400 }, { path: 'WAVES.every', value: 5 },
        { path: 'GEAR.sharpEdge.gains.damage', value: 5 }, { path: 'BUILDINGS.core.sight', value: 900 }] } })
      for (let i = 0; i < 200; i++) {
        if (i % 20 === 0) for (const room of [first, middle, last]) for (const them of room) them.say({ type: 'order', order: { type: 'move', to: { x: 900 + i * 3, y: 700 } } })
        game.update()
        same('between ticks', bodyOf('grunt').health, usual)
      }
      return {
        quiet: [...first, ...last].map((them) => them.wire),
        changed: middle[0].wire,
        grunts: game.worlds.map((world) => [...world.entities.values()].flatMap((it) => (it.kind === 'grunt' ? [it.maxHealth] : []))[0]),
      }
    }
    const [one, other] = [play(true), play(false)]
    check('the match itself is another one', JSON.stringify(one.changed) !== JSON.stringify(other.changed))
    same('what the other two rooms are sent', one.quiet, other.quiet)
    same('Grunts', one.grunts, [usual, 999, usual])
  },

  'a big set-up is said on every screen, done a slice at a time, and holds up nobody else': () => {
    let time = 0
    const match = (world: World) => devMatch(world, undefined, () => (time += 4)) // ms gone by each time it's looked at
    const game = startServer((players) => createWorld(7, players), null, match)
    const { blue, red, world } = game.duel()
    const other = game.connect('Other', 0, 'other')
    other.say({ type: 'start' })
    const elsewhere = game.worlds[1]!
    red.say({ type: 'pause', paused: true })
    blue.say({ type: 'dev', act: { type: 'setup', setup: 'late' } })
    const seen = red.view.entities.map(({ id }) => id)
    game.update()
    for (const them of [blue, red]) same('said', [them.state.dev?.busy, them.state.dev?.last], ['a late match', { by: 'Blue', what: 'set up a late match' }])
    const buildings = (): number => [...world.entities.values()].filter((it) => it.shape === 'building').length
    let updates = 1
    for (; blue.state.dev?.busy && updates < 3000; updates++) {
      same('nothing of it is shown yet', red.view.entities.map(({ id }) => id), seen)
      red.say({ type: 'dev', act: { type: 'clear', what: 'units' } })
      game.update()
    }
    check('in many slices', updates > 20 && updates < 3000)
    same('the other match missed nothing', elsewhere.tick, updates * 3)
    check('done, though it is paused', buildings() > 20 && red.view.entities.length > seen.length)
    const at = world.tick
    game.update()
    same('and still paused', world.tick, at)
  },

  'a match that takes too long slows down by itself': () => {
    let time = 0
    let slow = 0
    const world = openWorld()
    const match = devMatch(world, (inner) => ({ ...inner, tick() { inner.tick(); time += slow } }), () => time)
    match.dev.act(ME, { type: 'speed', speed: 8 })
    slow = 1
    for (let i = 0; i < 10; i++) match.tick()
    same('fast enough', world.tick, 80)
    slow = 200
    for (let i = 0; i < 100; i++) match.tick()
    check('a tick now and then', world.tick - 80 >= 9 && world.tick - 80 <= 12)
    check('and it can always be changed back', match.dev.act(ME, { type: 'speed', speed: 1 }).why === null)
    slow = 3000
    for (let i = 0; i < 11; i++) match.tick()
    check('but takes nothing on while far behind', match.dev.act(ME, { type: 'wave' }).why !== null)
  },

  'nobody can fill the map without end, or ask without end': () => {
    const it = playing()
    let why: string | null = null
    for (let i = 0; i < 20 && !why; i++) why = it.act({ type: 'add', kind: 'grunt', who: [ME], to: SPOT, count: 60, dir: 0 }).why
    check('full', why !== null && [...it.world.entities.values()].filter((thing) => thing.shape === 'body').length <= MOST_BODIES)
    const game = startServer()
    const { blue, red, world } = game.duel()
    const { gold } = world.players.get(ME)!
    for (let i = 0; i < 100; i++) blue.say({ type: 'dev', act: { type: 'gold', who: [ME], more: 1 } })
    const given = world.players.get(ME)!.gold - gold
    check('some of them', given >= 10 && given <= 30)
    red.say({ type: 'dev', act: { type: 'gold', who: [ME], more: 1 } })
    same('nobody else waits for it', world.players.get(ME)!.gold - gold, given + 1)
    game.run(60)
    blue.say({ type: 'dev', act: { type: 'gold', who: [ME], more: 1 } })
    check('and only for a moment', world.players.get(ME)!.gold - gold >= given + 2)
  },

  'a match nobody uses it in goes just as one that never had it': () => {
    const setup = [person(0), { ...person(1), ai: true }]
    const withAi = (match: Match): Match => withComputers(match, setup, 'normal', 6)
    const [never, unused] = [withAi(matchFrom(createWorld(5, setup))), devMatch(createWorld(5, setup), withAi)]
    for (let i = 0; i < 900; i++) {
      never.tick()
      unused.tick()
    }
    for (const player of [ME, FOE]) {
      same(`View of ${player}`, unused.view(player), never.view(player))
      same('nothing to tell', unused.dev.state(player), null)
    }
  },
}

/** A real map: factories need something to dig. */
const startWorld = (): World => createWorld(7, [person(0), person(1)])

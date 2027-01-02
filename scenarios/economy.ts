// Gold, talents, what Levels give, gifts and training.

import type { TeamId } from '../src/sim/basics.ts'
import { abilitiesFor, HEROES } from '../src/sim/content/heroes.ts'
import { BODIES, BUILDINGS, TRAINABLE, type BodyKind } from '../src/sim/content/kinds.ts'
import { BRANCHES, stepsOf } from '../src/sim/content/talents.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { priceOf } from '../src/sim/shared/prices.ts'
import { giveXp, rewardKill, standingsOf } from '../src/sim/systems/rewards.ts'
import { damageOf, maxHealthOf, populationRoom, populationUsed, reachOf, refreshHealth, roomFor } from '../src/sim/systems/stats.ts'
import { addBody, type Building, type Entity, type Hit, type World } from '../src/sim/world.ts'
import { champion, check, near, person, same, type Scenarios } from './harness.ts'
import { BLUE, yard, type Yard } from './yard.ts'

const killed = (world: World, byKind: Hit['byKind'] = 'champion', player: Hit['player'] = BLUE): number => {
  const victim = addBody(world, 'beast', null, null, { x: 1600, y: 1000 })
  const before = [...world.players.values()].map((p) => p.gold)
  rewardKill(world, victim, { victim: victim.id, amount: 1, team: 0, player, by: victim.id, byKind })
  return world.players.get(BLUE)!.gold - before[0]!
}

const coreOf = (it: Yard, team: TeamId = 0): Building => it.world.entities.get(it.world.teams[team].core) as Building
const unitsOf = (it: Yard, kind: BodyKind): Entity[] => [...it.world.entities.values()].filter((e) => e.kind === kind)

export const economy: Scenarios = {
  'everyone starts with 260 gold, and a Team with stone, planks and a few made goods by its size': () => {
    const it = yard([person(0), person(0), person(0), person(1)])
    same('gold', it.player().gold, 260)
    same('three', it.world.teams[0].goods, { stone: 80, planks: 80, iron: 0, steel: 0, weapons: 16, plates: 12, parts: 12 })
    same('one', it.world.teams[1].goods, { stone: 40, planks: 40, iron: 0, steel: 0, weapons: 8, plates: 6, parts: 6 })
  },

  '0.9 gold a second, just for being there': () => {
    const it = yard()
    it.run(10)
    near('passive', it.player().gold, 269, 1e-6)
  },

  'a Collector on gold pays its owner in full and each teammate half, every 5 seconds': () => {
    const it = yard([person(0), person(0), person(0), person(1)])
    it.stand('gold', it.spot(1, 1))
    it.run(5)
    near('owner', it.player(0).stats.mined, 5, 1e-6)
    near('teammate', it.player(1).stats.mined, 2.5, 1e-6)
    near('nobody else', it.player(3).stats.mined, 0, 1e-6)
    near('10 XP, by the split', it.player(0).xp, 5 + 5 / 3, 1e-6)
  },

  'Deep mines pays 80% more': () => {
    const it = yard()
    it.stand('gold', it.spot(1, 1))
    it.learn(0, 'deepMines')
    it.run(5)
    near('gold', it.player().stats.mined, 9, 1e-6)
  },

  'kill gold is the one split': () => {
    const it = yard([person(0), person(0), person(1)])
    const all = BODIES.beast.value * 0.42
    near('killer', killed(it.world), all / 2 + all / 4, 1e-6)
  },

  "a Core's kill gold is all divided evenly": () => {
    const it = yard([person(0), person(0), person(1)])
    near('half each', killed(it.world, 'core', null), (BODIES.beast.value * 0.42) / 2, 1e-6)
  },

  'Spoils of war pays half as much again, for what their Units kill': () => {
    const it = yard()
    it.learn(0, 'spoils')
    const all = BODIES.beast.value * 0.42
    near('by a Unit', killed(it.world, 'grunt'), all * 1.5, 1e-6)
    near('not by the Champion', killed(it.world, 'champion'), all, 1e-6)
  },

  'the Team that is behind earns a third more from fighting': () => {
    const it = yard()
    it.world.teams[1].xp = 500
    const victim = addBody(it.world, 'grunt', 1, null, { x: 1600, y: 1000 })
    rewardKill(it.world, victim, { victim: victim.id, amount: 1, team: 0, player: BLUE, by: victim.id, byKind: 'champion' }, standingsOf(it.world))
    near('more', it.player().gold - 260, BODIES.grunt.value * 0.42 * 1.33, 1e-6)
  },

  'a gift loses 20%, however small': () => {
    const it = yard([person(0), person(0), person(1)])
    const before = [it.player(0).gold, it.player(1).gold]
    it.ask({ type: 'gift', player: it.player(1).id, gold: 1 })
    const passive = TUNING.income.passive / 30
    near('given', it.player(0).gold - before[0]!, -1 + passive, 1e-6)
    near('got', it.player(1).gold - before[1]!, 0.8 + passive, 1e-6)
  },

  'no gifts to the other Team': () => {
    const it = yard()
    it.ask({ type: 'gift', player: it.player(1).id, gold: 50 })
    check('kept', it.player().gold >= 260)
  },

  'you start with one point, and each Level gives another': () => {
    const it = yard()
    same('one', it.player().points, 1)
    giveXp(it.world, 0, BLUE, 870)
    same('two', it.player().points, 2)
  },

  'Steps are bought in order, and a choice is final': () => {
    const it = yard()
    it.player().points = 5
    check('not the second first', it.ask({ type: 'talent', talent: 'dash' }).length === 1)
    same('the first', it.ask({ type: 'talent', talent: 'brawler' }), [])
    same('the other is gone', it.ask({ type: 'talent', talent: 'duelist' }), ['You chose the other one in this match'])
    same('then the second', it.ask({ type: 'talent', talent: 'dash' }), [])
    same('points', it.player().points, 3)
  },

  'a talent costs its points': () => {
    const it = yard()
    it.player().picks = ['brawler', 'dash']
    same('two needed', it.ask({ type: 'talent', talent: 'earthquake' }), ['Earthquake needs 2 points'])
  },

  'the Branches cost 11, 12 and 10 points, whoever your hero is': () => {
    for (const hero of HEROES)
      same(hero, BRANCHES.map((branch) => stepsOf(hero, branch).reduce((sum, step) => sum + step.points, 0)), [11, 12, 10])
  },

  'E and R come from talents': () => {
    const it = yard()
    it.player().points = 9
    for (const talent of ['brawler', 'warCry', 'tripleBolt', 'rage'] as const) it.ask({ type: 'talent', talent })
    same('E and R', [it.player().abilities.e, it.player().abilities.r], ['warCry', 'rage'])
    same('none without', abilitiesFor('champion', [], null).r, null)
  },

  'Big crew and Thrifty bring Builders': () => {
    for (const [talent, expected] of [['bigCrew', 3], ['thrifty', 1]] as const) {
      const it = yard()
      it.learn(0, 'woodAndStone')
      it.ask({ type: 'talent', talent })
      same(talent, [...it.world.entities.values()].filter((e) => e.kind === 'builder').length, expected)
    }
  },

  'a Level gives a Champion 8% health and 7% damage': () => {
    const it = yard()
    giveXp(it.world, 0, BLUE, 870)
    const hero = champion(it.world, 0)
    near('health', hero.maxHealth, BODIES.champion.health * 1.08, 1e-6)
    near('and it has it', hero.health, BODIES.champion.health * 1.08, 1e-6)
    near('damage', damageOf(it.world, hero), 24 * 1.07, 1e-6)
  },

  'Brawler gives the Champion health': () => {
    const it = yard()
    const hero = champion(it.world, 0)
    it.learn(0, 'brawler')
    near('health', maxHealthOf(it.world, hero), BODIES.champion.health * 1.2, 1e-6)
  },

  'a Team level gives Units, buildings, population and a wider base': () => {
    const it = yard()
    const grunt = addBody(it.world, 'grunt', 0, BLUE, { x: 900, y: 900 })
    const house = it.stand('house', it.spot(1, 1))
    giveXp(it.world, 0, BLUE, 4000)
    near('Unit health', grunt.maxHealth, 105 * 1.25, 1e-6)
    near('Unit damage', damageOf(it.world, grunt), 8 * 1.1, 1e-6)
    near('building', house.maxHealth, BUILDINGS.house.health * 1.1, 1e-6)
    same('population', populationRoom(it.world, it.player()), 16 + 3 + 4)
    same('a base for every level', TUNING.building.aroundCore.length, TUNING.xp.teamLevels.length + 1)
    check('each wider', TUNING.building.aroundCore.every((radius, i, all) => i === 0 || radius > all[i - 1]!))
  },

  'Elite and Strong walls make their things stronger': () => {
    const it = yard()
    const grunt = addBody(it.world, 'grunt', 0, BLUE, { x: 900, y: 900 })
    const tower = it.stand('tower', it.spot(1, 1))
    it.learn(0, 'elite', 'strongWalls')
    refreshHealth(it.world)
    near('Unit', grunt.maxHealth, 105 * 1.3, 1e-6)
    near('Tower', tower.maxHealth, 620 * 1.5, 1e-6)
    near('Tower reach', reachOf(it.world, tower), 263 + 40, 1e-6)
    near('Tower damage', damageOf(it.world, tower), 20 * 1.6, 1e-6)
  },

  'a House gives 4 population, and 2 to each teammate': () => {
    const it = yard([person(0), person(0), person(1)])
    it.stand('house', it.spot(1, 1))
    same('owner', populationRoom(it.world, it.player(0)), 12)
    same('teammate', populationRoom(it.world, it.player(1)), 10)
  },

  'Mini-Core holds 150 more': () => {
    const it = yard()
    same('before', roomFor(it.world, it.world.teams[0]), 150)
    it.stand('miniCore', it.spot(1, 1))
    same('after', roomFor(it.world, it.world.teams[0]), 300)
  },

  'Thrifty, Master builder and Drill cut prices': () => {
    same('Thrifty', priceOf(['thrifty'], 'forge').gold, 83)
    same('Master builder', priceOf(['masterBuilder'], 'forge').gold, 77)
    same('Drill', priceOf(['drill'], 'grunt').gold, 28)
  },

  'a Mini-Core trains, and they walk to the Rally point': () => {
    const it = yard()
    const miniCore = it.stand('miniCore', it.spot(1, 0))
    const rally = { x: miniCore.x + 300, y: miniCore.y }
    it.ask({ type: 'rally', to: rally })
    same('ordered', it.ask({ type: 'train', kind: 'grunt', at: miniCore.id }), [])
    it.run(BODIES.grunt.time / TUNING.training.atMiniCore - 0.5)
    same('slower than at the Core', unitsOf(it, 'grunt').length, 0)
    it.run(0.6)
    const grunt = [...it.world.entities.values()].find((e) => e.kind === 'grunt')
    check('out', grunt !== undefined)
    it.run(6)
    check('at the Rally point', Math.hypot(grunt!.x - rally.x, grunt!.y - rally.y) < 90)
  },

  'training needs gold and room': () => {
    const it = yard()
    it.player().gold = 3
    same('gold', it.ask({ type: 'train', kind: 'grunt' }), ['Not enough gold: 35 needed'])
    it.player().gold = 1000
    for (let i = 0; i < 16; i++) it.ask({ type: 'train', kind: 'grunt' })
    check('room', it.ask({ type: 'train', kind: 'grunt' })[0]?.startsWith('No room') === true)
    check('something to train', TRAINABLE.length >= 2)
  },

  'five trains in one tick are five Units': () => {
    const it = yard()
    const miniCore = it.stand('miniCore', it.spot(1, 0))
    for (let i = 0; i < 5; i++) it.match.send(BLUE, { type: 'train', kind: 'grunt', at: miniCore.id })
    it.match.tick()
    same('queued', miniCore.jobs.length, 5)
  },

  'cancelling training gives it all back': () => {
    const it = yard()
    const miniCore = it.stand('miniCore', it.spot(1, 0))
    it.ask({ type: 'train', kind: 'grunt', at: miniCore.id })
    const before = it.player().gold
    it.ask({ type: 'untrain', from: miniCore.id, job: miniCore.jobs[0]!.id })
    near('back', it.player().gold - before, 35 + TUNING.income.passive / 30, 1e-6)
  },

  'Builders need the first Engineer talent': () => {
    const it = yard()
    same('at the Core', it.ask({ type: 'train', kind: 'builder' }), ['Builders need the first Engineer talent (Tab)'])
    it.stand('miniCore', it.spot(1, 0))
    same('with a Mini-Core', it.ask({ type: 'train', kind: 'builder' }), ['Builders need the first Engineer talent (Tab)'])
  },

  'Mass training trains two of a kind at once at the Core and no more at a Mini-Core, and Levies one for free': () => {
    const count = (place: 'core' | 'miniCore', ...talents: ('massTraining' | 'levies')[]): number => {
      const it = yard()
      const miniCore = it.stand('miniCore', it.spot(1, 0)).id
      const at = place === 'core' ? coreOf(it).id : miniCore
      it.learn(0, ...talents)
      if (!talents.includes('levies')) for (let i = 0; i < 3; i++) it.ask({ type: 'train', kind: 'grunt', at })
      it.run(talents.includes('levies') ? TUNING.training.levySeconds : BODIES.grunt.time / TUNING.training.atMiniCore + 0.2)
      return it.player().stats.trained
    }
    same('one at a time', count('core'), 1)
    same('two at once', count('core', 'massTraining'), 2)
    same('a Mini-Core is no quicker', count('miniCore', 'massTraining'), 1)
    same('a free one', count('core', 'levies'), 1)
  },

  'the Core trains from the start, with no Mini-Core, and they walk to the Rally point': () => {
    const it = yard()
    const core = coreOf(it)
    const rally = { x: core.x + 300, y: core.y + 60 }
    it.ask({ type: 'rally', to: rally })
    same('ordered', it.ask({ type: 'train', kind: 'grunt' }), [])
    same('at the Core', core.jobs.map((job) => job.kind), ['grunt'])
    it.run(BODIES.grunt.time)
    const [grunt] = unitsOf(it, 'grunt')
    same('its own', grunt?.owner, BLUE)
    it.run(6)
    check('at the Rally point', Math.hypot(grunt!.x - rally.x, grunt!.y - rally.y) < 90)
  },

  'the Core trains one of each kind at a time, and a second of a kind waits its turn': () => {
    const it = yard()
    const core = coreOf(it)
    for (const kind of ['grunt', 'grunt', 'archer'] as const) it.ask({ type: 'train', kind, at: core.id })
    it.run(3)
    const [first, second, archer] = core.jobs
    check('a Grunt and an Archer at once', first!.left < BODIES.grunt.time - 2.9 && archer!.left < BODIES.archer.time - 2.9)
    same('the second Grunt waits', second!.left, BODIES.grunt.time)
    same('as its Team is told', it.match.view(BLUE).entities.find((e) => e.id === core.id)!.inside!.jobs.map((job) => job.training), [true, false, true])
    it.run(BODIES.archer.time - 3)
    same('both out', [unitsOf(it, 'grunt').length, unitsOf(it, 'archer').length], [1, 1])
    check('then the second begins', core.jobs.length === 1 && core.jobs[0]!.left < BODIES.grunt.time)
    it.run(BODIES.grunt.time)
    same('and comes', unitsOf(it, 'grunt').length, 2)
  },

  "at the Core a teammate's Unit of the same kind waits its turn, and each goes to whoever ordered it": () => {
    const it = yard([person(0), person(0), person(1)])
    const core = coreOf(it)
    const rallies = [{ x: core.x + 300, y: core.y - 200 }, { x: core.x + 300, y: core.y + 200 }]
    for (const id of [0, 1]) {
      it.ask({ type: 'rally', to: rallies[id]! }, id)
      same('ordered', it.ask({ type: 'train', kind: 'grunt' }, id), [])
    }
    it.run(BODIES.grunt.time)
    same('the first alone', unitsOf(it, 'grunt').map((unit) => unit.owner), [0])
    it.run(BODIES.grunt.time)
    same('then the other', unitsOf(it, 'grunt').map((unit) => unit.owner), [0, 1])
    it.run(6)
    for (const unit of unitsOf(it, 'grunt')) check('at their own Rally point', Math.hypot(unit.x - rallies[unit.owner!]!.x, unit.y - rallies[unit.owner!]!.y) < 90)
  },

  "only whoever ordered a Unit can cancel it, and it's them who get the gold back": () => {
    const it = yard([person(0), person(0), person(1)])
    const core = coreOf(it)
    it.ask({ type: 'train', kind: 'grunt' }, 0)
    it.ask({ type: 'train', kind: 'grunt' }, 1)
    const [first, second] = core.jobs.map((job) => job.id)
    const before = [0, 1].map((id) => it.player(id).gold)
    it.ask({ type: 'untrain', from: core.id, job: first! }, 1)
    it.ask({ type: 'untrain', from: core.id, job: first! }, 2)
    same('still there', core.jobs.length, 2)
    it.ask({ type: 'untrain', from: core.id, job: second! }, 1)
    same('gone', core.jobs.map((job) => job.id), [first])
    near('nothing for the other', it.player(0).gold - before[0]!, TUNING.income.passive / 10, 1e-6)
    near('back', it.player(1).gold - before[1]!, 35 + TUNING.income.passive / 10, 1e-6)
  },

  'two Units cancelled in one tick are the two that were meant': () => {
    const it = yard()
    const core = coreOf(it)
    for (const kind of ['grunt', 'archer', 'grunt'] as const) it.ask({ type: 'train', kind, at: core.id })
    for (const job of core.jobs.filter((it) => it.kind === 'grunt')) it.match.send(BLUE, { type: 'untrain', from: core.id, job: job.id })
    it.match.tick()
    same('the Archer is left', core.jobs.map((job) => job.kind), ['archer'])
  },

  'what waits at the Core counts toward the population of whoever ordered it': () => {
    const it = yard([person(0), person(0), person(1)])
    const before = [0, 1].map((id) => populationUsed(it.world, it.player(id)))
    it.ask({ type: 'train', kind: 'grunt' }, 0)
    it.ask({ type: 'train', kind: 'grunt' }, 0)
    same('theirs alone', [0, 1].map((id) => populationUsed(it.world, it.player(id)) - before[id]!), [2, 0])
  },

  'a Unit is trained where the fewest are ahead of it, and at the Core if that is even': () => {
    const it = yard()
    const core = coreOf(it)
    const miniCore = it.stand('miniCore', it.spot(1, 0))
    const order = (kind: 'grunt' | 'archer'): string => {
      const had = miniCore.jobs.length
      it.ask({ type: 'train', kind })
      return miniCore.jobs.length > had ? 'miniCore' : 'core'
    }
    same('each', [order('grunt'), order('grunt'), order('archer'), order('grunt'), order('grunt')], ['core', 'miniCore', 'core', 'core', 'miniCore'])
    it.ask({ type: 'train', kind: 'grunt', at: core.id })
    same('or where they say', core.jobs.length, 4)
  },

  "at the Core Drill, Mass training and Levies are for their owner's Units alone": () => {
    const it = yard([person(0), person(0), person(1)])
    const core = coreOf(it)
    it.learn(0, 'drill', 'massTraining', 'levies')
    it.ask({ type: 'train', kind: 'grunt' }, 0)
    it.ask({ type: 'train', kind: 'grunt' }, 0)
    it.ask({ type: 'train', kind: 'archer' }, 1)
    it.ask({ type: 'train', kind: 'archer' }, 1)
    const before = core.jobs.map((job) => job.left)
    it.run(2)
    const took = core.jobs.map((job, i) => before[i]! - job.left)
    near('faster', took[0]!, 2 * TUNING.training.drill, 1e-6)
    near('and a second at once', took[1]!, 2 * TUNING.training.drill, 0.1)
    near('the teammate as usual', took[2]!, 2, 1e-6)
    same('one at a time', took[3], 0)
    const told = it.match.view(BLUE).entities.find((e) => e.id === core.id)!.inside!.jobs[1]!
    same('and the time left says so', told.left, Math.ceil(core.jobs[1]!.left / TUNING.training.drill))
    it.run(TUNING.training.levySeconds)
    same('one for free, and it is theirs', unitsOf(it, 'grunt').map((unit) => unit.owner), [0, 0, 0])
  },

  'Units come out of the side of the Core that faces their Rally point': () => {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
      const it = yard()
      const core = coreOf(it)
      it.ask({ type: 'rally', to: { x: core.x + dx * 250, y: core.y + dy * 250 } })
      it.ask({ type: 'train', kind: 'grunt' })
      while (core.jobs.length) it.match.tick()
      const [grunt] = unitsOf(it, 'grunt')
      const out = { x: grunt!.x - core.x, y: grunt!.y - core.y }
      check(`${dx},${dy}: that side`, out.x * dx + out.y * dy > 0 && Math.abs(out.x * dy - out.y * dx) < 45)
      check(`${dx},${dy}: just outside`, Math.max(Math.abs(out.x), Math.abs(out.y)) > 80 && Math.max(Math.abs(out.x), Math.abs(out.y)) < 125)
    }
  },

  'one Player can only have so many waiting at the Core, and that leaves room for a teammate': () => {
    const it = yard([person(0), person(0), person(1)])
    const core = coreOf(it)
    it.player(0).gold = 1e5
    it.player(0).picks.push('horde')
    for (let i = 0; i < 8; i++) it.stand('house', it.spot(1 + (i % 4) * 2, 1 + Math.floor(i / 4) * 2))
    for (let i = 0; i < TUNING.training.queue; i++) same('ordered', it.ask({ type: 'train', kind: 'grunt', at: core.id }), [])
    same('no more', it.ask({ type: 'train', kind: 'grunt', at: core.id }), [`You already have ${TUNING.training.queue} waiting there`])
    same('a teammate', it.ask({ type: 'train', kind: 'grunt', at: core.id }, 1), [])
  },
}

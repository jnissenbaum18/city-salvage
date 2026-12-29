// Gold, talents, what Levels give, gifts and training.

import { abilitiesFor, HEROES } from '../src/sim/content/heroes.ts'
import { BODIES, BUILDINGS, TRAINABLE } from '../src/sim/content/kinds.ts'
import { BRANCHES, stepsOf } from '../src/sim/content/talents.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { priceOf } from '../src/sim/shared/prices.ts'
import { giveXp, rewardKill, standingsOf } from '../src/sim/systems/rewards.ts'
import { damageOf, maxHealthOf, populationRoom, reachOf, refreshHealth, roomFor } from '../src/sim/systems/stats.ts'
import { addBody, type Hit, type World } from '../src/sim/world.ts'
import { champion, check, near, person, same, type Scenarios } from './harness.ts'
import { BLUE, yard } from './yard.ts'

const killed = (world: World, byKind: Hit['byKind'] = 'champion', player: Hit['player'] = BLUE): number => {
  const victim = addBody(world, 'beast', null, null, { x: 1600, y: 1000 })
  const before = [...world.players.values()].map((p) => p.gold)
  rewardKill(world, victim, { victim: victim.id, amount: 1, team: 0, player, by: victim.id, byKind })
  return world.players.get(BLUE)!.gold - before[0]!
}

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

  'a Gold Mine pays its owner in full and each teammate half, every 5 seconds': () => {
    const it = yard([person(0), person(0), person(0), person(1)])
    it.stand('goldMine', it.spot(1, 1))
    it.run(5)
    near('owner', it.player(0).stats.mined, 5, 1e-6)
    near('teammate', it.player(1).stats.mined, 2.5, 1e-6)
    near('nobody else', it.player(3).stats.mined, 0, 1e-6)
    near('10 XP, by the split', it.player(0).xp, 5 + 5 / 3, 1e-6)
  },

  'Deep mines pays 80% more': () => {
    const it = yard()
    it.stand('goldMine', it.spot(1, 1))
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

  'Looters get half as much again, from what their Units kill': () => {
    const it = yard()
    it.learn(0, 'looters')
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
    same('the other is gone', it.ask({ type: 'talent', talent: 'sharpshooter' }), ['You chose the other one in this match'])
    same('then the second', it.ask({ type: 'talent', talent: 'dash' }), [])
    same('points', it.player().points, 3)
  },

  'a talent costs its points': () => {
    const it = yard()
    it.player().picks = ['brawler', 'dash']
    same('two needed', it.ask({ type: 'talent', talent: 'earthquake' }), ['Earthquake needs 2 points'])
  },

  'the Branches cost 11, 12 and 11 points, whoever your hero is': () => {
    for (const hero of HEROES)
      same(hero, BRANCHES.map((branch) => stepsOf(hero, branch).reduce((sum, step) => sum + step.points, 0)), [11, 12, 11])
  },

  'E and R come from talents': () => {
    const it = yard()
    it.player().points = 9
    for (const talent of ['brawler', 'warCry', 'tripleBolt', 'rage'] as const) it.ask({ type: 'talent', talent })
    same('E and R', [it.player().abilities.e, it.player().abilities.r], ['warCry', 'rage'])
    same('none without', abilitiesFor('champion', []).r, null)
  },

  'the first Engineer talents bring Builders': () => {
    for (const [talent, expected] of [['bigCrew', 3], ['thrifty', 1]] as const) {
      const it = yard()
      it.ask({ type: 'talent', talent })
      same(talent, [...it.world.entities.values()].filter((e) => e.kind === 'builder').length, expected)
    }
  },

  'a Level gives a Champion 8% health and 7% damage': () => {
    const it = yard()
    giveXp(it.world, 0, BLUE, 870)
    const hero = champion(it.world, 0)
    near('health', hero.maxHealth, 620 * 1.08, 1e-6)
    near('and it has it', hero.health, 620 * 1.08, 1e-6)
    near('damage', damageOf(it.world, hero), 24 * 1.07, 1e-6)
  },

  'Brawler and Sharpshooter change the Champion': () => {
    const it = yard()
    const hero = champion(it.world, 0)
    it.learn(0, 'brawler', 'sharpshooter')
    near('health', maxHealthOf(it.world, hero), 620 * 1.2, 1e-6)
    near('reach', reachOf(it.world, hero), 125 + 85, 1e-6)
    near('damage', damageOf(it.world, hero), 24 * 1.1, 1e-6)
  },

  'a Team level gives Units, buildings, population and a wider base': () => {
    const it = yard()
    const grunt = addBody(it.world, 'grunt', 0, BLUE, { x: 900, y: 900 })
    const house = it.stand('house', it.spot(1, 1))
    giveXp(it.world, 0, BLUE, 4000)
    near('Unit health', grunt.maxHealth, 105 * 1.25, 1e-6)
    near('Unit damage', damageOf(it.world, grunt), 8 * 1.1, 1e-6)
    near('building', house.maxHealth, BUILDINGS.house.health * 1.1, 1e-6)
    same('population', populationRoom(it.world, it.player()), 8 + 3 + 4)
    check('base', TUNING.building.aroundCore[1]! > TUNING.building.aroundCore[0]!)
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

  'Storage holds 150 more': () => {
    const it = yard()
    same('before', roomFor(it.world, it.world.teams[0]), 150)
    it.stand('storage', it.spot(1, 1))
    same('after', roomFor(it.world, it.world.teams[0]), 300)
  },

  'Thrifty, Master builder and Drill cut prices': () => {
    same('Thrifty', priceOf(['thrifty'], 'barracks').gold, 83)
    same('Master builder', priceOf(['masterBuilder'], 'barracks').gold, 77)
    same('Drill', priceOf(['drill'], 'grunt').gold, 28)
  },

  'a Barracks trains, and they walk to the Rally point': () => {
    const it = yard()
    const barracks = it.stand('barracks', it.spot(1, 0))
    const rally = { x: barracks.x + 300, y: barracks.y }
    it.ask({ type: 'rally', to: rally })
    same('ordered', it.ask({ type: 'train', kind: 'grunt' }), [])
    it.run(7)
    const grunt = [...it.world.entities.values()].find((e) => e.kind === 'grunt')
    check('out', grunt !== undefined)
    it.run(6)
    check('at the Rally point', Math.hypot(grunt!.x - rally.x, grunt!.y - rally.y) < 90)
  },

  'training needs a Barracks, gold and room': () => {
    const it = yard()
    same('Barracks', it.ask({ type: 'train', kind: 'grunt' }), ['You need a finished Barracks first'])
    it.stand('barracks', it.spot(1, 0))
    it.player().gold = 3
    same('gold', it.ask({ type: 'train', kind: 'grunt' }), ['Not enough gold: 35 needed'])
    it.player().gold = 1000
    for (let i = 0; i < 8; i++) it.ask({ type: 'train', kind: 'grunt' })
    check('room', it.ask({ type: 'train', kind: 'grunt' })[0]?.startsWith('No room') === true)
    check('something to train', TRAINABLE.length >= 2)
  },

  'five trains in one tick are five Units': () => {
    const it = yard()
    const barracks = it.stand('barracks', it.spot(1, 0))
    for (let i = 0; i < 5; i++) it.match.send(BLUE, { type: 'train', kind: 'grunt' })
    it.match.tick()
    same('queued', barracks.jobs.length, 5)
  },

  'cancelling training gives it all back': () => {
    const it = yard()
    const barracks = it.stand('barracks', it.spot(1, 0))
    it.ask({ type: 'train', kind: 'grunt' })
    const before = it.player().gold
    it.ask({ type: 'untrain', from: barracks.id, index: 0 })
    near('back', it.player().gold - before, 35 + TUNING.income.passive / 30, 1e-6)
  },

  'Builders need the first Engineer talent': () => {
    const it = yard()
    it.stand('barracks', it.spot(1, 0))
    same('locked', it.ask({ type: 'train', kind: 'builder' }), ['Builders need the first Engineer talent (Tab)'])
  },

  'Mass training trains two at once, and Levies one for free': () => {
    const count = (...talents: ('massTraining' | 'levies')[]): number => {
      const it = yard()
      it.stand('barracks', it.spot(1, 0))
      it.learn(0, ...talents)
      if (!talents.includes('levies')) for (let i = 0; i < 2; i++) it.ask({ type: 'train', kind: 'grunt' })
      it.run(talents.includes('levies') ? 30 : 7.2)
      return it.player().stats.trained
    }
    same('one at a time', count(), 1)
    same('two at once', count('massTraining'), 2)
    same('a free one', count('levies'), 1)
  },
}

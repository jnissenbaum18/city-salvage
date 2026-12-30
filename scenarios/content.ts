// Everything in the prototype: the seven army Units, the big monster, Gear, looting.

import { ticks, type PlayerId } from '../src/sim/basics.ts'
import { BODIES, BODY_KINDS, bodyOf, BUILDING_KINDS, buildingOf, type BodyKind } from '../src/sim/content/kinds.ts'
import { HEROES } from '../src/sim/content/heroes.ts'
import { TALENT_IDS } from '../src/sim/content/talents.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { gearPrice } from '../src/sim/shared/prices.ts'
import { rewardLoot } from '../src/sim/systems/rewards.ts'
import { damageOf, maxHealthOf } from '../src/sim/systems/stats.ts'
import { tickVision } from '../src/sim/systems/vision.ts'
import { addBody, type Body, type Hit } from '../src/sim/world.ts'
import { champion, check, near, person, put, same, type Scenarios } from './harness.ts'
import { BLUE, yard, type Yard } from './yard.ts'

const RED = 1 as PlayerId
const unit = (it: Yard, kind: BodyKind, team: 0 | 1, x: number, y = 600): Body => {
  const body = addBody(it.world, kind, team, team === 0 ? BLUE : RED, { x, y })
  tickVision(it.world)
  return body
}

function killBigMonster(it: Yard, team: 0 | 1 = 0): void {
  it.world.bigMonster.backAt = 0
  it.match.tick()
  const id = it.world.bigMonster.id!
  it.world.hits.push({ victim: id, amount: 1e7, team, player: (team === 0 ? BLUE : RED), by: id, byKind: 'champion' })
  it.match.tick()
}

export const content: Scenarios = {
  'there are eight army Units, and a Hero Branch of 11 talents for each hero': () => {
    same('eight', BODY_KINDS.filter((kind) => bodyOf(kind).role === 'army').length, 8)
    same('talents', TALENT_IDS.length, 24 + 11 * HEROES.length)
  },

  'each Unit past the Grunt and the Archer needs its talent': () => {
    for (const kind of BODY_KINDS) {
      const { needs, role } = bodyOf(kind)
      if (role === 'army') same(`${kind} needs one`, needs === undefined, kind === 'grunt' || kind === 'archer')
      if (!needs) continue
      const it = yard()
      it.stand('barracks', it.spot(1, 0))
      it.player().gold = 1000
      check(`${kind} locked`, it.ask({ type: 'train', kind }).length === 1)
      it.learn(0, needs)
      same(`${kind} trains`, it.ask({ type: 'train', kind }), [])
    }
  },

  'who beats whom: Archers hit Giants twice as hard, Towers barely hurt them': () => {
    const it = yard()
    const giant = unit(it, 'giant', 1, 1600)
    giant.readyAt = Infinity
    it.world.hits.push({ victim: giant.id, amount: 10, team: 0, player: BLUE, by: giant.id, byKind: 'archer' })
    it.world.hits.push({ victim: giant.id, amount: 10, team: 0, player: BLUE, by: giant.id, byKind: 'tower' })
    it.match.tick()
    near('both', giant.maxHealth - giant.health, 20 + 5.5, 1e-6)
  },

  'Shieldbearers take a third from arrows': () => {
    const it = yard()
    const shield = unit(it, 'shieldbearer', 1, 1600)
    it.world.hits.push({ victim: shield.id, amount: 100, team: 0, player: BLUE, by: shield.id, byKind: 'archer' })
    it.match.tick()
    near('a third', shield.maxHealth - shield.health, 33, 1e-6)
  },

  'an Archer steps back from what is slower': () => {
    const it = yard()
    const archer = unit(it, 'archer', 0, 1600)
    const giant = unit(it, 'giant', 1, 1680)
    giant.readyAt = Infinity
    giant.stunUntil = 1e6
    it.run(0.7)
    check('further', Math.abs(giant.x - archer.x) > 95)
  },

  'Outriders go for factories before fighters': () => {
    const it = yard()
    const rider = unit(it, 'outrider', 0, 1600, 1000)
    const grunt = unit(it, 'grunt', 1, 1660, 1000)
    grunt.readyAt = Infinity
    const quarry = it.stand('quarry', { x: 42, y: 27 }, 0, 1)
    it.match.tick()
    same('the Quarry', rider.target, quarry.id)
  },

  'Catapults go for buildings first': () => {
    const it = yard()
    const catapult = unit(it, 'catapult', 0, 1600, 1000)
    const grunt = unit(it, 'grunt', 1, 1700, 1000)
    grunt.readyAt = Infinity
    const house = it.stand('house', { x: 45, y: 24 }, 0, 1)
    it.match.tick()
    same('the House', catapult.target, house.id)
  },

  'a Trebuchet outranges everything a base has, never aims at Units, and needs someone to see for it': () => {
    const strongest = Math.max(...BUILDING_KINDS.map((kind) => buildingOf(kind).attack?.reach ?? 0)) + TUNING.growth.strongWallsReach
    check('further than any Tower', BODIES.trebuchet.attack.reach > strongest)
    check('than it sees', BODIES.trebuchet.attack.reach > BODIES.trebuchet.sight)
    const it = yard()
    const trebuchet = unit(it, 'trebuchet', 0, 1200, 1000)
    const grunt = unit(it, 'grunt', 1, 1300, 1000)
    grunt.readyAt = Infinity
    const tower = it.stand('tower', { x: 41, y: 24 }, 0, 1)
    tower.readyAt = Infinity
    it.run(2)
    same('not the Grunt, and it sees no Tower', [grunt.health, trebuchet.target], [grunt.maxHealth, null])
    unit(it, 'grunt', 0, 1500, 1000).readyAt = Infinity
    it.run(1)
    near('then it throws', tower.maxHealth - tower.health, BODIES.trebuchet.attack.damage * BODIES.trebuchet.attack.againstBuildings, 1e-6)
  },

  'a Trebuchet takes its talent and siege parts': () => {
    const it = yard()
    it.stand('barracks', it.spot(1, 0))
    it.player().gold = 500
    same('no talent', it.ask({ type: 'train', kind: 'trebuchet' }), ['Trebuchets need the Trebuchets talent (Tab)'])
    it.learn(0, 'trebuchets')
    same('with it', it.ask({ type: 'train', kind: 'trebuchet' }), [])
    it.world.teams[0].goods.parts = 0
    same('no parts', it.ask({ type: 'train', kind: 'trebuchet' }), ['Not enough siege parts: 3 needed'])
  },

  'whoever kills the big monster does 30% more to buildings for a minute, on top of the rest': () => {
    const it = yard()
    killBigMonster(it)
    it.world.bigMonster.backAt = Infinity
    const house = it.stand('house', { x: 45, y: 24 }, 0, 1)
    const grunt = unit(it, 'giant', 1, 1600)
    const hit = (): number[] => {
      house.health = house.maxHealth
      grunt.health = grunt.maxHealth
      for (const victim of [house, grunt]) it.world.hits.push({ victim: victim.id, amount: 100, team: 0, player: BLUE, by: victim.id, byKind: 'grunt' })
      it.match.tick()
      return [house.maxHealth - house.health, grunt.maxHealth - grunt.health].map((n) => Math.round(n))
    }
    grunt.readyAt = Infinity
    same('now', hit(), [130, 100])
    it.run(TUNING.bigMonster.breaking.seconds)
    same('after a minute', hit(), [100, 100])
    check('the other lasts longer', it.world.teams[0].buffUntil > it.world.tick)
  },

  'a Healer heals the most hurt in reach, and cannot fight': () => {
    const it = yard()
    const healer = unit(it, 'healer', 0, 1600)
    const a = unit(it, 'grunt', 0, 1650)
    const b = unit(it, 'grunt', 0, 1560)
    a.health = 80
    b.health = 30
    it.match.tick()
    same('the worst first', [a.health, b.health], [80, 30 + BODIES.healer.heal.amount])
    same('no attack', bodyOf(healer.kind).attack, undefined)
  },

  'a Healer keeps its post after an attack-move': () => {
    const it = yard()
    const healer = unit(it, 'healer', 0, 1000)
    it.ask({ type: 'attackMove', to: { x: 1200, y: 600 }, units: [healer.id] })
    it.run(6)
    check('post there', Math.abs(healer.post.x - 1200) < 30)
  },

  'the big monster comes at 3:00, and 3 minutes after it falls': () => {
    const it = yard()
    it.world.tick = ticks(180) - 2
    it.match.tick()
    same('not yet', it.world.bigMonster.id, null)
    it.match.tick()
    check('here', it.world.bigMonster.id !== null)
    const id = it.world.bigMonster.id!
    it.world.hits.push({ victim: id, amount: 1e7, team: 0, player: BLUE, by: id, byKind: 'champion' })
    it.match.tick()
    same('again', it.world.bigMonster.backAt, it.world.tick + ticks(180))
  },

  "the big monster's bonus goes to everyone on the Team in full, as well as the kill": () => {
    const it = yard([person(0), person(0), person(1)])
    killBigMonster(it)
    const kill = BODIES.bigMonster.value * 1.8
    near('teammate XP', it.world.players.get(RED)!.xp, 450 + kill / 4, 1e-6)
    check('teammate gold', it.world.players.get(RED)!.gold > 260 + 80)
    check('buff', it.world.teams[0].buffUntil > it.world.tick)
  },

  'a Trophy needs a Champion near, Hunter counts double, and four is the most': () => {
    const it = yard()
    killBigMonster(it)
    same('none from afar', it.world.teams[0].trophies, 0)
    put(champion(it.world, 0), { x: 1500, y: 1000 })
    champion(it.world, 0).readyAt = Infinity
    it.learn(0, 'hunter')
    killBigMonster(it)
    same('two', it.world.teams[0].trophies, 2)
    it.world.teams[0].trophies = 3
    put(champion(it.world, 0), { x: 1500, y: 1000 })
    killBigMonster(it)
    same('four', it.world.teams[0].trophies, 4)
  },

  'Gear adds 15% a level': () => {
    const it = yard()
    const hero = champion(it.world, 0)
    it.player().gear = { weapon: 2, armor: 1 }
    near('damage', damageOf(it.world, hero), 24 * 1.3, 1e-6)
    near('health', maxHealthOf(it.world, hero), 620 * 1.15, 1e-6)
  },

  'Gear past level 1 needs a Forge and iron, and each level something further along a chain': () => {
    const it = yard()
    it.player().gold = 2000
    const { goods } = it.world.teams[0]
    goods.stone = 150
    same('the first', it.ask({ type: 'gear', gear: 'weapon' }), [])
    same('no Forge', it.ask({ type: 'gear', gear: 'weapon' }), ['Better Gear needs a Forge, an Engineer building'])
    it.stand('forge', it.spot(1, 1))
    same('no iron', it.ask({ type: 'gear', gear: 'weapon' }), ['Not enough iron: 15 needed'])
    goods.iron = 25
    goods.weapons = 24
    same('second', it.ask({ type: 'gear', gear: 'weapon' }), [])
    same('third', it.ask({ type: 'gear', gear: 'weapon' }), [])
    same('no steel', it.ask({ type: 'gear', gear: 'weapon' }), ['Not enough steel: 12 needed'])
    goods.steel = 12
    same('fourth', it.ask({ type: 'gear', gear: 'weapon' }), [])
    same('best', [it.player().gear.weapon, gearPrice('weapon', 4)], [4, null])
  },

  'Army Units that destroy a building loot it, and Champions do not': () => {
    const it = yard()
    const house = it.stand('house', it.spot(1, 1, 1, 2), 0, 1)
    const by = (byKind: Hit['byKind']): Hit => ({ victim: house.id, amount: 1, team: 0, player: BLUE, by: house.id, byKind })
    rewardLoot(it.world, house, by('champion'))
    same('none', it.world.teams[0].goods.stone, 40)
    rewardLoot(it.world, house, by('grunt'))
    same('loot', [it.world.teams[0].goods.stone, it.world.teams[0].goods.planks], [48, 48])
  },

  'monsters never splash buildings, so they cannot empty your Belts': () => {
    const it = yard()
    it.world.bigMonster.backAt = 0
    it.match.tick()
    const belt = it.stand('belt', { x: 40, y: 25 })
    const hero = champion(it.world, 0)
    put(hero, { x: 1630, y: 1020 })
    hero.readyAt = Infinity
    it.run(4)
    same('unhurt', belt.health, belt.maxHealth)
  },
}

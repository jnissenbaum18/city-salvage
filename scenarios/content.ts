// Everything in the prototype: the seven army Units, the big monster, looting.

import { ticks, type PlayerId } from '../src/sim/basics.ts'
import { BODIES, BODY_KINDS, bodyOf, BUILDING_KINDS, buildingOf, type BodyKind } from '../src/sim/content/kinds.ts'
import { HEROES } from '../src/sim/content/heroes.ts'
import { TALENT_IDS } from '../src/sim/content/talents.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { rewardLoot } from '../src/sim/systems/rewards.ts'
import { tickVision } from '../src/sim/systems/vision.ts'
import { addBody, type Body, type Hit } from '../src/sim/world.ts'
import { MID, champion, check, near, person, put, same, type Scenarios, MIDDLE } from './harness.ts'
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
    same('talents', TALENT_IDS.length, 26 + 6 + 11 * HEROES.length)
  },

  'each Unit past the Grunt and the Archer needs its talent': () => {
    for (const kind of BODY_KINDS) {
      const { needs, role } = bodyOf(kind)
      if (role === 'army') same(`${kind} needs one`, needs === undefined, kind === 'grunt' || kind === 'archer')
      if (!needs) continue
      const it = yard()
      it.stand('miniCore', it.spot(1, 0))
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
    const rider = unit(it, 'outrider', 0, MIDDLE.x, MIDDLE.y)
    const grunt = unit(it, 'grunt', 1, MIDDLE.x + 60, MIDDLE.y)
    grunt.readyAt = Infinity
    const collector = it.stand('rock', { x: MID.x + 2, y: MID.y + 2 }, 0, 1)
    it.match.tick()
    same('the Collector', rider.target, collector.id)
  },

  'Catapults go for buildings first': () => {
    const it = yard()
    const catapult = unit(it, 'catapult', 0, MIDDLE.x, MIDDLE.y)
    const grunt = unit(it, 'grunt', 1, MIDDLE.x + 100, MIDDLE.y)
    grunt.readyAt = Infinity
    const house = it.stand('house', { x: MID.x + 5, y: MID.y - 1 }, 0, 1)
    it.match.tick()
    same('the House', catapult.target, house.id)
  },

  'a Trebuchet outranges everything a base has, never aims at Units, and needs someone to see for it': () => {
    const strongest = Math.max(...BUILDING_KINDS.map((kind) => buildingOf(kind).attack?.reach ?? 0)) + TUNING.growth.strongWallsReach
    check('further than any Tower', BODIES.trebuchet.attack.reach > strongest)
    check('than it sees', BODIES.trebuchet.attack.reach > BODIES.trebuchet.sight)
    const it = yard()
    const trebuchet = unit(it, 'trebuchet', 0, MIDDLE.x - 400, MIDDLE.y)
    const grunt = unit(it, 'grunt', 1, MIDDLE.x - 300, MIDDLE.y)
    grunt.readyAt = Infinity
    const tower = it.stand('tower', { x: MID.x + 1, y: MID.y - 1 }, 0, 1)
    tower.readyAt = Infinity
    it.run(2)
    same('not the Grunt, and it sees no Tower', [grunt.health, trebuchet.target], [grunt.maxHealth, null])
    unit(it, 'grunt', 0, MIDDLE.x - 100, MIDDLE.y).readyAt = Infinity
    it.run(1)
    near('then it throws', tower.maxHealth - tower.health, BODIES.trebuchet.attack.damage * BODIES.trebuchet.attack.againstBuildings, 1e-6)
  },

  'a Trebuchet takes its talent and siege parts': () => {
    const it = yard()
    it.stand('miniCore', it.spot(1, 0))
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
    const house = it.stand('house', { x: MID.x + 5, y: MID.y - 1 }, 0, 1)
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
    put(champion(it.world, 0), { x: MIDDLE.x - 100, y: MIDDLE.y })
    champion(it.world, 0).readyAt = Infinity
    it.learn(0, 'hunter')
    killBigMonster(it)
    same('two', it.world.teams[0].trophies, 2)
    it.world.teams[0].trophies = 3
    put(champion(it.world, 0), { x: MIDDLE.x - 100, y: MIDDLE.y })
    killBigMonster(it)
    same('four', it.world.teams[0].trophies, 4)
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
    const belt = it.stand('belt', { x: MID.x, y: MID.y })
    const hero = champion(it.world, 0)
    put(hero, { x: MIDDLE.x + 30, y: MIDDLE.y + 20 })
    hero.readyAt = Infinity
    it.run(4)
    same('unhurt', belt.health, belt.maxHealth)
  },
}

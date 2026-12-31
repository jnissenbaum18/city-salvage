// With Roles the Hero is a demigod (Peter, 31 Dec): stronger than any few Units, scared of the big Camps early on, and a match for another.

import { outnumbered } from '../src/ai/relics.ts'
import { atlasOf } from '../src/ai/atlas.ts'
import { withComputers } from '../src/ai/computers.ts'
import { AI } from '../src/ai/tuning.ts'
import { numbersOf, strongFrom } from '../src/client/details.ts'
import { distance, TEAMS, ticks, type PlayerId, type Point } from '../src/sim/basics.ts'
import { ABILITIES, isMade, madeFor, SLOTS } from '../src/sim/content/abilities.ts'
import { TOP_GEAR, type GearId } from '../src/sim/content/gear.ts'
import { abilitiesFor, HEROES, type HeroKind } from '../src/sim/content/heroes.ts'
import { BODIES, bodyOf, type BodyKind } from '../src/sim/content/kinds.ts'
import type { CampKind } from '../src/sim/content/map.ts'
import { HERO_TREES } from '../src/sim/content/talents.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { matchFrom } from '../src/sim/match.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { mayHaveBoth } from '../src/sim/shared/talents.ts'
import { healthOf, monsterDamage } from '../src/sim/shared/strength.ts'
import { fillCamp, fillGate } from '../src/sim/systems/monsters.ts'
import { damageOf, maxHealthOf, rateOf, refreshHealth, speedOf, splashOf } from '../src/sim/systems/stats.ts'
import { tickVision } from '../src/sim/systems/vision.ts'
import { sendWave } from '../src/sim/systems/waves.ts'
import { addBody, addBuilding, createWorld, type Body, type CampState, type Gate } from '../src/sim/world.ts'
import { champion, check, MIDDLE, near, openWorld, person, put, same, type Scenarios } from './harness.ts'

const ROLES = ['hero', 'army', 'engineer'] as const
const [BLUE_ARMY, RED_ARMY] = [1, 4] as [PlayerId, PlayerId]

type Setup = { roles?: boolean; level?: number; gear?: readonly GearId[]; learned?: boolean; against?: HeroKind; seconds?: number }

/** A Hero of each Team on open ground, or two Champions of today's game. */
function field(hero: HeroKind, { roles = true, level = 1, gear = [], learned = false, against = hero, seconds = 0 }: Setup = {}) {
  const world = openWorld(roles
    ? TEAMS.flatMap((team) => ROLES.map((role) => ({ ...person(team), role, hero: team === 0 ? hero : against })))
    : TEAMS.map((team) => ({ ...person(team), hero: team === 0 ? hero : against })))
  world.bigMonster.backAt = Infinity
  world.tick = ticks(seconds)
  const match = matchFrom(world)
  const ids = [0, roles ? 3 : 1] as PlayerId[]
  const heroes = ids.map((id) => {
    const player = world.players.get(id)!
    player.level = level
    if (learned) player.picks = HERO_TREES[player.hero].flatMap((step) => step.options.slice(0, mayHaveBoth(player.hero, step, player.role) ? 2 : 1).map(({ id }) => id))
    player.abilities = abilitiesFor(player.hero, player.picks, player.role)
    player.gear = gear.map((it) => ({ gear: it, paid: 0 }))
    return champion(world, id)
  })
  refreshHealth(world)
  for (const it of heroes) it.health = it.maxHealth
  const [mine, theirs] = heroes as [Body, Body]
  put(mine, at(0))
  const alive = (those: readonly Body[]): Body[] => those.filter(({ id }) => world.entities.has(id))
  return { world, match, mine, theirs, alive, alone: () => void world.entities.delete(theirs.id) }
}
type Field = ReturnType<typeof field>

const at = (dx: number, dy = 0): Point => ({ x: MIDDLE.x + dx, y: MIDDLE.y + dy })

/** A plain player: fights whoever is nearest, and uses what hurts or shields as soon as it's ready. It never steps back. */
function plays({ world, match }: Field, me: Body, foes: readonly Body[], abilities = true): void {
  if (world.tick % 3 || !foes.length || !world.entities.has(me.id)) return
  const player = world.players.get(me.owner!)!
  const nearest = foes.reduce((best, it) => (distance(it, me) < distance(best, me) ? it : best))
  if (me.task.do === 'idle') match.send(player.id, foes.length === 1 ? { type: 'attack', target: nearest.id } : { type: 'attackMove', to: { x: nearest.x, y: nearest.y } })
  if (!abilities) return
  for (const slot of SLOTS) {
    const kind = player.abilities[slot]
    if (!kind || player.ready[slot] > world.tick) continue
    const made = isMade(kind) ? madeFor(kind, player.picks) : null
    const { use } = ABILITIES[kind] as { use?: string }
    const reaches = kind === 'slam' ? ABILITIES.slam.radius : made ? (made.travel ?? (made.place ?? made.jump ?? 0) + (made.radius ?? 0)) : 380
    if (use === 'flee' || use === 'heal' || distance(nearest, me) > Math.max(reaches, use === 'rally' || use === 'summon' ? 300 : 0)) continue
    match.send(player.id, { type: 'cast', slot, to: { x: nearest.x, y: nearest.y } })
  }
}

/** Half Grunts and half Archers coming for it. Gives whether it's the one left. */
function beats(hero: HeroKind, count: number, setup: Setup = {}, late = false): boolean {
  const it = field(hero, setup)
  const { world, match, mine } = it
  it.alone()
  const army = world.players.get(RED_ARMY)!
  if (late) {
    world.teams[1].xp = TUNING.xp.teamLevels[2]! * world.teams[1].size
    army.picks = ['elite']
    army.upgrades = { grunt: 3, archer: 3 }
  }
  const units = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / 2)
    const back = Math.floor(row / 8) * 25
    return addBody(world, i % 2 ? 'archer' : 'grunt', 1, RED_ARMY, at(i % 2 ? 330 + back : 250 - back, ((row % 8) - 3.5) * 28))
  })
  for (let i = 0; i < ticks(90) && world.entities.has(mine.id) && it.alive(units).length; i++) {
    if (i % 15 === 0) for (const unit of it.alive(units)) if (unit.task.do === 'idle') match.send(RED_ARMY, { type: 'attackMove', to: { x: mine.x, y: mine.y }, units: [unit.id] })
    plays(it, mine, it.alive(units))
    match.tick()
  }
  return world.entities.has(mine.id) && it.alive(units).length === 0
}

function duel(hero: HeroKind, abilities: boolean, setup: Setup = {}): number {
  const it = field(hero, setup)
  put(it.mine, at(-150))
  put(it.theirs, at(150))
  let i = 0
  for (; i < ticks(100) && it.alive([it.mine, it.theirs]).length === 2; i++) {
    plays(it, it.mine, [it.theirs], abilities)
    plays(it, it.theirs, [it.mine], abilities)
    it.match.tick()
  }
  return i / ticks(1)
}

/** Its share of health left after going for a Camp, and whether the monsters are gone. */
function hunts(hero: HeroKind, kind: CampKind, { army = false, ...setup }: Setup & { army?: boolean } = {}): { left: number; cleared: boolean } {
  const it = field(hero, setup)
  const { world, match, mine } = it
  it.alone()
  put(mine, at(-250))
  const camp = { kind, at: at(0), forward: 1, monsters: [], backAt: null } as unknown as CampState
  fillCamp(world, camp)
  const monsters = camp.monsters.map((id) => world.entities.get(id) as Body)
  if (army) {
    const units = TUNING.startingArmy.units.flatMap(({ kind: unit, count }) => Array.from({ length: count }, (_, i) => addBody(world, unit, 0, BLUE_ARMY, at(unit === 'grunt' ? -240 : -290, (i - 2.5) * 28))))
    match.tick()
    match.send(BLUE_ARMY, { type: 'attackMove', to: at(0), units: units.map(({ id }) => id) })
  }
  for (let i = 0; i < ticks(90) && world.entities.has(mine.id) && it.alive(monsters).length; i++) {
    plays(it, mine, it.alive(monsters))
    match.tick()
  }
  return { left: world.entities.has(mine.id) ? mine.health / mine.maxHealth : 0, cleared: it.alive(monsters).length === 0 }
}

/** Alone against the guards of a crossing, with the points and Gear it has by then. Gives its share of health left. */
function opens(hero: HeroKind, level: number, seconds: number, gear: readonly GearId[]): { left: number; opened: boolean } {
  const it = field(hero, { level, seconds, gear })
  const { world, match, mine } = it
  const player = world.players.get(0 as PlayerId)!
  player.picks = HERO_TREES[hero].slice(0, Math.floor((level + 2) / 2)).flatMap(({ options }) => options.slice(0, 1).map(({ id }) => id))
  player.abilities = abilitiesFor(hero, player.picks, player.role)
  refreshHealth(world)
  mine.health = mine.maxHealth
  it.alone()
  put(mine, at(-260))
  const gate: Gate = { at: at(60), tiles: [], forward: 1, guards: [], backAt: null }
  world.gates.push(gate)
  fillGate(world, gate)
  const guards = gate.guards.map((id) => world.entities.get(id) as Body)
  for (let i = 0; i < ticks(90) && world.entities.has(mine.id) && it.alive(guards).length; i++) {
    plays(it, mine, it.alive(guards))
    // and those that heal use it
    if (i % 3 === 0 && mine.health < mine.maxHealth * 0.7)
      for (const slot of SLOTS) {
        const kind = player.abilities[slot]
        if (kind && player.ready[slot] <= world.tick && (ABILITIES[kind] as { use?: string }).use === 'heal') match.send(player.id, { type: 'cast', slot, to: { x: mine.x, y: mine.y } })
      }
    match.tick()
  }
  match.tick()
  return { left: world.entities.has(mine.id) ? mine.health / mine.maxHealth : 0, opened: world.gates.length === 0 }
}

const LATE = { level: 20, gear: TOP_GEAR, learned: true }

export const demigods: Scenarios = {
  'with Roles every hero is stronger and 15% faster, and without them each is what it was': () => {
    for (const hero of HEROES) {
      const usual = bodyOf(hero)
      const today = field(hero, { roles: false })
      same(`${hero} today`, [today.mine.maxHealth, damageOf(today.world, today.mine), speedOf(today.world, today.mine)], [usual.health, usual.attack!.damage, usual.speed])
      const now = field(hero)
      const { health, damage } = TUNING.withRoles.times[hero]!
      check(`${hero}: more of both`, health > 1 && damage > 1)
      near('health', now.mine.maxHealth, usual.health * health, 1e-6)
      near('damage', damageOf(now.world, now.mine), usual.attack!.damage * damage, 1e-6)
      near('speed', speedOf(now.world, now.mine), usual.speed * 1.15, 1e-6)
    }
    const most = (of: (hero: HeroKind) => number) => HEROES.reduce((best, hero) => (of(hero) > of(best) ? hero : best))
    const health = (hero: HeroKind) => field(hero).mine.maxHealth
    same('the toughest', most(health), 'bulwark')
    same('the frailest', most((hero) => -health(hero)), 'longshot')
    same('hits hardest', most((hero) => damageOf(field(hero).world, field(hero).mine)), 'longshot')
  },

  'its Levels carry it, and only with Roles each adds what it adds there': () => {
    const { eachLevel, times } = TUNING.withRoles
    const top = field('champion', { level: 20 })
    near('health', top.mine.maxHealth, BODIES.champion.health * times.champion!.health * (1 + 13 * eachLevel.health), 1e-6)
    near('damage', damageOf(top.world, top.mine), BODIES.champion.attack.damage * times.champion!.damage * (1 + 13 * eachLevel.damage), 1e-6)
    near('today', field('champion', { roles: false, level: 14 }).mine.maxHealth, BODIES.champion.health * (1 + 13 * TUNING.growth.championHealth), 1e-6)
  },

  'a Hero alone opens a crossing from Level 6, with the Gear it has by then, and dies of it at Level 4': () => {
    for (const hero of HEROES) {
      const early = opens(hero, 4, 480, ['sharpEdge', 'thickCoat', 'quickBand'])
      check(`${hero} at 4`, !early.opened && early.left === 0)
      for (const level of [6, 7]) {
        const { opened, left } = opens(hero, level, 660, ['weakRelic', 'redGrip', 'stepBoots'])
        check(`${hero} at ${level}, with ${(left * 100).toFixed(0)}% left`, opened && left > 0)
      }
    }
  },

  'at Level 1 a Hero alone beats about 8 Grunts and Archers, and loses to 14': () => {
    for (const hero of HEROES) {
      const few = hero === 'mender' ? 6 : hero === 'tinker' ? 7 : 8
      check(`${hero} beats ${few}`, beats(hero, few))
      check(`${hero} loses to 14`, !beats(hero, 14))
    }
  },

  'at the highest Level, with three top items, it beats 12 to 24 grown ones, and an army still brings it down': () => {
    for (const hero of HEROES) {
      const few = { champion: 24, bulwark: 21, longshot: 15, mender: 12, tinker: 14 }[hero]
      check(`${hero} beats ${few}`, beats(hero, few, LATE, true))
      check(`${hero} loses to 44`, !beats(hero, 44, LATE, true))
    }
  },

  'its abilities and bursts do no more to a big crowd than to a few, and only with Roles': () => {
    for (const roles of [true, false]) {
      const taken = [2, 12].map((count) => {
        const it = field('champion', { roles })
        it.alone()
        it.mine.readyAt = Infinity
        const owner = roles ? RED_ARMY : (1 as PlayerId)
        const units = Array.from({ length: count }, (_, i) => addBody(it.world, 'giant', 1, owner, at(Math.cos(i) * 70, Math.sin(i) * 70)))
        for (const unit of units) unit.readyAt = Infinity
        it.match.send(0 as PlayerId, { type: 'cast', slot: 'w', to: at(0) })
        it.match.tick()
        return units.map((unit) => unit.maxHealth - unit.health)
      }) as [number[], number[]]
      const each = BODIES.champion.attack.damage * (roles ? TUNING.withRoles.times.champion!.damage : 1) * ABILITIES.slam.power * TUNING.abilityAgainstArmy
      for (const lost of taken[0]) near('a few take it whole', lost, each, 1e-6)
      for (const lost of taken[1]) near('and a crowd shares it', lost, roles ? (each * TUNING.withRoles.crowd) / 12 : each, 1e-6)
    }
  },

  'a building loses no more to a Hero with Roles than without': () => {
    for (const slot of [null, 'w'] as const) {
      const lost = [true, false].map((roles) => {
        const it = field('champion', { roles })
        it.alone()
        const house = addBuilding(it.world, 'house', 1, (roles ? 5 : 1) as PlayerId, at(80))
        tickVision(it.world)
        if (slot) it.mine.readyAt = Infinity
        it.match.send(0 as PlayerId, slot ? { type: 'cast', slot, to: at(0) } : { type: 'attack', target: house.id })
        for (let i = 0; i < 20; i++) it.match.tick()
        return house.maxHealth - house.health
      })
      check('hurt', lost[0]! > 0)
      near(slot ? 'an ability' : 'an attack', lost[0]!, lost[1]!, 1e-6)
    }
  },

  'two Heroes of the same Level fight for 10 to 20 seconds if every ability lands, and longer if none does': () => {
    for (const hero of HEROES) {
      const all = duel(hero, true)
      const none = duel(hero, false)
      // two Bulwarks are made to last (Peter, 31 Dec)
      const most = hero === 'bulwark' ? 95 : 20
      check(`${hero}: ${all.toFixed(1)} s`, all >= 9 && all <= most)
      if (hero !== 'bulwark') check(`${hero}: ${none.toFixed(1)} s without`, none > all)
    }
  },

  'the Bulwark is a tank: it hits a Hero far softer than the Captain does, and lasts longer': () => {
    const [tank, captain] = (['bulwark', 'champion'] as const).map((hero) => {
      const { attack } = BODIES[hero]
      const { damage, toHeroes } = TUNING.withRoles.times[hero]!
      return { each: (attack.damage * damage * toHeroes.attacks) / attack.cooldown, health: field(hero).mine.maxHealth }
    }) as [{ each: number; health: number }, { each: number; health: number }]
    check('at most two thirds of the damage a second', tank.each < (captain.each * 2) / 3)
    check('and half as much health again', tank.health > captain.health * 1.5)
  },

  'what a Hero does to a Hero has a share of its own': () => {
    const it = field('champion')
    put(it.theirs, at(60))
    it.theirs.readyAt = Infinity
    it.match.tick()
    it.match.send(0 as PlayerId, { type: 'attack', target: it.theirs.id })
    it.match.tick()
    const { damage, toHeroes } = TUNING.withRoles.times.champion!
    near('one hit', it.theirs.maxHealth - it.theirs.health, BODIES.champion.attack.damage * damage * toHeroes.attacks, 1e-6)
  },

  'with Roles a Camp is tougher, and a wave and today’s Camps are as they were': () => {
    for (const roles of [true, false]) {
      const { world } = field('champion', { roles })
      const camp = { kind: 'brute', at: at(500), forward: 1, monsters: [], backAt: null } as unknown as CampState
      fillCamp(world, camp)
      sendWave(world)
      for (const kind of ['brute', 'beast'] as const) {
        const all = [...world.entities.values()].filter((it): it is Body => it.shape === 'body' && it.kind === kind)
        const guard = all.find(({ wave }) => !wave)!
        const raider = all.find(({ wave }) => wave)!
        const times = roles ? TUNING.withRoles.camps[kind]! : { health: 1, damage: 1 }
        const usual = bodyOf(kind)
        near('health', guard.maxHealth, usual.health * times.health, 0.2)
        near('damage', damageOf(world, guard), usual.attack!.damage * times.damage, 0.02)
        near('a wave’s health', raider.maxHealth, usual.health, 0.2)
        near('and damage', damageOf(world, raider), usual.attack!.damage, 0.02)
      }
    }
  },

  'with Roles a Camp grows half as fast, and what is shown grows with it': () => {
    const { world } = field('champion', { seconds: 1800 })
    const camp = { kind: 'beasts2', at: at(200), forward: 1, monsters: [], backAt: null } as unknown as CampState
    fillCamp(world, camp)
    const beast = world.entities.get(camp.monsters[0]!) as Body
    const { health, damage } = TUNING.withRoles.camps.beast!
    near('health', beast.maxHealth, BODIES.beast.health * health * 2, 1e-6)
    near('damage', damageOf(world, beast), BODIES.beast.attack.damage * damage * 2, 1e-6)
  },

  'alone at Level 1 a Hero clears two Beasts and comes out hurt, and a Brute Camp beats it or nearly': () => {
    for (const hero of HEROES) {
      const beasts = hunts(hero, 'beasts2', { seconds: 45 })
      check(`${hero}: ${Math.round(beasts.left * 100)}% left`, beasts.cleared && beasts.left > 0.25 && beasts.left < 0.8)
      check(`${hero} and the Brute`, hunts(hero, 'brute', { seconds: 45 }).left < 0.15)
    }
  },

  'in the middle Levels it clears a Brute Camp alone, and with the starting army from the first': () => {
    for (const hero of HEROES) {
      check(`${hero} at Level 11`, hunts(hero, 'brute', { level: 11, learned: true, seconds: 1100, gear: ['redGrip', 'thickCoat'] }).cleared)
      const early = hunts(hero, 'brute', { seconds: 45, army: true })
      check(`${hero} with the army`, early.cleared && early.left > 0.3)
    }
  },

  'Duelist attacks 20% faster and does 25% more to Champions, from no further, with Roles and without': () => {
    for (const roles of [true, false]) {
      const lost = [false, true].map((picked) => ['longshot', 'giant'].map((victim) => {
        const it = field('champion', { roles, against: 'longshot' })
        if (picked) it.world.players.get(0 as PlayerId)!.picks.push('duelist')
        near('speed', rateOf(it.world, it.mine), picked ? 1.2 : 1, 1e-6)
        same('no wider', splashOf(it.world, it.mine), 0)
        const foe = victim === 'giant' ? addBody(it.world, victim, 1, (roles ? RED_ARMY : 1) as PlayerId, at(60)) : it.theirs
        if (victim === 'giant') it.alone()
        else put(foe, at(60))
        foe.readyAt = Infinity
        it.match.tick()
        it.match.send(0 as PlayerId, { type: 'attack', target: foe.id })
        it.match.tick()
        return foe.maxHealth - foe.health
      }))
      near('a Champion', lost[1]![0]! / lost[0]![0]!, 1.25, 1e-6)
      near('a Unit', lost[1]![1]!, lost[0]![1]!, 1e-6)
    }
  },

  'the numbers shown for a Hero, its turret and a Camp are the ones the server fights with': () => {
    const it = field('tinker', { level: 9, gear: ['redGrip'], learned: true, seconds: 300 })
    const { world, mine } = it
    const turret = addBody(world, 'turret', 0, mine.owner, at(40, 40))
    const camp = { kind: 'brute', at: at(100), forward: 1, monsters: [], backAt: null } as unknown as CampState
    fillCamp(world, camp)
    tickVision(world)
    const view = it.match.view(0 as PlayerId)
    const seen = (id: number) => view.entities.find((one) => one.id === id)!
    for (const thing of [mine, turret]) {
      near(`${thing.kind} health`, healthOf(strongFrom(view, seen(thing.id))), maxHealthOf(world, thing), 1e-6)
      near(`${thing.kind} speed`, numbersOf(view, seen(thing.id)).speed, speedOf(world, thing), 1e-6)
    }
    for (const thing of [mine, turret, ...camp.monsters.map((id) => world.entities.get(id) as Body)]) near(`${thing.kind} damage`, numbersOf(view, seen(thing.id)).damage, damageOf(world, thing), 1e-6)
    const brute = world.entities.get(camp.monsters[0]!) as Body
    check('more than a wave’s', damageOf(world, brute) > monsterDamage('brute' as BodyKind, 300, 0, false))
  },

  'a computer player stays out of a fight its Hero would lose, and in one it would win': () => {
    const { first } = AI.demigod.worth
    for (const [count, level, hurt, expected] of [[first, 1, 1, false], [first + 8, 1, 1, true], [first + 8, 20, 1, false], [first + 8, 20, 0.3, true]] as const) {
      const it = field('champion', { level })
      it.alone()
      it.mine.health = it.mine.maxHealth * hurt
      for (let i = 0; i < count; i++) addBody(it.world, 'grunt', 1, RED_ARMY, at(120, (i - count / 2) * 20))
      tickVision(it.world)
      const known = knownFrom(it.match.view(0 as PlayerId), it.world.map)
      const enemies = known.view.entities.filter((one) => one.team === 1 && one.kind === 'grunt')
      same('in sight', enemies.length, count)
      const look = { known, enemies, atlas: atlasOf(known) } as unknown as Parameters<typeof outnumbered>[0]
      same(`Level ${level} against ${count}, at ${hurt * 100}% health`, outnumbered(look, it.mine), expected)
    }
  },

  'computer Teams with Roles beat the first wave and keep their base': () => {
    const setup = TEAMS.flatMap((team) => ROLES.map((role) => ({ ...person(team), ai: true, role, lean: role })))
    const world = createWorld(3, setup)
    const match = withComputers(matchFrom(world), setup, 'normal', 3)
    const raiders = () => [...world.entities.values()].filter((it) => it.shape === 'body' && it.wave).length
    let came = 0
    for (let i = 0; i < ticks(7 * 60) && !(came && raiders() === 0); i++) {
      match.tick()
      came = Math.max(came, raiders())
    }
    check('it came', came > 0)
    same('and is gone', raiders(), 0)
    for (const { core } of Object.values(world.teams)) {
      const it = world.entities.get(core)!
      check('the Core stands, hardly hurt', it.health > it.maxHealth * 0.8)
    }
  },

  'a computer player’s Hero goes home to rest at half health when nobody is near, and only with Roles': () => {
    for (const [roles, share, rests] of [[true, 0.5, true], [true, 0.7, false], [false, 0.5, false]] as const) {
      const { world, mine, alone } = field('champion', { roles })
      alone()
      put(mine, at(0))
      mine.health = mine.maxHealth * share
      // nothing to go home and buy with
      world.players.get(0 as PlayerId)!.gold = 0
      const setup = [...world.players.values()].map(({ team, id }) => ({ team, ai: id === 0, lean: 'hero' as const }))
      const match = withComputers(matchFrom(world), setup, 'normal', 3)
      const core = world.entities.get(world.teams[0].core)!
      // from the middle of the bigger map it's a walk of 19 seconds
      // or one recall, after which it's healed and off again before that time is up
      let came = -1
      for (let i = 0; i < ticks(20); i++) {
        match.tick()
        if (came < 0 && distance(mine, core) < 200) came = i / 30
      }
      same(`with Roles: ${roles}, at ${share * 100}%`, came >= 0, rests)
    }
  },
}

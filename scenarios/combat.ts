import { TICKS_PER_SECOND, ticks, type PlayerId, type Point, type Side, type TeamId } from '../src/sim/basics.ts'
import { damageOf } from '../src/sim/systems/stats.ts'
import { ABILITIES } from '../src/sim/content/abilities.ts'
import { BODIES, BUILDINGS, type BodyKind } from '../src/sim/content/kinds.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { createMatch, matchFrom, type Match } from '../src/sim/match.ts'
import { canSee, tickVision } from '../src/sim/systems/vision.ts'
import { wins } from '../src/sim/systems/geometry.ts'
import { inReach } from '../src/sim/systems/combat.ts'
import { addBody, addBuilding, createWorld, type Body, type World } from '../src/sim/world.ts'
import { away, champion, check, MID, MIDDLE, near, openWorld, person, put, same, type Scenarios } from './harness.ts'

const BLUE = 0 as PlayerId
const RED = 1 as PlayerId

function field(players = [person(0), person(1)]): { world: World; match: Match } {
  const world = openWorld(players)
  const match = matchFrom(world)
  // a scenario sets the scene after that, so the first tick needs sight of the scene
  let set = false
  const tick = match.tick
  match.tick = () => {
    if (!set) tickVision(world)
    set = true
    tick()
  }
  return { world, match }
}

const run = (match: Match, seconds: number): void => { for (let i = 0; i < seconds * TICKS_PER_SECOND; i++) match.tick() }
const at = (dx: number, dy = 0): Point => ({ x: MIDDLE.x + dx, y: MIDDLE.y + dy })
const add = (world: World, kind: BodyKind, team: Side, where: Point): Body => addBody(world, kind, team, team === null ? null : ((team === 0 ? BLUE : RED) as PlayerId), where)
/** So that it can be watched without fighting back. */
const calm = (body: Body): void => { body.readyAt = Infinity }
const tile = (x: number, y: number): Point => ({ x: x * 40, y: y * 40 })

export const combat: Scenarios = {
  "a bigger Team's Core has 20% more health for each teammate": () => {
    const world = createWorld(4, [person(0), person(0), person(0), person(1)])
    near('three', world.entities.get(world.teams[0].core)!.maxHealth, BUILDINGS.core.health * 1.4, 1e-6)
    same('one', world.entities.get(world.teams[1].core)!.maxHealth, BUILDINGS.core.health)
  },

  'a Champion hits for 24, every 0.8 seconds': () => {
    const { world, match } = field()
    const it = champion(world, 0)
    put(it, MIDDLE)
    const victim = add(world, 'grunt', 1, at(60))
    victim.maxHealth = victim.health = 1000
    calm(victim)
    match.tick()
    same('first hit at once', victim.health, 976)
    for (let i = 0; i < ticks(0.8) - 1; i++) match.tick()
    same('not sooner', victim.health, 976)
    match.tick()
    same('second', victim.health, 952)
  },

  'nothing past its reach is hit, and reach is to the edge of the target': () => {
    const { world } = field()
    const it = champion(world, 0)
    put(it, MIDDLE)
    const edge = BODIES.champion.attack.reach + BODIES.grunt.radius
    check('just inside', inReach(world, it, add(world, 'grunt', 1, at(edge - 1))))
    check('just outside', !inReach(world, it, add(world, 'grunt', 1, at(edge + 1))))
  },

  'Grunts and Champions hit buildings less hard': () => {
    for (const [kind, share] of [['champion', 0.7], ['grunt', 0.6]] as const) {
      const { world, match } = field()
      const hitter = add(world, kind, 0, tile(MID.x, MID.y))
      const tower = addBuilding(world, 'tower', 1, null, tile(MID.x + 3, MID.y))
      tower.readyAt = Infinity
      hitter.task = { do: 'attack', target: tower.id }
      for (let i = 0; i < 90 && tower.health === tower.maxHealth; i++) match.tick()
      near(kind, tower.maxHealth - tower.health, BODIES[kind].attack.damage * share, 1e-6)
    }
  },

  'a Tower does 15% less to Champions': () => {
    const { world, match } = field()
    addBuilding(world, 'tower', 0, null, tile(MID.x, MID.y))
    const victim = champion(world, 1)
    put(victim, { x: MIDDLE.x + 200, y: MIDDLE.y })
    calm(victim)
    match.tick()
    near('taken', victim.maxHealth - victim.health, 20 * 0.85, 1e-6)
  },

  "a Tower's shot bursts for half on enemies next to its target, and never on friends": () => {
    const { world, match } = field()
    addBuilding(world, 'tower', 0, null, tile(MID.x, MID.y))
    const target = add(world, 'grunt', 1, { x: MIDDLE.x + 150, y: MIDDLE.y })
    const beside = add(world, 'grunt', 1, { x: MIDDLE.x + 180, y: MIDDLE.y })
    const friend = add(world, 'grunt', 0, { x: MIDDLE.x + 150, y: MIDDLE.y + 25 })
    for (const grunt of [target, beside, friend]) calm(grunt)
    match.tick()
    same('target', target.health, 105 - 20)
    same('beside', beside.health, 105 - 10)
    same('friend', friend.health, 105)
  },

  'the Core shoots, from 306 pixels': () => {
    const { world, match } = field()
    const core = world.entities.get(world.teams[0].core)!
    const victim = add(world, 'grunt', 1, { x: core.x + 300, y: core.y + 5 })
    calm(victim)
    match.tick()
    same('hit', victim.health, 105 - 34)
  },

  'two that would each kill the other both die': () => {
    const { world, match } = field()
    const a = add(world, 'grunt', 0, at(-20))
    const b = add(world, 'grunt', 1, at(20))
    a.health = b.health = 1
    match.tick()
    same('both gone', [world.entities.has(a.id), world.entities.has(b.id)], [false, false])
  },

  'between equal hits on a monster, neither Team always gets the last one': () => {
    const won = [0, 0]
    for (let tick = 0; tick < 20; tick++) {
      const { world, match } = field()
      world.tick = tick
      put(champion(world, 0), at(-60))
      put(champion(world, 1), at(60))
      champion(world, 0).maxHealth = champion(world, 1).maxHealth = 1e6
      champion(world, 0).health = champion(world, 1).health = 1e6
      const beast = add(world, 'beast', null, MIDDLE)
      beast.health = 1
      for (const id of [0, 1]) champion(world, id).task = { do: 'attack', target: beast.id }
      match.tick()
      for (const id of [0, 1]) won[id]! += world.players.get(id as PlayerId)!.stats.kills
    }
    same('shared', won, [10, 10])
  },

  'a move Order walks past enemies without fighting': () => {
    const { world, match } = field()
    const it = champion(world, 0)
    put(it, at(-150))
    match.tick()
    const grunt = add(world, 'grunt', 1, at(0, 60))
    calm(grunt)
    match.send(BLUE, { type: 'move', to: at(150) })
    run(match, 2.2)
    same('untouched', grunt.health, grunt.maxHealth)
  },

  'attack-move fights on the way, then carries on': () => {
    const { world, match } = field()
    const it = champion(world, 0)
    put(it, at(-200))
    match.tick()
    const grunt = add(world, 'grunt', 1, at(0, 50))
    match.send(BLUE, { type: 'attackMove', to: at(250) })
    run(match, 14)
    check('killed it', !world.entities.has(grunt.id))
    check('got there', away(it, at(250)) < 30)
    same('and finished', it.task.do, 'idle')
  },

  'an attack Order follows its target': () => {
    const { world, match } = field()
    const it = champion(world, 0)
    put(it, at(-150))
    const prey = add(world, 'grunt', 1, at(100))
    calm(prey)
    prey.maxHealth = prey.health = 1e5
    match.tick()
    match.send(RED, { type: 'move', to: at(500), units: [prey.id] })
    match.send(BLUE, { type: 'attack', target: prey.id })
    run(match, 5)
    check('followed', it.x > MIDDLE.x + 200)
    check('hit it', prey.health < prey.maxHealth)
  },

  'losing sight of a target ends the attack': () => {
    const { world, match } = field()
    const it = champion(world, 0)
    put(it, MIDDLE)
    const prey = add(world, 'grunt', 1, at(120))
    match.tick()
    match.send(BLUE, { type: 'attack', target: prey.id })
    match.tick()
    put(prey, at(900))
    run(match, 0.2)
    same('idle', it.task.do, 'idle')
  },

  "only what's seen, or a remembered building, can be attacked": () => {
    const { world, match } = field()
    const hidden = add(world, 'grunt', 1, at(0))
    match.send(BLUE, { type: 'attack', target: hidden.id })
    match.tick()
    same('refused', champion(world, 0).task.do, 'idle')
    match.send(BLUE, { type: 'attack', target: world.teams[1].core })
    match.tick()
    same("nor the enemy Core, which nobody has found", champion(world, 0).task.do, 'idle')
    const core = world.entities.get(world.teams[1].core)!
    const scout = add(world, 'grunt', 0, { x: core.x - 200, y: core.y })
    match.tick()
    world.entities.delete(scout.id)
    match.tick()
    match.send(BLUE, { type: 'attack', target: core.id })
    match.tick()
    same('once it has been seen', champion(world, 0).task.do, 'attack')
  },

  'an idle Unit fights what comes near, then goes back to where it was left': () => {
    const { world, match } = field()
    const guard = add(world, 'grunt', 0, MIDDLE)
    const other = add(world, 'grunt', 1, at(200))
    other.health = 6
    calm(other)
    run(match, 9)
    check('killed it', !world.entities.has(other.id))
    check('went back', away(guard, MIDDLE) <= TUNING.fight.returnBeyond)
  },

  "an idle Unit doesn't chase past its leash": () => {
    const { world, match } = field()
    const guard = add(world, 'grunt', 0, MIDDLE)
    const runner = add(world, 'grunt', 1, at(120))
    calm(runner)
    runner.maxHealth = runner.health = 1e5
    match.tick()
    match.send(RED, { type: 'move', to: at(1100), units: [runner.id] })
    let furthest = 0
    for (let i = 0; i < 12 * TICKS_PER_SECOND; i++) {
      match.tick()
      furthest = Math.max(furthest, away(guard, MIDDLE))
    }
    check(`within its leash, not ${Math.round(furthest)}`, furthest < TUNING.fight.leash + 10)
  },

  'idle Army Units leave distant monsters alone': () => {
    const { world, match } = field()
    const grunt = add(world, 'grunt', 0, MIDDLE)
    const beast = add(world, 'beast', null, at(180))
    run(match, 3)
    same('untouched', beast.health, beast.maxHealth)
    same('stayed', { x: grunt.x, y: grunt.y }, MIDDLE)
  },

  'what it cannot see never keeps a Unit from what it can': () => {
    const { world, match } = field()
    const eye = add(world, 'grunt', 0, at(3, 7))
    tickVision(world)
    // somewhere it would notice, but can't see
    let hidden: Point | null = null
    for (let angle = 0; angle < Math.PI * 2 && !hidden; angle += 0.01) {
      const spot = { x: eye.x + Math.cos(angle) * 242, y: eye.y + Math.sin(angle) * 242 }
      if (!canSee(world.map, world.teams[0], { ...spot, shape: 'body', kind: 'grunt' })) hidden = spot
    }
    check('found one', hidden !== null)
    calm(add(world, 'grunt', 1, hidden!))
    const tower = addBuilding(world, 'tower', 1, null, tile(MID.x - 6, MID.y))
    tower.readyAt = Infinity
    match.tick()
    same('goes for the Tower', eye.target, tower.id)
  },

  'ties go to what is further forward, whichever way a Team faces': () => {
    check('facing right', wins(at(10), at(-10), 1) && !wins(at(-10), at(10), 1))
    check('facing left', wins(at(-10), at(10), -1) && !wins(at(10), at(-10), -1))
    check('then to one side, turned', wins(at(0, 10), at(0, -10), 1) && wins(at(0, -10), at(0, 10), -1))
  },

  'nobody can be told to attack their own side': () => {
    const { world, match } = field()
    const friend = add(world, 'grunt', 0, { x: 700, y: 1200 })
    match.send(BLUE, { type: 'attack', target: friend.id })
    match.tick()
    same('refused', champion(world, 0).task.do, 'idle')
  },

  'only your own Units take your Orders': () => {
    const { world, match } = field()
    const theirs = add(world, 'grunt', 1, MIDDLE)
    match.send(BLUE, { type: 'move', to: at(300), units: [theirs.id] })
    match.tick()
    same('unmoved', theirs.task.do, 'idle')
  },

  'a group stands in rows round where it was sent': () => {
    const { world, match } = field()
    const group = Array.from({ length: 9 }, (_, i) => add(world, 'grunt', 0, at(-400 + i * 25)))
    match.send(BLUE, { type: 'move', to: at(0, 150), units: group.map((g) => g.id) })
    run(match, 9)
    group.forEach((a, i) => { for (const b of group.slice(i + 1)) check('spaced', away(a, b) > 20) })
    for (const a of group) check('there', away(a, at(0, 150)) < 120)
  },

  'different Units can be ordered in the same tick': () => {
    const { world, match } = field()
    const a = add(world, 'grunt', 0, at(-100))
    const b = add(world, 'grunt', 0, at(100))
    match.send(BLUE, { type: 'move', to: at(-300), units: [a.id] })
    match.send(BLUE, { type: 'move', to: at(300), units: [b.id] })
    match.tick()
    same('both', [a.task.do, b.task.do], ['move', 'move'])
  },

  'Q, Bolt: three times damage to everything in its path': () => {
    const { world, match } = field()
    put(champion(world, 0), MIDDLE)
    const victims = [add(world, 'grunt', 1, at(200)), add(world, 'grunt', 1, at(280)), add(world, 'beast', null, at(360))]
    for (const it of victims) calm(it)
    champion(world, 0).readyAt = Infinity
    match.tick()
    match.send(BLUE, { type: 'cast', slot: 'q', to: at(500) })
    run(match, 0.8)
    near('Army Units take 55%', 105 - victims[0]!.health, 72 * 0.55, 1e-6)
    near('and those behind', 105 - victims[1]!.health, 72 * 0.55, 1e-6)
    near('monsters in full', 120 - victims[2]!.health, 72, 1e-6)
  },

  'W, Slam: hurts and slows everything around you': () => {
    const { world, match } = field()
    put(champion(world, 0), MIDDLE)
    champion(world, 0).readyAt = Infinity
    const near1 = add(world, 'grunt', 1, at(100))
    const far = add(world, 'grunt', 1, at(200))
    calm(near1)
    calm(far)
    match.send(BLUE, { type: 'cast', slot: 'w', to: MIDDLE })
    match.tick()
    near('hurt', 105 - near1.health, 24 * 2.2 * 0.55, 1e-6)
    check('slowed', near1.slowUntil > world.tick)
    same('out of range', far.health, 105)
  },

  'abilities do half to buildings': () => {
    const { world, match } = field()
    put(champion(world, 0), { x: MIDDLE.x + 110, y: MIDDLE.y })
    champion(world, 0).readyAt = Infinity
    const tower = addBuilding(world, 'tower', 1, null, tile(MID.x, MID.y))
    tower.readyAt = Infinity
    match.send(BLUE, { type: 'cast', slot: 'w', to: MIDDLE })
    match.tick()
    near('half', tower.maxHealth - tower.health, 24 * 2.2 * 0.5, 1e-6)
  },

  'an ability waits for its cooldown': () => {
    const { world, match } = field()
    put(champion(world, 0), MIDDLE)
    match.send(BLUE, { type: 'cast', slot: 'q', to: at(400) })
    match.tick()
    same('one Bolt', world.bolts.length, 1)
    match.send(BLUE, { type: 'cast', slot: 'q', to: at(400) })
    match.tick()
    same('still one', world.bolts.length, 1)
    same('ready in 6 seconds', world.players.get(BLUE)!.ready.q, 1 + ticks(ABILITIES.bolt.cooldown))
  },

  'an ability that goes nowhere does not turn its Champion': () => {
    const { world, match } = field()
    const it = champion(world, 0)
    put(it, MIDDLE)
    it.facing = 1
    match.send(BLUE, { type: 'cast', slot: 'w', to: { x: 0, y: 0 } })
    match.tick()
    same('as it was', it.facing, 1)
  },

  'E and R need talents, outside the Combat test': () => {
    const { world, match } = field()
    const it = champion(world, 0)
    put(it, MIDDLE)
    for (const slot of ['e', 'r'] as const) match.send(BLUE, { type: 'cast', slot, to: at(200) })
    match.tick()
    same('nothing', [it.x, world.meteors.length], [MIDDLE.x, 0])
  },

  'E, Dash: up to 230 pixels, over rocks': () => {
    const { world, match } = field()
    world.players.get(BLUE)!.abilities.e = 'dash'
    const it = champion(world, 0)
    put(it, MIDDLE)
    world.map.rocks = [{ x: MID.x + 2, y: MID.y - 3, w: 1, h: 6 }]
    world.terrain.solid[25 * world.map.width + 42] = 1
    world.terrain.roomy.fill(0)
    match.send(BLUE, { type: 'cast', slot: 'e', to: at(700) })
    match.tick()
    near('jumped', it.x - MIDDLE.x, 230, 1e-6)
  },

  'E, War cry: your own Units nearby move and hit 35% faster': () => {
    const { world, match } = field([person(0), person(0), person(1)])
    world.players.get(BLUE)!.abilities.e = 'warCry'
    put(champion(world, 0), MIDDLE)
    put(champion(world, 1), { x: 300, y: 300 })
    const mine = addBody(world, 'grunt', 0, BLUE, at(50))
    const mates = addBody(world, 'grunt', 0, 1 as PlayerId, at(-50))
    match.send(BLUE, { type: 'cast', slot: 'e', to: MIDDLE })
    match.tick()
    check('mine', mine.cryUntil > world.tick)
    same("not a teammate's", mates.cryUntil, 0)
  },

  'R, Meteor: lands after 0.9 seconds for seven times damage': () => {
    const { world, match } = field()
    world.players.get(BLUE)!.abilities.r = 'meteor'
    put(champion(world, 0), MIDDLE)
    const victim = add(world, 'brute', null, at(400))
    calm(victim)
    match.send(BLUE, { type: 'cast', slot: 'r', to: at(400) })
    match.tick()
    run(match, 0.8)
    same('not yet', victim.health, victim.maxHealth)
    run(match, 0.2)
    near('then', victim.maxHealth - victim.health, 24 * 7, 1e-6)
  },

  'R, Rage: twice as fast, and heals from every hit': () => {
    const { world, match } = field()
    world.players.get(BLUE)!.abilities.r = 'rage'
    const it = champion(world, 0)
    put(it, MIDDLE)
    it.health = 100
    it.hitAt = 0
    const victim = add(world, 'grunt', 1, at(60))
    calm(victim)
    victim.maxHealth = victim.health = 1000
    match.send(BLUE, { type: 'cast', slot: 'r', to: MIDDLE })
    for (let i = 0; i < ticks(0.4) + 1; i++) match.tick()
    same('two hits', victim.health, 1000 - 48)
    near('healed', it.health, 100 + 2 * 24 * 0.4, 1e-6)
  },

  'a Champion heals fast by its Core, and slowly when left alone': () => {
    const { world, match } = field()
    const home = champion(world, 0)
    home.health = 100
    const out = champion(world, 1)
    put(out, MIDDLE)
    out.health = 100
    run(match, 1)
    near('at home, 8% a second', home.health - 100, BODIES.champion.health * 0.08, 0.01)
    near('away, 1% a second', out.health - 100, BODIES.champion.health * 0.01, 0.01)
  },

  'a Champion that falls comes back at its Core, later as the match goes on': () => {
    for (const [minute, down] of [[0, 8], [5, 16], [30, 45]] as const) {
      const { world, match } = field()
      world.tick = minute * 60 * TICKS_PER_SECOND
      const it = champion(world, 0)
      put(it, MIDDLE)
      it.health = 1
      it.readyAt = Infinity
      const killer = add(world, 'grunt', 1, at(40))
      match.tick()
      const player = world.players.get(BLUE)!
      near(`down at ${minute} minutes`, (player.respawnAt! - world.tick) / TICKS_PER_SECOND, down, 0.1)
      same('a death', player.stats.deaths, 1)
      world.entities.delete(killer.id)
      run(match, down + 0.2)
      const back = champion(world, 0)
      check('back at home', away(back, world.entities.get(world.teams[0].core)!) < 200)
      same('full health', back.health, back.maxHealth)
    }
  },

  'Camps hold two or three Beasts, or a Brute and a Beast': () => {
    const world = createWorld(9, [person(0), person(1)])
    matchFrom(world)
    for (const camp of world.camps) {
      const kinds = camp.monsters.map((id) => world.entities.get(id)!.kind).sort().join()
      same(camp.kind, kinds, camp.kind === 'brute' ? 'beast,brute' : camp.kind === 'beasts2' ? 'beast,beast' : 'beast,beast,beast')
    }
  },

  'monsters leave you alone until you come near, then the pack joins in': () => {
    const { world, match } = field()
    const it = champion(world, 0)
    put(it, at(0, 400))
    const a = add(world, 'beast', null, MIDDLE)
    const b = add(world, 'beast', null, at(50))
    run(match, 1)
    same('left alone', [a.target, b.target], [null, null])
    put(it, at(-100))
    run(match, 0.5)
    same('both', [a.target, b.target], [it.id, it.id])
  },

  'nobody shoves an enemy who stands still: a big monster fights its way through': () => {
    const { world, match } = field()
    const wall = [-1, 0, 1].map((i) => add(world, 'grunt', 0, at(60, i * 32)))
    for (const it of wall) {
      calm(it)
      it.maxHealth = it.health = 1e6
      it.task = { do: 'hold' }
      it.post = { x: it.x, y: it.y }
    }
    const before = wall.map(({ x, y }) => ({ x, y }))
    const archer = add(world, 'archer', 0, at(170))
    calm(archer)
    const brute = add(world, 'brute', null, MIDDLE)
    brute.target = archer.id
    let furthest = 0
    for (let i = 0; i < 5 * TICKS_PER_SECOND; i++) {
      match.tick()
      wall.forEach((it, n) => { furthest = Math.max(furthest, away(it, before[n]!)) })
    }
    check(`pushed no more than ${furthest.toFixed(1)}`, furthest < 3)
    check('it hits who is in the way', wall.some((it) => it.health < it.maxHealth))
    same('and not the one behind', archer.health, archer.maxHealth)
  },

  'Archers stepping back lead a monster on, and it never turns back and forth between them and home': () => {
    const { world, match } = field()
    const brute = add(world, 'brute', null, MIDDLE)
    brute.maxHealth = brute.health = 1e5
    const archers = [-1, 0, 1].map((i) => add(world, 'archer', 0, at(-170, i * 32)))
    for (const it of archers) it.task = { do: 'attack', target: brute.id }
    let turns = 0
    let home = false
    let furthest = 0
    for (let i = 0; i < 15 * TICKS_PER_SECOND; i++) {
      match.tick()
      const now = brute.errand === 'home'
      if (now && !home) turns++
      home = now
      furthest = Math.max(furthest, away(brute, MIDDLE))
    }
    check(`it comes ${Math.round(furthest)} after them`, furthest > TUNING.monsters.leash)
    check('and no further than it may', furthest <= TUNING.monsters.leashFighting + 5)
    check(`${turns} turns`, turns <= 1)
  },

  'a monster gives up past its leash, walks home and heals': () => {
    const { world, match } = field()
    const beast = add(world, 'beast', null, MIDDLE)
    beast.x += TUNING.monsters.leash + 5
    beast.health = 10
    run(match, 12)
    check('home', away(beast, MIDDLE) <= TUNING.monsters.homeWithin + 1)
    same('healed', beast.health, beast.maxHealth)
  },

  'a cleared Camp comes back after 40 seconds, unless someone is standing there': () => {
    const world = createWorld(9, [person(0), person(1)])
    const match = matchFrom(world)
    const camp = world.camps[0]!
    for (const id of camp.monsters) world.entities.delete(id)
    run(match, 39)
    check('not yet', camp.monsters.every((id) => !world.entities.has(id)))
    run(match, 2)
    check('back', camp.monsters.every((id) => world.entities.has(id)))
    for (const id of camp.monsters) world.entities.delete(id)
    const guard = addBody(world, 'grunt', 0, BLUE, camp.at)
    run(match, 43)
    check('waiting', camp.monsters.every((id) => !world.entities.has(id)))
    world.entities.delete(guard.id)
    run(match, 1)
    check('then back', camp.monsters.every((id) => world.entities.has(id)))
  },

  'later monsters are stronger': () => {
    const world = createWorld(9, [person(0), person(1)])
    world.tick = 900 * TICKS_PER_SECOND
    const camp = world.camps[0]!
    const match = matchFrom(world)
    camp.backAt = world.tick + 1
    match.tick()
    const health = world.entities.get(camp.monsters[0]!)!.maxHealth
    const kind = world.entities.get(camp.monsters[0]!)!.kind as 'beast' | 'brute'
    near('twice at 15 minutes', health, BODIES[kind].health * 2, 0.2)
  },

  'time changes nothing: late in a match buildings are as strong as at first': () => {
    const taken = [0, 15, 40].map((minutes) => {
      const { world, match } = field()
      const tower = addBuilding(world, 'tower', 1, null, tile(MID.x, MID.y))
      tower.readyAt = Infinity
      world.tick = ticks(minutes * 60)
      world.bigMonster.backAt = Infinity
      world.hits.push({ victim: tower.id, amount: 100, team: 0, player: BLUE, by: tower.id, byKind: 'giant' })
      match.tick()
      return [tower.maxHealth - tower.health, damageOf(world, tower)]
    })
    same('alike', taken, [[100, 20], [100, 20], [100, 20]])
  },

  'destroying a building frees the ground it stood on': () => {
    const { world, match } = field()
    const tower = addBuilding(world, 'tower', 1, null, tile(MID.x + 3, MID.y))
    tower.readyAt = Infinity
    tower.health = 1
    const grunt = add(world, 'grunt', 0, tile(MID.x + 1, MID.y))
    const index = (MID.y - 1) * world.map.width + MID.x + 2
    same('solid', world.terrain.solid[index], 1)
    grunt.task = { do: 'attack', target: tower.id }
    match.tick()
    same('free', world.terrain.solid[index], 0)
  },

  'destroying the enemy Core wins, and the match stops': () => {
    for (const winner of [0, 1] as const) {
      const { world, match } = field()
      const core = world.entities.get(world.teams[(1 - winner) as TeamId].core)!
      core.health = 1
      const grunt = add(world, 'grunt', winner, { x: core.x + 110, y: core.y + 10 })
      grunt.task = { do: 'attack', target: core.id }
      match.tick()
      match.tick()
      same('winner', world.winner, winner)
      for (const player of [BLUE, RED]) same('both are told', match.view(player).result?.winner, winner)
      const tick = world.tick
      match.tick()
      same('stopped', world.tick, tick)
    }
  },

  'both Cores in the same tick is a draw': () => {
    const { world, match } = field()
    for (const team of [0, 1] as const) {
      const core = world.entities.get(world.teams[(1 - team) as TeamId].core)!
      core.health = 1
      const grunt = add(world, 'grunt', team, { x: core.x + 110, y: core.y + 10 })
      grunt.task = { do: 'attack', target: core.id }
    }
    match.tick()
    match.tick()
    same('draw', world.winner, 'draw')
  },

  'the Combat test gives both Teams 30 more Grunts, a Tower, four abilities and weaker Cores': () => {
    const world = createWorld(3, [person(0), person(1)], undefined, 'dash')
    for (const team of [0, 1] as const) {
      const own = [...world.entities.values()].filter((e) => e.team === team)
      same('Grunts', own.filter((e) => e.kind === 'grunt').length, 36)
      same('Towers', own.filter((e) => e.kind === 'tower').length, 1)
      same('Core', world.entities.get(world.teams[team].core)!.maxHealth, 800)
      same('abilities', world.players.get(team as number as PlayerId)!.abilities, { q: 'bolt', w: 'slam', e: 'dash', r: 'meteor' })
    }
  },

  'a normal match has none of the Combat test': () => {
    const match = createMatch(3, [person(0), person(1)])
    const view = match.view(BLUE)
    same('off', [view.test, view.you.abilities.e, view.entities.filter((e) => e.kind === 'tower').length], ['off', null, 0])
  },

  'a match can be fought from the start to a win, by either Team': () => {
    for (const attacker of [0, 1] as const) {
      const world = createWorld(17, [person(0), person(1)], undefined, 'dash')
      const match = matchFrom(world)
      const player = attacker as number as PlayerId
      // nobody home: the defenders are away
      for (const entity of world.entities.values())
        if (entity.shape === 'body' && entity.team !== null && entity.team !== attacker) world.entities.delete(entity.id)
      const units = [...world.entities.values()].filter((e) => e.owner === player).map((e) => e.id)
      const core = world.entities.get(world.teams[(1 - attacker) as TeamId].core)!
      match.send(player, { type: 'attackMove', to: { x: core.x, y: core.y }, units })
      for (let i = 0; i < 240 * TICKS_PER_SECOND && world.winner === null; i++) match.tick()
      same(`Team ${attacker} wins`, world.winner, attacker)
    }
  },
}

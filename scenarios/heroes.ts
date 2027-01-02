// The five heroes: their own stats, abilities and Hero Branches.

import { ticks, type PlayerId, type Point } from '../src/sim/basics.ts'
import { pickHeroes } from '../src/ai/heroes.ts'
import { ARMY_PAIRS } from '../src/sim/content/army-abilities.ts'
import { ABILITIES, CHANGES, isMade, MADE, madeFor, type MadeKind, type Slot } from '../src/sim/content/abilities.ts'
import { HERO, HEROES, type HeroKind } from '../src/sim/content/heroes.ts'
import { bodyOf, type BodyKind } from '../src/sim/content/kinds.ts'
import { HERO_TREES, stepsOf, type TalentId } from '../src/sim/content/talents.ts'
import { GEAR_ABILITIES } from '../src/sim/content/gear.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { createRandom } from '../src/sim/random.ts'
import { damageOf, maxHealthOf, reachOf, sightOf } from '../src/sim/systems/stats.ts'
import { tickMovement } from '../src/sim/systems/movement.ts'
import { tickVision } from '../src/sim/systems/vision.ts'
import { addBody, type Body } from '../src/sim/world.ts'
import { away, champion, check, MID, MIDDLE, near, openWorld, person, put, same, startServer, type Scenarios } from './harness.ts'
import { BLUE, yard } from './yard.ts'

const RED = 1 as PlayerId

/** A hero of Blue's in the middle of a bare map, with everything learned that's asked for. */
function arena(hero: HeroKind, ...talents: TalentId[]) {
  const it = yard([{ ...person(0), hero }, person(1)])
  const me = champion(it.world, 0)
  put(me, MIDDLE)
  me.readyAt = Infinity // only its abilities
  it.player().picks.push(...talents)
  const { e, r } = HERO[hero]
  it.player().abilities.e = e.find((id) => talents.includes(id)) ?? e[0]
  it.player().abilities.r = r.find((id) => talents.includes(id)) ?? r[0]
  me.maxHealth = me.health = maxHealthOf(it.world, me)
  const place = (dx: number, dy = 0): Point => ({ x: MIDDLE.x + dx, y: MIDDLE.y + dy })
  const add = (kind: BodyKind, team: 0 | 1, dx: number, dy = 0): Body => {
    const body = addBody(it.world, kind, team, team === 0 ? BLUE : RED, place(dx, dy))
    body.readyAt = Infinity
    tickVision(it.world)
    return body
  }
  return { ...it, me, place, add, cast: (slot: Slot, dx: number, dy = 0) => it.ask({ type: 'cast', slot, to: place(dx, dy) }) }
}

const lost = (body: Body): number => body.maxHealth - body.health

export const heroes: Scenarios = {
  'every hero has stats of its own, four abilities and six Steps of its own at the same costs': () => {
    for (const hero of HEROES) {
      same(hero, HERO_TREES[hero].map((step) => [step.points, step.options.length]), HERO_TREES.champion.map((step) => [step.points, step.options.length]))
      for (const pair of [HERO[hero].e, HERO[hero].r]) for (const id of pair) check(`${id} is its talent`, HERO_TREES[hero].some((step) => step.options.some((talent) => talent.id === id)))
      same(`${hero} is a Champion`, bodyOf(hero).role, 'champion')
    }
    same('no two alike', new Set(HEROES.map((hero) => JSON.stringify(bodyOf(hero)))).size, HEROES.length)
    const used: string[] = HEROES.flatMap((hero) => [HERO[hero].q, HERO[hero].w, ...HERO[hero].e, ...HERO[hero].r])
    used.push(...Object.keys(GEAR_ABILITIES), 'rush', ...ARMY_PAIRS.w, ...ARMY_PAIRS.e, ...ARMY_PAIRS.r)
    same('every ability is a hero\'s, Gear\'s or the Army\'s, once', [...used].sort(), Object.keys(ABILITIES).sort())
  },

  'every talent that changes an ability does': () => {
    for (const { talent, of } of CHANGES) for (const kind of of) check(`${talent} on ${kind}`, JSON.stringify(madeFor(kind, [talent])) !== JSON.stringify(MADE[kind]))
  },

  "another hero's talents can't be bought": () => {
    const it = arena('bulwark')
    it.player().points = 5
    same('refused', it.ask({ type: 'talent', talent: 'brawler' }), ["That's another hero's"])
    same('its own', it.ask({ type: 'talent', talent: 'thickPlate' }), [])
  },

  'E and R come with the talents, for every hero': () => {
    for (const hero of HEROES) {
      for (const choice of [0, 1] as const) {
        const it = yard([{ ...person(0), hero }, person(1)])
        it.player().points = 20
        same('none yet', [it.player().abilities.e, it.player().abilities.r], [null, null])
        for (const step of stepsOf(hero, 'hero')) same(hero, it.ask({ type: 'talent', talent: (step.options[choice] ?? step.options[0]!).id }), [])
        same(hero, [it.player().abilities.e, it.player().abilities.r], [HERO[hero].e[choice], HERO[hero].r[choice]])
      }
    }
  },

  'every ability can be used, does something, and waits': () => {
    for (const hero of HEROES) {
      for (const choice of [0, 1] as const) {
        for (const slot of ['q', 'w', 'e', 'r'] as const) {
          const it = arena(hero, HERO[hero].e[choice], HERO[hero].r[choice])
          it.me.health = it.me.maxHealth / 2
          const foe = it.add('brute', 1, 60)
          const friend = it.add('grunt', 0, 50, 30)
          friend.health = 20
          const house = it.stand('rock', { x: MID.x + 1, y: MID.y + 1 })
          house.health = 50
          const before = JSON.stringify([it.me.x, foe.x, foe.health, foe.slowUntil, foe.stunUntil, foe.tauntUntil, friend.health, it.me.cryUntil, it.me.rageUntil, it.me.barrier, it.me.domeUntil, friend.cryUntil, house.health, house.overclockUntil, it.world.entities.size])
          const kind = it.player().abilities[slot]!
          it.cast(slot, 60)
          // a trap lies a while first, and a bolt flies
          it.run(1.6)
          const after = JSON.stringify([it.me.x, foe.x, foe.health, foe.slowUntil, foe.stunUntil, foe.tauntUntil, friend.health, it.me.cryUntil, it.me.rageUntil, it.me.barrier, it.me.domeUntil, friend.cryUntil, house.health, house.overclockUntil, it.world.entities.size])
          check(`${kind} does something`, before !== after)
          near(`${kind} waits`, it.player().ready[slot], 1 + ticks(ABILITIES[kind].cooldown), 2)
        }
      }
    }
  },

  'Charge: lands by the mouse, hurts, and throws back': () => {
    const it = arena('bulwark')
    const foe = it.add('brute', 1, 230)
    it.cast('q', 180)
    near('there', it.me.x - MIDDLE.x, 180, 1)
    near('thrown', foe.x - MIDDLE.x, 230 + MADE.charge.push!, 1)
    near('hurt', lost(foe), 22 * 1.8, 1e-6)
  },

  'challenged by both Teams in the same tick, a monster goes for the nearer, whoever is listed last': () => {
    for (const nearer of [0, 1] as const) {
      // the Teams take turns at going first, so one tick and the next
      for (const wait of [0, 1]) {
        const it = yard([{ ...person(0), hero: 'bulwark' }, { ...person(1), hero: 'bulwark' }])
        for (const player of it.world.players.values()) player.abilities.e = 'challenge'
        const both = [champion(it.world, 0), champion(it.world, 1)] as const
        put(both[0], { x: MIDDLE.x - (nearer === 0 ? 90 : 120), y: MIDDLE.y })
        put(both[1], { x: MIDDLE.x + (nearer === 1 ? 90 : 120), y: MIDDLE.y })
        const beast = addBody(it.world, 'beast', null, null, MIDDLE)
        for (let i = 0; i < wait; i++) it.match.tick()
        for (const player of [BLUE, RED]) it.match.send(player, { type: 'cast', slot: 'e', to: MIDDLE })
        it.match.tick()
        check('both used it', [BLUE, RED].every((id) => it.world.players.get(id)!.ready.e > it.world.tick))
        same(`Team ${nearer} nearer, tick ${it.world.tick}`, beast.tauntedBy, both[nearer].id)
      }
    }
  },

  'landing exactly on a monster throws both apart the same way for either Team': () => {
    const ends = ([0, 1] as const).map((team) => {
      const world = openWorld()
      const hero = champion(world, team)
      const { forward } = world.teams[team]
      // the monster is listed first, or last
      return [true, false].map((first) => {
        const monster = addBody(world, 'beast', null, null, MIDDLE)
        monster.readyAt = hero.readyAt = Infinity
        put(hero, MIDDLE)
        if (first) {
          world.entities.delete(hero.id)
          world.entities.set(hero.id, hero)
        }
        tickMovement(world)
        world.entities.delete(monster.id)
        return [(hero.x - MIDDLE.x) * forward, (monster.x - MIDDLE.x) * forward]
      })
    })
    same('alike', ends[1], ends[0])
    same('however they are listed', ends[0]![1], ends[0]![0])
  },

  'nobody is thrown into a rock': () => {
    const it = arena('bulwark', 'avalanche')
    it.world.map.rocks = [{ x: MID.x + 3, y: MID.y - 5, w: 2, h: 10 }]
    it.world.terrain.solid.fill(0)
    const foe = it.add('grunt', 1, 70)
    foe.health = foe.maxHealth = 1000
    for (let y = MID.y - 5; y < MID.y + 5; y++) it.world.teams[1].footing.solid[y * it.world.map.width + MID.x + 3] = 1
    it.world.teams[1].footing.roomy.fill(0)
    it.cast('r', 0)
    it.run(0.8)
    check(`stopped short: ${foe.x - MIDDLE.x}`, foe.x < (MID.x + 3) * 40)
  },

  'Brace: a barrier takes damage first, and wears off': () => {
    const it = arena('bulwark')
    const friend = it.add('grunt', 0, 60)
    const far = it.add('grunt', 0, 400)
    it.cast('w', 0)
    const most = it.me.maxHealth * MADE.brace.barrier!
    near('friend', friend.barrier, most, 1e-6)
    same('not far off', far.barrier, 0)
    const hit = (amount: number) => it.world.hits.push({ victim: friend.id, amount, team: 1, player: RED, by: friend.id, byKind: 'grunt' })
    hit(most - 10)
    it.match.tick()
    same('unhurt', lost(friend), 0)
    hit(30)
    it.match.tick()
    near('the rest', lost(friend), 20, 1e-6)
    it.cast('w', 0)
    it.run(6)
    hit(10)
    it.match.tick()
    near('worn off', lost(friend), 30, 1e-6)
  },

  'Challenge: Units have to fight the Bulwark, whatever they were told': () => {
    const it = arena('bulwark', 'challenge')
    const foe = it.add('grunt', 1, 150)
    foe.task = { do: 'move', to: it.place(900) }
    it.cast('e', 0)
    it.run(1)
    check('coming', away(foe, it.me) < 130)
    it.run(4)
    check('then on its way', foe.x > MIDDLE.x + 200)
  },

  'Bastion: friends inside take half damage': () => {
    const it = arena('bulwark', 'bastion')
    const [inside, outside] = [it.add('giant', 0, 60), it.add('giant', 0, 500)]
    it.cast('r', 0)
    for (const victim of [inside, outside]) it.world.hits.push({ victim: victim.id, amount: 40, team: 1, player: RED, by: victim.id, byKind: 'grunt' })
    it.match.tick()
    same('half', [lost(inside), lost(outside)], [20, 40])
    it.run(9)
    same('and it ends', it.world.zones.length, 0)
  },

  'Spikes give a quarter back to who hits from close by, once': () => {
    const it = arena('bulwark', 'spikes')
    const foe = it.add('grunt', 1, 40)
    it.world.hits.push({ victim: it.me.id, amount: 40, team: 1, player: RED, by: foe.id, byKind: 'grunt' })
    it.match.tick()
    it.match.tick()
    near('back', lost(foe), 10, 1e-6)
    it.run(1)
    near('only once', lost(foe), 10, 1e-6)
  },

  'Snare: the other Team never sees it, and it holds whoever steps on it': () => {
    const it = arena('longshot')
    it.cast('w', 200)
    const foe = it.add('grunt', 1, 420)
    foe.health = foe.maxHealth = 500
    it.run(1)
    same('Blue sees its own', it.match.view(BLUE).zones.length, 1)
    same('Red, right beside it, does not', it.match.view(RED).zones.length, 0)
    foe.task = { do: 'move', to: it.place(0) }
    let held = false
    for (let i = 0; i < ticks(4) && !held; i++) {
      it.match.tick()
      held = foe.stunUntil > it.world.tick
    }
    check('held', held && foe.x > MIDDLE.x + 180)
    same('used up', it.world.zones.length, 0)
  },

  'at most three Snares, and the oldest goes': () => {
    const it = arena('longshot')
    for (let i = 0; i < 4; i++) {
      it.player().ready.w = 0
      it.cast('w', 100, i * 60 - 90)
    }
    same('three', it.world.zones.map((zone) => zone.y - MIDDLE.y).every((y) => y > -80) && it.world.zones.length, 3)
  },

  'Vault: away from the mouse': () => {
    const it = arena('longshot', 'vault')
    it.cast('e', 300)
    near('back', it.me.x - MIDDLE.x, -MADE.vault.jump!, 1)
  },

  'Mending bolt: heals friends and hurts enemies on its way': () => {
    const it = arena('mender')
    const friend = it.add('giant', 0, 150)
    friend.health = 100
    const foe = it.add('brute', 1, 280)
    it.cast('q', 400)
    it.run(1)
    near('healed', friend.health, 100 + 17 * 4.5, 1e-6)
    near('hurt', lost(foe), 17 * 2, 1e-6)
  },

  'Lifeline: only the most hurt friend': () => {
    const it = arena('mender', 'lifeline')
    const [a, b] = [it.add('giant', 0, 100), it.add('giant', 0, -100)]
    a.health = 300
    b.health = 200
    it.cast('e', 0)
    same('one', [a.health, b.health], [300, 200 + a.maxHealth * 0.35])
  },

  'Selfless heals the Mender by part of what it heals': () => {
    const it = arena('mender', 'lifeline', 'selfless')
    const friend = it.add('giant', 0, 100)
    friend.health = 200
    it.me.health = 400
    it.cast('e', 0)
    near('healed', it.me.health, 400 + friend.maxHealth * 0.35 * TUNING.growth.selfless, 0.5)
  },

  'Turrets shoot, take no Orders, wear out, and there are two at most': () => {
    const it = arena('tinker')
    for (const dy of [-60, 0, 60]) {
      it.player().ready.q = 0
      it.cast('q', 100, dy)
    }
    const turrets = () => [...it.world.entities.values()].filter((e): e is Body => e.kind === 'turret')
    same('two', turrets().length, 2)
    const foe = it.add('brute', 1, 220)
    const at = turrets().map(({ x, y }) => ({ x, y }))
    it.ask({ type: 'move', to: it.place(-400), units: turrets().map((e) => e.id) })
    it.run(3)
    check('they shoot', lost(foe) > 0)
    same('and stay', turrets().map(({ x, y }) => ({ x, y })), at)
    it.run(MADE.turret.lasts!)
    same('worn out', turrets().length, 0)
    same('not a Unit lost', it.player().stats.lost, 0)
  },

  'a turret never stands on another': () => {
    const it = arena('tinker', 'mortar', 'extraParts')
    for (let i = 0; i < 3; i++) {
      it.player().ready.q = 0
      it.cast('q', 100)
    }
    it.cast('r', 100)
    const all = [...it.world.entities.values()].filter((e): e is Body => e.shape === 'body' && bodyOf(e.kind).role === 'turret')
    same('four', all.length, 4)
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => check('apart', away(a, b) >= bodyOf(a.kind).radius + bodyOf(b.kind).radius - 0.01)))
  },

  'Fail-safe: a broken turret explodes, on enemies only': () => {
    const it = arena('tinker', 'failSafe')
    it.cast('q', 100)
    const turret = [...it.world.entities.values()].find((e) => e.kind === 'turret')!
    const [foe, friend] = [it.add('brute', 1, 150), it.add('giant', 0, 60)]
    turret.readyAt = Infinity
    it.world.hits.push({ victim: turret.id, amount: 1e4, team: 1, player: RED, by: foe.id, byKind: 'brute' })
    it.match.tick()
    it.match.tick()
    it.match.tick()
    check('hurt', lost(foe) > 0)
    same('friend', lost(friend), 0)
  },

  'Repair pulse mends buildings, and Overclock hurries machines': () => {
    const it = arena('tinker', 'overclock')
    const collector = it.stand('rock', { x: MID.x + 1, y: MID.y + 1 })
    collector.health = 100
    it.cast('w', 0)
    near('mended', collector.health, 100 + collector.maxHealth * 0.2, 1e-6)
    it.cast('e', 0)
    it.run(2.1 / 1.6 + 0.1)
    same('made sooner', collector.ready, 1)
  },

  'Foreman hurries machines nearby, and Field engineer builds three times as fast': () => {
    const it = arena('tinker', 'foreman', 'fieldEngineer')
    const collector = it.stand('rock', { x: MID.x + 1, y: MID.y + 1 })
    it.run(2.1 / 1.3 + 0.1)
    same('made sooner', collector.ready, 1)
    const site = it.stand('miniCore', { x: MID.x - 3, y: MID.y + 1 })
    site.built = 0
    it.ask({ type: 'work', target: site.id })
    it.run(4.5)
    same('built in under 5 seconds, not 10', site.built, 1)
  },

  'the talents that change a Champion do': () => {
    const plain = (hero: HeroKind, ...talents: TalentId[]) => arena(hero, ...talents)
    const a = plain('bulwark', 'thickPlate')
    near('Thick plate', maxHealthOf(a.world, a.me), 880 * 1.2, 1e-6)
    const b = plain('longshot', 'longBarrel', 'spotter')
    same('Long barrel', reachOf(b.world, b.me), 215 + 70)
    near('Spotter', sightOf(b.world, b.me), 350 * 1.4, 1e-6)
    const c = plain('mender', 'thornStaff')
    near('Thorn staff', damageOf(c.world, c.me), 17 * 1.35, 1e-6)
  },

  'what is good against Champions is good against every hero': () => {
    for (const hero of HEROES) {
      const it = arena(hero)
      it.world.hits.push({ victim: it.me.id, amount: 10, team: 1, player: RED, by: it.me.id, byKind: 'archer' })
      it.match.tick()
      near(hero, lost(it.me), 14, 0.5)
    }
  },

  'people pick their hero in the lobby, and the Host picks for AI seats': () => {
    const game = startServer()
    const { blue, red } = { blue: game.connect('Blue', 0), red: game.connect('Red', 1) }
    blue.say({ type: 'hero', hero: 'tinker' })
    red.say({ type: 'setSeatHero', team: 0, seat: 1, hero: 'mender' })
    same('not a guest', blue.state.lobby?.seats[0][1]?.hero, null)
    blue.say({ type: 'setSeat', team: 0, seat: 1, kind: 'ai' })
    blue.say({ type: 'setSeatHero', team: 0, seat: 1, hero: 'mender' })
    blue.say({ type: 'start' })
    same('everyone is told', red.view.players.map((player) => player.hero), ['tinker', 'mender', 'champion'])
    same('and stands there', champion(game.worlds[0]!, 0).kind, 'tinker')
    blue.say({ type: 'hero', hero: 'bulwark' })
    game.update()
    same('not during a match', champion(game.worlds[0]!, 0).kind, 'tinker')
  },

  'computer players are someone different from their teammates, who suits them': () => {
    for (let seed = 0; seed < 30; seed++) {
      const bots = [{ ...person(0), hero: 'mender' as const }, ...Array.from({ length: 4 }, () => ({ name: 'AI', team: 0 as const, ai: true }))]
      same('five', new Set(pickHeroes(bots, createRandom(seed)).map(({ hero }) => hero)).size, 5)
      const [engineer] = pickHeroes([{ name: 'AI', team: 1, ai: true, lean: 'engineer' as const }], createRandom(seed))
      check(engineer!.hero, HERO[engineer!.hero].suits.includes('engineer'))
    }
  },

  'a hero comes back as itself': () => {
    const it = arena('mender')
    it.world.hits.push({ victim: it.me.id, amount: 1e5, team: 1, player: RED, by: it.me.id, byKind: 'grunt' })
    it.run(12)
    same('again', champion(it.world, 0).kind, 'mender')
  },

  'no ability of the usual parts is missing one': () => {
    for (const [kind, made] of Object.entries(MADE) as [MadeKind, (typeof MADE)[MadeKind]][]) {
      check(`${kind} is made`, isMade(kind))
      check(`${kind} does something`, Boolean(made.speed || made.summons || made.jump || made.radius))
      if (made.every) check(`${kind} lasts`, (made.lasts ?? 0) > made.every)
      if (made.speed) check(`${kind} flies`, Boolean(made.travel && made.width))
    }
  },
}

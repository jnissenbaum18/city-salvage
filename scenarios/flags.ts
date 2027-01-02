// Camps you clear, own and steal (Peter, 31 Dec): with Roles, on a map with crossings.

import { withComputers } from '../src/ai/computers.ts'
import { createCamera } from '../src/client/camera.ts'
import { createControls } from '../src/client/controls.ts'
import { guardsWorth, numbersOf } from '../src/client/details.ts'
import { createMotion } from '../src/client/motion.ts'
import { createSelection } from '../src/client/selection.ts'
import { distance, TEAMS, ticks, type EntityId, type PlayerId, type Point, type TeamId } from '../src/sim/basics.ts'
import { CAMPS, FLAGS, OWN_CAMPS } from '../src/sim/content/camps.ts'
import { HEROES } from '../src/sim/content/heroes.ts'
import { bodyOf } from '../src/sim/content/kinds.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { worldSize } from '../src/sim/map/shape.ts'
import { matchFrom, type Match } from '../src/sim/match.ts'
import type { Order } from '../src/sim/orders.ts'
import { campTimes } from '../src/sim/shared/camps.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { toNextLevel } from '../src/sim/shared/levels.ts'
import { worthOf } from '../src/sim/shared/worth.ts'
import { damageOf } from '../src/sim/systems/stats.ts'
import { canSeePoint, tickVision } from '../src/sim/systems/vision.ts'
import { addBody, createWorld, type Body, type CampState, type Flag, type Gate, type World } from '../src/sim/world.ts'
import { champion, check, near, noFinds, person, put, same, type Scenarios } from './harness.ts'

const ROLES = ['hero', 'army', 'engineer'] as const
const SIX = TEAMS.flatMap((team) => ROLES.map((role) => ({ ...person(team), role })))
const [BLUE, BLUE_ARMY, , RED, RED_ARMY] = [0, 1, 2, 3, 4] as PlayerId[] as [PlayerId, PlayerId, PlayerId, PlayerId, PlayerId]
const hero = (world: World, team: TeamId): Body => champion(world, team === 0 ? BLUE : RED)
const { lasts, wait } = TUNING.champion.recall

/** The real map, with nothing coming by itself, and both Heroes at home and harmless. */
function playing(seed = 5) {
  const world = createWorld(seed, SIX)
  world.waves.nextAt = world.bigMonster.backAt = Infinity
  noFinds(world)
  const match = matchFrom(world)
  for (const team of TEAMS) hero(world, team).readyAt = Infinity
  const run = (seconds: number): void => { for (let i = 0; i < ticks(seconds); i++) match.tick() }
  const kill = (id: EntityId, team: TeamId): void => {
    world.hits.push({ victim: id, amount: 1e9, team, player: team === 0 ? BLUE : RED, by: hero(world, team).id, byKind: 'champion' })
  }
  /** Kills all of them, the last by this Team. */
  const clear = (place: CampState | Gate, team: TeamId, others: TeamId = team): Flag => {
    const ids = [...('guards' in place ? place.guards : place.monsters)]
    ids.forEach((id, i) => { if (i < ids.length - 1) kill(id, others) })
    match.tick()
    kill(ids.at(-1)!, team)
    match.tick()
    match.tick()
    return world.flags.find((it) => distance(it, place.at) < 1)!
  }
  const half = worldSize(world.map).width / 2
  /** Blue's nearest. */
  const camp = (n = 0): CampState => [...world.camps].filter(({ at }) => at.x < half).sort((a, b) => distance(a.at, coreOf(0)) - distance(b.at, coreOf(0)))[n]!
  const gate = (): Gate => [...world.gates].sort((a, b) => distance(a.at, coreOf(0)) - distance(b.at, coreOf(0)))[0]!
  const coreOf = (team: TeamId): Point => world.entities.get(world.teams[team].core)!
  const seen = (who: PlayerId, { tile }: Flag) => match.view(who).flags!.find((it) => it.tile === tile)
  const home = (team: TeamId): void => put(hero(world, team), { x: coreOf(team).x + world.teams[team].forward * 130, y: coreOf(team).y })
  return { world, match, run, kill, clear, camp, gate, coreOf, seen, home }
}
const beside = ({ x, y }: Point, dx = 30): Point => ({ x: x + dx, y })

export const flags: Scenarios = {
  'a cleared Camp stays cleared, and its flag is whoever’s Team landed the last kill': () => {
    for (const team of TEAMS) {
      const it = playing()
      const camp = it.camp()
      const flag = it.clear(camp, team, (1 - team) as TeamId)
      same('one flag', it.world.flags.length, 1)
      same('its owner', [flag.owner, flag.big], [team, false])
      it.run(TUNING.monsters.campBack * 2)
      check('nobody came back', camp.monsters.every((id) => !it.world.entities.has(id)))
      check('and there’s none before', it.world.camps.length > 30)
    }
  },

  'only with Roles, and only on a map with crossings: anywhere else Camps come back, and are as they were': () => {
    const without = [createWorld(5, SIX.map(({ role: _role, ...player }) => player)), createWorld(5, SIX.filter(({ role }) => role !== 'engineer'))]
    for (const world of without) {
      world.waves.nextAt = Infinity
      const match = matchFrom(world)
      same('no such rule', [world.ownCamps, match.view(BLUE).flags], [false, null])
      const camp = world.camps[0]!
      for (const id of camp.monsters) {
        const { times } = world.entities.get(id) as Body
        same('nor tougher or better paid', times, { damage: 1, xp: 1 })
        world.entities.delete(id)
      }
      for (let i = 0; i < ticks(TUNING.monsters.campBack + 1); i++) match.tick()
      check('back', camp.monsters.every((id) => world.entities.has(id)))
      same('no flags', world.flags, [])
    }
    same('and with both it’s on', createWorld(5, SIX).ownCamps, true)
  },

  'if both Teams land a last kill in the same tick it’s chance, and somebody’s': () => {
    const got = new Set<TeamId | null>()
    for (let i = 0; i < 12; i++) {
      const it = playing(5)
      for (let j = 0; j < i; j++) it.world.secret()
      const ids = it.camp().monsters
      ids.forEach((id, n) => it.kill(id, (n % 2) as TeamId))
      it.match.tick()
      it.match.tick()
      got.add(it.world.flags[0]!.owner)
    }
    same('either', [...got].sort(), [0, 1])
  },

  'its owner sees round it for as long as it owns it, and gets nothing else': () => {
    const it = playing()
    const { world } = it
    const flag = it.clear(it.camp(3), 0)
    const sees = (team: TeamId, away: number): boolean => canSeePoint(world.map, world.teams[team], { x: flag.x, y: flag.y + away })
    check('the place', sees(0, 0) && sees(0, 60))
    check('and not the whole map', !sees(0, FLAGS.sight + 90))
    check('the other Team doesn’t', !sees(1, 0))
    // by itself, whatever it owns
    const earns = (own: boolean): number[] => {
      const other = playing()
      if (own) other.clear(other.camp(3), 0)
      const before = [...other.world.players.values()].map(({ gold, xp }) => [gold, xp])
      other.run(10)
      return [...other.world.players.values()].flatMap(({ gold, xp }, i) => [gold - before[i]![0]!, xp - before[i]![1]!].map((n) => Math.round(n * 100)))
    }
    same('no income', earns(true), earns(false))
    put(hero(world, 1), beside(flag))
    it.run(FLAGS.takes + 0.2)
    same('taken', flag.owner, 1)
    put(hero(world, 1), it.coreOf(1))
    it.run(0.2)
    check('and the sight with it', !sees(0, 0) && sees(1, 0))
  },

  'the other Team takes it by standing there for 5 seconds: a Champion or an army Unit, and no Builder': () => {
    for (const kind of ['hero', 'grunt', 'builder'] as const) {
      const it = playing()
      const flag = it.clear(it.camp(), 0)
      if (kind === 'hero') put(hero(it.world, 1), beside(flag))
      else addBody(it.world, kind, 1, RED_ARMY, beside(flag)).readyAt = Infinity
      it.run(FLAGS.takes - 0.3)
      same(`${kind}: not yet`, flag.owner, 0)
      it.run(0.6)
      same(kind, flag.owner, kind === 'builder' ? 0 : 1)
    }
  },

  'further off than its ring doesn’t count, and leaving starts it over': () => {
    const it = playing()
    const flag = it.clear(it.camp(), 0)
    const them = hero(it.world, 1)
    put(them, beside(flag, FLAGS.reach + 15))
    it.run(FLAGS.takes + 1)
    same('outside', [flag.owner, flag.taking], [0, null])
    put(them, beside(flag))
    it.run(FLAGS.takes - 1)
    put(them, beside(flag, 600))
    it.run(0.2)
    same('gone', flag.taking, null)
    put(them, beside(flag))
    it.run(FLAGS.takes - 1)
    same('from the start again', flag.owner, 0)
  },

  'while both are there nothing moves, and it goes on once the owner’s are gone': () => {
    const it = playing()
    const { world } = it
    const flag = it.clear(it.camp(), 0)
    // nobody hits anybody here
    const stands = (team: TeamId, dx: number): Body => {
      const body = addBody(world, 'grunt', team, team === 0 ? BLUE_ARMY : RED_ARMY, beside(flag, dx))
      body.readyAt = Infinity
      return body
    }
    stands(1, 60)
    it.run(3)
    const { done } = flag.taking!
    const mine = stands(0, -60)
    it.run(4)
    same('it waits', [flag.owner, flag.taking!.done], [0, done])
    world.entities.delete(mine.id)
    it.run(FLAGS.takes - 3 + 0.2)
    same('and goes on', flag.owner, 1)
  },

  'the owner hears that it’s being taken, not over and over, and that it’s lost': () => {
    const it = playing()
    const flag = it.clear(it.camp(), 0)
    const said = (who: PlayerId): string[] => it.world.players.get(who)!.told.map(({ text }) => text)
    const them = hero(it.world, 1)
    it.match.updateSent()
    put(them, beside(flag))
    it.run(0.5)
    for (const who of [BLUE, BLUE_ARMY]) same('all of them', said(who), ['The enemy is taking a Camp'])
    check('it sees how far', it.seen(BLUE, flag)!.taking!.done > 0)
    it.match.updateSent()
    put(them, beside(flag, 500))
    it.run(0.2)
    put(them, beside(flag))
    it.run(0.5)
    same('once', said(BLUE), [])
    it.run(FLAGS.takes)
    same('lost', said(BLUE), ['You lost a Camp'])
    same('and it knows whose it is now', [it.seen(BLUE, flag)!.owner, it.seen(BLUE, flag)!.inSight], [1, false])
  },

  'where a crossing’s guards stood is a big Camp, and the crossing stays open whoever takes it': () => {
    const it = playing()
    const gate = it.gate()
    const all = it.world.gates.length
    const flag = it.clear(gate, 0)
    same('its flag', [flag.big, flag.owner, it.world.gates.length], [true, 0, all - 1])
    put(hero(it.world, 1), beside(flag))
    it.run(FLAGS.takes + 0.2)
    same('theirs', flag.owner, 1)
    it.run(TUNING.gates.back + 5)
    same('still open', [it.world.gates.length, it.world.flags.length], [all - 1, 1])
  },

  'a Team knows whose a Camp is from what it last saw there, and nobody tells it more': () => {
    const it = playing()
    const { world } = it
    const flag = it.clear(it.camp(), 1)
    same('cleared out of sight', it.seen(BLUE, flag), undefined)
    same('its own it knows', it.seen(RED, flag)!.owner, 1)
    put(hero(world, 0), beside(flag, FLAGS.reach + 60))
    it.run(0.2)
    same('seen', [it.seen(BLUE, flag)!.owner, it.seen(BLUE, flag)!.inSight], [1, true])
    it.home(0)
    // so that it changes hands with nobody of Blue's or Red's there to see it
    flag.owner = null
    it.run(0.2)
    same('as last seen', [it.seen(BLUE, flag)!.owner, it.seen(BLUE, flag)!.inSight], [1, false])
  },

  'taking one out of sight changes not one byte of what the other Team is sent': () => {
    // nobody's, or the owner would see it
    const sent = (takes: boolean): string => {
      const it = playing()
      const flag = it.clear(it.camp(), 1)
      flag.owner = null
      it.home(0)
      // the same things at the same places, but for whether it counts
      addBody(it.world, 'grunt', 1, RED_ARMY, beside(flag, takes ? 40 : FLAGS.reach + 30)).readyAt = Infinity
      const wire: string[] = []
      for (let i = 0; i < ticks(FLAGS.takes + 2); i++) {
        it.match.tick()
        wire.push(JSON.stringify(it.match.view(BLUE)))
        it.match.updateSent()
      }
      same('whose', flag.owner, takes ? 1 : null)
      return wire.join()
    }
    same('not one byte', sent(true), sent(false))
  },

  'a Hero recalls to a crossing’s flag of its Team that’s clicked while it stands there, in the same 5 seconds': () => {
    const it = playing()
    const { world, match } = it
    const flag = it.clear(it.gate(), 0)
    const small = it.clear(it.camp(), 0)
    const me = hero(world, 0)
    match.send(BLUE, { type: 'recall' })
    it.run(2)
    same('home by itself', match.view(BLUE).you.recallTo, null)
    const sent: Order[] = []
    const controls = createControls({ known: () => knownFrom(match.view(BLUE), world.map), camera: createCamera(), motion: createMotion(), selection: createSelection(), send: (order) => void sent.push(order), say: () => {} })
    check('a small one’s is for looking', !controls.minimapClick({ x: small.x, y: small.y }))
    check('the click is used', controls.minimapClick({ x: flag.x + 40, y: flag.y }))
    same('sent', sent, [{ type: 'recall', flag: flag.tile }])
    match.send(BLUE, sent[0]!)
    it.run(0.1)
    same('there', match.view(BLUE).you.recallTo, flag.tile)
    it.run(lasts - 2.1 + 0.2)
    check(`${distance(me, flag).toFixed(0)} from it`, distance(me, flag) < FLAGS.reach)
    near('and it waits for the next', world.players.get(BLUE)!.recallReady - world.tick, ticks(wait), 15)
    check('a click means what it did', !controls.minimapClick({ x: flag.x, y: flag.y }))
  },

  'not to a small Camp, another Team’s, or one being taken, which stops it': () => {
    const it = playing()
    const { world, match } = it
    const flag = it.clear(it.gate(), 0)
    const small = it.clear(it.camp(), 0)
    const me = hero(world, 0)
    const from = { x: me.x, y: me.y }
    const tries = (tile: number): void => {
      match.send(BLUE, { type: 'recall', flag: tile })
      it.run(lasts + 0.3)
    }
    tries(small.tile)
    flag.owner = 1
    tries(flag.tile)
    flag.owner = 0
    check('stays', distance(me, from) < 60)
    match.send(BLUE, { type: 'recall', flag: flag.tile })
    it.run(2)
    const them = addBody(world, 'grunt', 1, RED_ARMY, beside(flag))
    them.readyAt = Infinity
    it.run(0.2)
    check('stopped', me.task.do !== 'recall')
    tries(flag.tile)
    check('nor again', distance(me, from) < 60)
    same('nothing to wait for', world.players.get(BLUE)!.recallReady, 0)
  },

  'Camps are tougher and pay more the further out they are, the same for both Teams': () => {
    for (let seed = 0; seed < 6; seed++) {
      const { world } = playing(seed)
      const { width, height } = worldSize(world.map)
      for (const { at, kind, monsters } of world.camps) {
        const twin = world.camps.find((it) => distance(it.at, { x: width - at.x, y: height - at.y }) < 1)!
        same('its twin', [twin.kind, campTimes(world.map, twin.at)], [kind, campTimes(world.map, at)])
        for (const id of monsters) {
          const body = world.entities.get(id) as Body
          const { health, damage, xp } = campTimes(world.map, at)
          near('health', body.maxHealth, bodyOf(body.kind).health * TUNING.withRoles.camps[body.kind]!.health * health, 1)
          same('damage and XP', body.times, { damage, xp })
          check('more XP everywhere', xp >= OWN_CAMPS.xp.near && xp > 1)
        }
      }
      const far = world.camps.map(({ at }) => campTimes(world.map, at).xp)
      check('some as near as can be, and some far out', far.some((it) => it === OWN_CAMPS.xp.near) && far.some((it) => it > OWN_CAMPS.xp.near + 1))
      // the smallest are the nearest
      const beasts = world.camps.filter(({ kind }) => kind !== 'brute').map(({ at, kind }) => ({ kind, away: Math.min(...TEAMS.map((team) => distance(at, world.entities.get(world.teams[team].core)!))) })).sort((a, b) => a.away - b.away)
      check('two Beasts first', beasts.every(({ kind }, i) => i === 0 || kind === 'beasts3' || beasts[i - 1]!.kind === 'beasts2'))
    }
  },

  'what is shown of one is what it hits with and pays': () => {
    const { world, match } = playing()
    const camp = [...world.camps].sort((a, b) => campTimes(world.map, b.at).xp - campTimes(world.map, a.at).xp)[0]!
    put(hero(world, 0), beside(camp.at, 140))
    tickVision(world)
    const view = match.view(BLUE)
    for (const id of camp.monsters) near('damage', numbersOf(view, view.entities.find((it) => it.id === id)!).damage, damageOf(world, world.entities.get(id)!), 1e-6)
    const before = world.teams[0].xp
    for (const id of camp.monsters) world.hits.push({ victim: id, amount: 1e9, team: 0, player: BLUE, by: hero(world, 0).id, byKind: 'champion' })
    match.tick()
    near('XP', world.teams[0].xp - before, guardsWorth(CAMPS[camp.kind], campTimes(world.map, camp.at).xp).xp, 1e-6)
  },

  'any Hero alone clears the nearest Camps at Level 1': () => {
    for (const kind of HEROES) {
      const world = createWorld(5, SIX.map((it) => ({ ...it, hero: kind })))
      world.waves.nextAt = Infinity
      const match = matchFrom(world)
      const me = champion(world, BLUE)
      const camp = [...world.camps].sort((a, b) => distance(a.at, me) - distance(b.at, me))[0]!
      same('two Beasts', camp.kind, 'beasts2')
      put(me, beside(camp.at, 200))
      for (let i = 0; i < ticks(60) && world.entities.has(me.id) && !world.flags.length; i++) {
        if (i % 10 === 0 && me.task.do === 'idle') match.send(BLUE, { type: 'attackMove', to: camp.at })
        if (i % 10 === 0) match.send(BLUE, { type: 'cast', slot: 'q', to: camp.at })
        match.tick()
      }
      check(`${kind} lives, and it’s its Team’s`, world.entities.has(me.id) && world.flags[0]?.owner === 0)
    }
  },

  'its own side’s Camps carry a Hero past Level 4, and all of its half past Level 8, once': () => {
    for (let seed = 0; seed < 6; seed++) {
      const { world } = playing(seed)
      const half = worldSize(world.map).width / 2
      // with the last hit the Hero keeps half, and a third of the rest
      const paid = (camps: CampState[]): number => camps.flatMap(({ monsters }) => monsters).reduce((sum, id) => { const it = world.entities.get(id) as Body; return sum + (worthOf(it.kind, it.times.xp).xp * 2) / 3 }, 0)
      const reaches = (xp: number): number => {
        let level = 1
        for (let next = toNextLevel(level, 'hero')!; xp >= next; next = toNextLevel(++level, 'hero')!) xp -= next
        return level
      }
      const mine = world.camps.filter(({ at }) => at.x < half)
      const core = world.entities.get(world.teams[0].core)!
      // about what lies before the crossings
      const atHome = [...mine].sort((a, b) => distance(a.at, core) - distance(b.at, core)).slice(0, 12)
      check(`map ${seed}: near ${reaches(paid(atHome))}`, reaches(paid(atHome)) >= 4)
      check(`map ${seed}: all ${reaches(paid(mine))}`, reaches(paid(mine)) >= 8)
    }
  },

  'a Camp’s Relic comes out once it’s cleared, and once only': () => {
    const it = playing()
    const { world } = it
    const relic = world.relics.find(({ x }) => x < worldSize(world.map).width / 2)!
    const camp = world.camps.find(({ at }) => distance(at, relic) < 1)!
    check('shut in', relic.guarded)
    it.clear(camp, 0)
    check('free', !relic.guarded)
    const count = world.relics.length
    it.run(TUNING.monsters.campBack + 5)
    same('no more of them', world.relics.length, count)
  },

  'a computer Hero clears Camps that have nobody’s flag, and never goes back to one it cleared': () => {
    const it = computers(4)
    it.run(200)
    const { world } = it
    const cleared = world.flags.filter(({ owner }) => owner === 0)
    check(`${cleared.length} cleared`, cleared.length >= 3)
    check('alive', world.players.get(BLUE)!.stats.deaths === 0)
  },

  'a computer Hero takes an enemy flag that it passes, and an army on its way does too': () => {
    for (const who of ['hero', 'army'] as const) {
      const it = computers(5, (world) => {
        // nothing else to do, or to be afraid of
        for (const [id, body] of world.entities) if (body.shape === 'body' && (body.team !== 0 || (who === 'hero' && body.owner !== BLUE))) world.entities.delete(id)
        if (who === 'army') world.entities.delete(champion(world, BLUE).id)
        const core = world.entities.get(world.teams[0].core)!
        world.camps = []
        world.gates = []
        world.map.thorns = []
        world.players.get(BLUE_ARMY)!.gold = who === 'hero' ? -1e6 : 500
        world.players.get(BLUE)!.respawnAt = who === 'army' ? Infinity : null
        for (const id of [RED_ARMY, RED, 5 as PlayerId]) world.players.get(id)!.gold = -1e6
        world.players.get(RED)!.respawnAt = Infinity
        const at = who === 'hero' ? { x: core.x + 700, y: core.y } : { x: worldSize(world.map).width / 2, y: worldSize(world.map).height / 2 }
        world.flags = [{ ...at, tile: 77, big: false, owner: 1, taking: null, warnedAt: 0 }]
        world.teams[0].explored.fill(1)
        world.teams[0].knownFlags.set(77, { ...at, big: false, owner: 1 })
        if (who === 'army') world.tick = ticks(400)
      })
      for (let i = 0; i < 60 && it.world.flags[0]!.owner !== 0; i++) it.run(5)
      same(who, it.world.flags[0]!.owner, 0)
    }
  },
}

/** Everyone a computer player. */
function computers(seed: number, change: (world: World) => void = () => {}) {
  const setup = SIX.map((it) => ({ ...it, ai: true }))
  const world = createWorld(seed, setup)
  world.waves.nextAt = world.bigMonster.backAt = Infinity
  noFinds(world)
  const inner = matchFrom(world)
  change(world)
  tickVision(world)
  const match: Match = withComputers(inner, setup, 'normal', seed)
  return { world, match, run: (seconds: number): void => { for (let i = 0; i < ticks(seconds); i++) match.tick() } }
}

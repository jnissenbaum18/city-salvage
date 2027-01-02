// Spoils of war (Peter, 1 Jan): what an Army player gets by fighting when nobody makes goods.

import { distance, ticks, TEAMS, type PlayerId, type TeamId } from '../src/sim/basics.ts'
import { withComputers } from '../src/ai/computers.ts'
import { AI } from '../src/ai/tuning.ts'
import type { BuildingKind } from '../src/sim/content/kinds.ts'
import { buildingOf, type BodyKind } from '../src/sim/content/kinds.ts'
import type { Good } from '../src/sim/content/items.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { matchFrom } from '../src/sim/match.ts'
import { farOut } from '../src/sim/shared/camps.ts'
import { rewardKill, rewardLoot } from '../src/sim/systems/rewards.ts'
import { createWorld, type CampState, type Gate, type Hit, type PlayerSetup, type World } from '../src/sim/world.ts'
import { check, near, noFinds, person, same, type Scenarios } from './harness.ts'
import { yard } from './yard.ts'

const ROLES = ['hero', 'army', 'engineer'] as const
const SIX = TEAMS.flatMap((team) => ROLES.map((role) => ({ ...person(team), role })))
const [HERO, ARMY, , , THEIRS] = [0, 1, 2, 3, 4] as PlayerId[] as [PlayerId, PlayerId, PlayerId, PlayerId, PlayerId]
const RULES = TUNING.spoils
const GOODS: readonly Good[] = RULES.camp.goods

function playing(players: readonly PlayerSetup[] = SIX, seed = 5) {
  const world = createWorld(seed, players)
  world.waves.nextAt = world.bigMonster.backAt = Infinity
  noFinds(world)
  const match = matchFrom(world)
  const learn = (id: PlayerId): void => { world.players.get(id)!.picks.push('spoils') }
  const hit = (victim: number, amount: number, player: PlayerId, byKind: BodyKind): void => {
    world.hits.push({ victim, amount, team: world.players.get(player)!.team, player, by: victim, byKind } as Hit)
  }
  /** This one's Units hurt each monster there, if anyone's do, and then somebody kills them all. */
  const clear = (place: CampState | Gate, killer: PlayerId, helper: PlayerId | null): void => {
    const ids = 'guards' in place ? place.guards : place.monsters
    if (helper !== null) for (const id of ids) hit(id, 1, helper, 'grunt')
    match.tick()
    for (const id of ids) hit(id, 1e9, killer, 'champion')
    match.tick()
    match.tick()
  }
  const byDistance = [...world.camps].sort((a, b) => farOut(world.map, a.at) - farOut(world.map, b.at))
  return { world, match, learn, clear, closest: byDistance[0]!, furthest: byDistance.at(-1)! }
}
const has = (world: World, team: TeamId = 0): number[] => GOODS.map((good) => world.teams[team].goods[good])
const plus = (counts: number[], more: number): number[] => counts.map((count) => count + more)

export const spoils: Scenarios = {
  'a Camp the army helped clear gives a few of each, more far out, whoever lands the last hit': () => {
    const it = playing()
    it.learn(ARMY)
    const before = has(it.world)
    it.clear(it.closest, HERO, ARMY)
    same('near', has(it.world), plus(before, RULES.camp.near))
    it.clear(it.furthest, HERO, ARMY)
    same('far', has(it.world), plus(before, RULES.camp.near + Math.round(RULES.camp.near + (RULES.camp.far - RULES.camp.near) * farOut(it.world.map, it.furthest.at))))
  },

  'and so does a crossing, as much as the furthest Camp': () => {
    const it = playing()
    it.learn(ARMY)
    const before = has(it.world)
    it.clear(it.world.gates[0]!, HERO, ARMY)
    same('got', has(it.world), plus(before, RULES.camp.far))
  },

  'nothing without the talent, without the army’s help, or for the Team that did not clear it': () => {
    const without = playing()
    const before = has(without.world)
    without.clear(without.closest, HERO, ARMY)
    same('no talent', has(without.world), before)
    const alone = playing()
    alone.learn(ARMY)
    alone.clear(alone.closest, HERO, null)
    same('only the Hero', has(alone.world), before)
    const beaten = playing()
    beaten.learn(THEIRS)
    beaten.clear(beaten.closest, HERO, THEIRS)
    same('helped the other Team', [has(beaten.world), has(beaten.world, 1)], [before, before])
  },

  'the Hero gets exactly as much from a Camp with the talent in the Team as without': () => {
    const got = [false, true].map((learned) => {
      const it = playing()
      if (learned) it.learn(ARMY)
      it.clear(it.closest, HERO, ARMY)
      const { gold, xp, level } = it.world.players.get(HERO)!
      return [gold, xp, level]
    })
    same('the same', got[1], got[0])
  },

  'where Camps come back, each pays once a match': () => {
    const it = playing(SIX.map(({ role: _role, ...player }) => player))
    it.learn(ARMY)
    const before = has(it.world)
    it.clear(it.closest, HERO, ARMY)
    same('once', has(it.world), plus(before, RULES.camp.near))
    for (let i = 0; i < ticks(TUNING.monsters.campBack + 2); i++) it.match.tick()
    check('they are back', it.closest.monsters.some((id) => it.world.entities.has(id)))
    it.clear(it.closest, HERO, ARMY)
    same('not twice', has(it.world), plus(before, RULES.camp.near))
  },

  'a building they destroy gives a share of its gold by the one split, and some of what it made': () => {
    const kindOf = (what: 'weapons' | BuildingKind): BuildingKind => (what === 'weapons' ? 'fabricator' : what)
    const got = (what: 'weapons' | BuildingKind, learned: boolean) => {
      const it = yard([person(0), person(0), person(1)])
      if (learned) it.learn(0, 'spoils')
      const victim = it.stand(what, it.spot(1, 1, 1, buildingOf(kindOf(what)).size), 0, 2)
      const by: Hit = { victim: victim.id, amount: 1, team: 0, player: HERO, by: victim.id, byKind: 'grunt' }
      const had = { ...it.world.teams[0].goods }
      const gold = (): number => it.player(0).gold + it.player(1).gold
      const before = gold()
      rewardKill(it.world, victim, by)
      rewardLoot(it.world, victim, by)
      return { gold: gold() - before, weapons: it.world.teams[0].goods.weapons - had.weapons, stone: it.world.teams[0].goods.stone - had.stone }
    }
    for (const kind of ['weapons', 'house'] as const) {
      const [without, withIt] = [got(kind, false), got(kind, true)]
      near(`${kind} gold`, withIt.gold, without.gold * RULES.gold + buildingOf(kindOf(kind)).cost!.gold * RULES.building.gold, 1e-6)
      same(`${kind} goods`, [without.weapons, withIt.weapons], [0, kind === 'weapons' ? RULES.building.made : 0])
      same(`${kind} stone as ever`, withIt.stone, without.stone)
    }
    const [belt, belted] = [got('belt', false), got('belt', true)]
    near('a Belt only counts as a kill', belted.gold, belt.gold * RULES.gold, 1e-6)
  },

  'it never brings more than there is room for': () => {
    const it = playing()
    it.learn(ARMY)
    it.world.teams[0].goods.weapons = 1e6
    it.clear(it.closest, HERO, ARMY)
    same('no more, and no less', it.world.teams[0].goods.weapons, 1e6)
  },

  'a computer army whose Team makes nothing takes it, and clears Camps for what it needs': () => {
    const players = SIX.map((player) => ({ ...player, ai: true }))
    const world = createWorld(5, players)
    world.waves.nextAt = world.bigMonster.backAt = Infinity
    world.lord = null
    noFinds(world)
    const inner = matchFrom(world)
    // both Engineers do nothing at all
    const match = withComputers({ ...inner, send: (id, order) => { if (players[id]!.role !== 'engineer') inner.send(id, order) } }, players, 'normal', 5)
    world.tick = ticks(AI.strictArmy.spoils.from)
    // they have found the three Camps nearest home, and no crossing yet
    for (const team of TEAMS) {
      const core = world.entities.get(world.teams[team].core)!
      const near = [...world.camps].sort((a, b) => distance(a.at, core) - distance(b.at, core)).slice(0, 3)
      for (let tile = 0; tile < world.teams[team].explored.length; tile++) {
        const at = { x: ((tile % world.map.width) + 0.5) * world.map.tile, y: (Math.floor(tile / world.map.width) + 0.5) * world.map.tile }
        if (near.some((camp) => distance(camp.at, at) < 200)) world.teams[team].explored[tile] = 1
      }
    }
    for (const id of [ARMY, THEIRS]) world.players.get(id)!.points = 1
    // it may spend some as it goes
    let [had, got] = [has(world), false]
    for (let i = 0; i < ticks(240) && !got; i++) {
      match.tick()
      const now = has(world)
      got = now.some((count, good) => count > had[good]!)
      had = now
    }
    check('it has it', world.players.get(ARMY)!.picks.includes('spoils'))
    check('and brought some home', got)
  },
}

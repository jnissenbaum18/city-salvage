// How strong things are, after Levels, Team levels and talents. Only reads.

import { TICKS_PER_SECOND, type EntityId, type Point, type TeamId } from '../basics.ts'
import { ABILITIES } from '../content/abilities.ts'
import { ARMY_ABILITIES } from '../content/army-abilities.ts'
import { FINDS } from '../content/finds.ts'
import { bodyOf, buildingOf, kindOf, type BodyKind, type Kind } from '../content/kinds.ts'
import type { Held } from '../content/gear.ts'
import { TUNING } from '../content/tuning.ts'
import type { TalentId } from '../content/talents.ts'
import { strengthLevel } from '../shared/levels.ts'
import { marksOn } from '../shared/looks.ts'
import { effectOf } from '../shared/gear.ts'
import { leadsUnits, type Role } from '../shared/roles.ts'
import { startingRoom } from '../shared/starting.ts'
import { damageBy, healBy, healthOf, isTower, monsterDamage, rateBy, reachBy, shareAgainst, speedBy, splashBy, type Strong } from '../shared/strength.ts'
import { trainingSpeed } from '../shared/training.ts'
import { boughtOf, shareOf } from '../shared/upgrades.ts'
import { effectsOn } from './formations.ts'
import type { Body, Building, Entity, Job, Player, Team, World } from '../world.ts'

const GROWTH = TUNING.growth

/** A bigger Team needs more for each Team level. */
export function teamLevelOf(team: Team): number {
  let level = 1
  for (const needed of TUNING.xp.teamLevels) if (team.xp >= needed * team.size) level++
  return level
}

export const ownerOf = (world: World, thing: { owner: Player['id'] | null }): Player | null =>
  thing.owner === null ? null : (world.players.get(thing.owner) ?? null)

export const picked = (world: World, thing: { owner: Player['id'] | null }, talent: TalentId): boolean =>
  ownerOf(world, thing)?.picks.includes(talent) === true

/** What a Champion has on. Nothing else wears any, whoever owns it. */
export const gearOf = (world: World, thing: Entity): readonly Held[] =>
  thing.shape === 'body' && bodyOf(thing.kind).role === 'champion' ? (ownerOf(world, thing)?.gear ?? []) : []

/** Everything lasting that decides how strong it is, for shared/strength.ts. Not for monsters. */
function strong(world: World, thing: Entity, side: TeamId): Strong {
  const team = world.teams[side]
  const owner = ownerOf(world, thing)
  return {
    kind: thing.kind, role: owner?.role ?? null, teamLevel: teamLevelOf(team), level: owner ? strengthLevel(owner.level, owner.role) : 1, picks: owner?.picks ?? [], gear: gearOf(world, thing),
    trophies: team.trophies, buff: team.buffUntil > world.tick ? team.buffTimes : 1, formation: thing.shape === 'body' ? effectsOn(world, thing) : {},
    upgrades: boughtOf(owner?.upgrades ?? {}, thing.kind),
  }
}

/** What its owner's upgrades add to one number of an army Unit, as a share. */
const fromUpgrades = (world: World, thing: Entity, share: Parameters<typeof shareOf>[2]): number => {
  const owner = ownerOf(world, thing)
  return owner ? shareOf(owner.upgrades, thing.kind, share) : 0
}

/** Who on a Team has this Role, or null in a match without them. */
export function playing(world: World, team: TeamId, role: Role): Player | null {
  for (const player of world.players.values()) if (player.team === team && player.role === role) return player
  return null
}

/** Everyone has one, or nobody does. */
export function withRoles(world: World): boolean {
  for (const { role } of world.players.values()) return role !== null
  return false
}

/** Who sets a Mini-Core's own Rally point: its owner, and with Roles the Army player, whoever built it. */
export const rallierAt = (world: World, building: Building): Player | null =>
  building.owner === null ? null : (playing(world, building.team, 'army') ?? ownerOf(world, building))

/** Whose army a Player's Team level, Houses and Units are counted for. */
const leaderFor = (world: World, player: Player): Player => (leadsUnits(player.role) ? player : (playing(world, player.team, 'army') ?? player))

export const isBuilt = (building: Building): boolean => building.built >= 1

export function maxHealthOf(world: World, thing: Entity): number {
  if (thing.team === null) return thing.maxHealth
  const team = world.teams[thing.team]
  if (team.core === thing.id) return kindOf(thing.kind).health * team.coreTimes
  return healthOf(strong(world, thing, thing.team))
}

/** After what makes things stronger changes. Everyone keeps the share of health they had. */
export function refreshHealth(world: World, entities: Iterable<Entity> = world.entities.values()): void {
  for (const thing of entities) {
    if (thing.team === null) continue
    const most = maxHealthOf(world, thing)
    if (most === thing.maxHealth) continue
    thing.health *= most / thing.maxHealth
    thing.maxHealth = most
  }
}

export const damageOf = (world: World, thing: Entity): number =>
  thing.team === null ? monsterDamage(thing.kind as BodyKind, world.tick / TICKS_PER_SECOND, world.bigMonster.fallen, thing.shape === 'body' && thing.tough) * (thing.shape === 'body' ? thing.times.damage : 1) : damageBy(strong(world, thing, thing.team))

/** What counts of a hit on this one, from whoever is playing the Hero with Roles. Before what the victim itself takes off. */
export function countsAgainst(world: World, by: { kind: Kind; owner: Player['id'] | null }, victim: Entity, how: 'attacks' | 'abilities'): number {
  const role = ownerOf(world, by)?.role ?? null
  if (role !== 'hero') return 1
  const struck = victim.shape === 'building' ? null : bodyOf(victim.kind).role
  return shareAgainst({ kind: by.kind, role }, struck === null ? 'building' : struck === 'champion' ? 'hero' : struck === 'army' ? 'army' : 'other', how)
}

/** Whether what a Player's ability or burst does to this one is shared out over a crowd: a Hero's with Roles, to army Units. */
export const isSharedOut = (world: World, by: Player['id'], victim: Entity): boolean =>
  world.players.get(by)?.role === 'hero' && victim.shape === 'body' && bodyOf(victim.kind).role === 'army'

export const reachOf = (world: World, thing: Entity): number =>
  thing.team === null ? (kindOf(thing.kind).attack?.reach ?? 0) : reachBy(strong(world, thing, thing.team))

export const splashOf = (world: World, thing: Entity): number =>
  thing.team === null ? (kindOf(thing.kind).attack?.splash ?? 0) : splashBy(strong(world, thing, thing.team))

/** Seconds its attacks slow what they hit. */
export function slowsFor(world: World, thing: Entity): number | undefined {
  if (isTower(thing.kind) && picked(world, thing, 'frostTowers')) return GROWTH.frostSlow
  if (thing.shape === 'body' && bodyOf(thing.kind).role === 'champion' && picked(world, thing, 'heavyRounds')) return GROWTH.heavyRoundsSlow
  return fromUpgrades(world, thing, 'slows') || undefined
}

/** How much faster it hits, for now or for good. */
export function rateOf(world: World, thing: Entity): number {
  if (thing.shape === 'building') return thing.overclockUntil > world.tick ? GROWTH.overclock.shoots : 1
  let rate = thing.cryUntil > world.tick ? ABILITIES.warCry.haste : 1
  if (thing.rageUntil > world.tick) rate *= ABILITIES.rage.rate
  return thing.team === null ? rate : rate * rateBy(strong(world, thing, thing.team))
}

export function speedOf(world: World, body: Body): number {
  if (body.stunUntil > world.tick || body.under.standFast > world.tick || body.under.breakthrough > world.tick) return 0
  let now = body.team === null ? bodyOf(body.kind).speed : speedBy(strong(world, body, body.team))
  if (body.strideUntil > world.tick) now *= 1 + (effectOf(gearOf(world, body), 'stride')?.faster ?? 0)
  if (body.cryUntil > world.tick) now *= ABILITIES.warCry.haste
  if (body.under.rush > world.tick) now *= ARMY_ABILITIES.rush.speed
  if (body.under.skyward > world.tick) now *= ARMY_ABILITIES.skyward.speed
  if (body.boostUntil > world.tick) now *= FINDS.boost.faster
  if (body.slowUntil > world.tick) now *= TUNING.fight.slowedSpeed
  return now
}

export function sightOf(world: World, thing: Entity): number {
  if (thing.shape === 'building' && !isBuilt(thing)) return TUNING.building.siteSight
  const { sight } = kindOf(thing.kind)
  return thing.shape === 'body' && bodyOf(thing.kind).role === 'champion' && picked(world, thing, 'spotter') ? sight * GROWTH.spotter : sight
}

/** Room in a Team's Core and Mini-Cores, for each of its goods. */
export function roomFor(world: World, team: Team): number {
  let miniCores = 0
  for (const thing of world.entities.values())
    if (thing.team === team.id && thing.kind === 'miniCore' && thing.shape === 'building' && isBuilt(thing)) miniCores++
  return TUNING.room.base * (1 + TUNING.goodsForEachTeammate * Math.max(0, team.size - 1)) + TUNING.room.eachMiniCore * miniCores
}

/** How much one of these heals at once. */
export const healOf = (world: World, healer: Body): number => healBy({ kind: healer.kind, upgrades: boughtOf(ownerOf(world, healer)?.upgrades ?? {}, healer.kind) })

/** With Roles there's one army, and all the room is for that. */
export function populationRoom(world: World, of: Player): number {
  const rules = TUNING.population
  const player = leaderFor(world, of)
  let room = startingRoom(player.role === null ? world.teams[player.team].size : 1) + rules.eachTeamLevel * (teamLevelOf(world.teams[player.team]) - 1)
  if (player.picks.includes('horde')) room += rules.horde
  for (const thing of world.entities.values())
    if (thing.kind === 'house' && thing.shape === 'building' && thing.team === player.team && isBuilt(thing))
      room += rules.house * (thing.owner === player.id || player.role !== null ? 1 : rules.houseForTeammates)
  return Math.floor(room)
}

/** What's alive, and what they've ordered, at whoever's building. */
export function populationUsed(world: World, of: Player): number {
  const player = leaderFor(world, of)
  let used = 0
  for (const thing of world.entities.values()) {
    if (thing.shape === 'building') {
      for (const job of thing.jobs) if (job.by === player.id) used += bodyOf(job.kind).population ?? 0
    } else if (thing.owner === player.id) used += bodyOf(thing.kind).population ?? 0
  }
  return used
}

/** How many of one kind a Core trains at once, for who ordered the last of them. */
export const atOnce = (picks: readonly TalentId[]): number => (picks.includes('massTraining') ? 2 : 1)

/** What a building trains at this moment. The rest of its queue waits. */
export function inTraining(world: World, building: Building): Job[] {
  const { trains } = buildingOf(building.kind)
  if (!trains || !isBuilt(building)) return []
  if (trains === 'inTurn') return building.jobs.slice(0, 1)
  const before = new Map<BodyKind, number>()
  return building.jobs.filter(({ kind, by }) => {
    const ahead = before.get(kind) ?? 0
    before.set(kind, ahead + 1)
    return ahead < atOnce(world.players.get(by)?.picks ?? [])
  })
}

/** Seconds of this job done in one. */
export const speedOfJob = (world: World, building: Building, job: Job): number =>
  trainingSpeed(building.kind, world.players.get(job.by)?.picks ?? [], building.overclockUntil > world.tick)

/** The big monster, the monster lord and his little boss hold their ground, and nothing pushes them. */
export const isBoss = (world: World, { id }: { id: EntityId }): boolean => id === world.bigMonster.id || id === world.lord?.little.id

export const middleOf = (world: World): Point => ({ x: (world.map.width * world.map.tile) / 2, y: (world.map.height * world.map.tile) / 2 })

/** How it looks: shared/looks.ts. */
export function lookOf(world: World, thing: Entity, levels?: Record<TeamId, number>): { tier: number; marks: number } {
  if (thing.team === null) return { tier: 1, marks: 0 }
  const owner = ownerOf(world, thing)
  const champion = thing.shape === 'body' && bodyOf(thing.kind).role === 'champion'
  const tier = champion && owner ? Math.floor(strengthLevel(owner.level, owner.role)) : (levels?.[thing.team] ?? teamLevelOf(world.teams[thing.team]))
  return { tier, marks: owner ? marksOn(thing.kind, owner.picks) : 0 }
}

// How strong things are, after Levels, Team levels and talents. Only reads.

import { ticks, type Point, type TeamId } from '../basics.ts'
import { ABILITIES } from '../content/abilities.ts'
import { bodyOf, buildingOf, kindOf, type BodyKind, type Kind } from '../content/kinds.ts'
import type { Gain, Held } from '../content/gear.ts'
import { TUNING } from '../content/tuning.ts'
import type { TalentId } from '../content/talents.ts'
import { rowOf } from '../shared/formation.ts'
import { marksOn } from '../shared/looks.ts'
import { effectOf, gainOf } from '../shared/gear.ts'
import { startingRoom } from '../shared/starting.ts'
import { trainingSpeed } from '../shared/training.ts'
import { shareOf } from '../shared/upgrades.ts'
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

const fromGear = (world: World, champion: Body, gain: Gain): number => gainOf(gearOf(world, champion), gain)

/** What its owner's upgrades add to one number of an army Unit, as a share. */
const fromUpgrades = (world: World, thing: Entity, share: Parameters<typeof shareOf>[2]): number => {
  const owner = ownerOf(world, thing)
  return owner ? shareOf(owner.upgrades, thing.kind, share) : 0
}

export const isBuilt = (building: Building): boolean => building.built >= 1

/** Anything a Tower is: it shoots for itself and isn't the Core. */
const isTower = (kind: Kind): boolean => {
  const stats = kindOf(kind)
  return stats.shape === 'building' && stats.attack !== undefined && stats.cost !== undefined
}

export function maxHealthOf(world: World, thing: Entity): number {
  const stats = kindOf(thing.kind)
  if (thing.team === null) return thing.maxHealth
  const team = world.teams[thing.team]
  const extraTeamLevels = teamLevelOf(team) - 1
  const owner = ownerOf(world, thing)
  if (thing.shape === 'building') {
    if (team.core === thing.id) return stats.health * team.coreTimes
    let health = stats.health * (1 + GROWTH.teamBuildingHealth * extraTeamLevels)
    if ((isTower(thing.kind) || buildingOf(thing.kind).ownPass) && owner?.picks.includes('strongWalls')) health *= GROWTH.strongWallsHealth
    return health
  }
  const { role } = bodyOf(thing.kind)
  if (role === 'champion' && owner) {
    let health = stats.health * (1 + GROWTH.championHealth * (owner.level - 1))
    if (owner.picks.includes('brawler')) health *= GROWTH.brawlerHealth
    if (owner.picks.includes('thickPlate')) health *= GROWTH.thickPlate
    health *= 1 + gainOf(owner.gear, 'health')
    return health
  }
  // a turret grows with whoever put it there
  if (role === 'turret' && owner)
    return stats.health * (1 + GROWTH.championHealth * (owner.level - 1)) * (owner.picks.includes('toughCasing') ? GROWTH.toughCasing : 1)
  let health = stats.health * (1 + GROWTH.armyHealth * extraTeamLevels)
  if (role === 'army' && owner?.picks.includes('elite')) health *= GROWTH.elite
  return health * (1 + fromUpgrades(world, thing, 'health'))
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

export function damageOf(world: World, thing: Entity): number {
  const damage = kindOf(thing.kind).attack?.damage ?? 0
  if (thing.team === null) {
    if (thing.id === world.bigMonster.id) return damage * (1 + TUNING.bigMonster.growDamage * world.bigMonster.fallen)
    return damage * (1 + world.tick / ticks(TUNING.monsters.growOver))
  }
  const team = world.teams[thing.team]
  const owner = ownerOf(world, thing)
  const fromTeam = 1 + GROWTH.teamDamage * (teamLevelOf(team) - 1)
  const { trophy, buff } = TUNING.bigMonster
  const fromTrophies = 1 + trophy.damage * team.trophies
  const fromWins = fromTrophies * (team.buffUntil > world.tick ? buff.times : 1)
  if (thing.shape === 'building') {
    const strong = isTower(thing.kind) && owner?.picks.includes('strongWalls') ? GROWTH.strongWallsDamage : 1
    return damage * fromTeam * strong * fromTrophies
  }
  if (bodyOf(thing.kind).role === 'champion' && owner) {
    const sharp = owner.picks.includes('sharpshooter') ? GROWTH.sharpshooterDamage : owner.picks.includes('thornStaff') ? GROWTH.thornStaff : 1
    return damage * (1 + GROWTH.championDamage * (owner.level - 1)) * sharp * (1 + gainOf(owner.gear, 'damage')) * fromWins
  }
  if (bodyOf(thing.kind).role === 'turret' && owner) return damage * (1 + GROWTH.championDamage * (owner.level - 1)) * fromWins
  return damage * fromTeam * (picked(world, thing, 'elite') ? GROWTH.elite : 1) * (1 + fromUpgrades(world, thing, 'damage')) * fromWins
}

export function reachOf(world: World, thing: Entity): number {
  const reach = kindOf(thing.kind).attack?.reach ?? 0
  if (thing.team === null) return reach
  if (thing.shape === 'body' && bodyOf(thing.kind).role === 'champion' && picked(world, thing, 'sharpshooter')) return reach + GROWTH.sharpshooterReach
  if (thing.shape === 'body' && bodyOf(thing.kind).role === 'champion' && picked(world, thing, 'longBarrel')) return reach + GROWTH.longBarrelReach
  if (isTower(thing.kind) && picked(world, thing, 'strongWalls')) return reach + GROWTH.strongWallsReach
  return reach * (1 + fromUpgrades(world, thing, 'reach'))
}

export function splashOf(world: World, thing: Entity): number {
  if (thing.team !== null) {
    if (thing.shape === 'body' && bodyOf(thing.kind).role === 'champion' && picked(world, thing, 'brawler')) return GROWTH.brawlerSplash
    if (thing.shape === 'body' && bodyOf(thing.kind).role === 'champion' && picked(world, thing, 'heavyMace')) return GROWTH.heavyMaceSplash
    if (isTower(thing.kind) && picked(world, thing, 'frostTowers')) return GROWTH.frostSplash
  }
  const splash = kindOf(thing.kind).attack?.splash ?? 0
  return Math.max(splash * (1 + fromUpgrades(world, thing, 'wider')), fromUpgrades(world, thing, 'sweep'))
}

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
  const { role } = bodyOf(thing.kind)
  if (rowOf(thing.kind) === 'shooters') rate *= effectsOn(world, thing).shootersRate ?? 1
  if (role === 'turret' && picked(world, thing, 'rapidTurrets')) rate *= GROWTH.rapidTurrets
  if (role === 'champion') rate *= 1 + fromGear(world, thing, 'rate')
  return rate
}

export function speedOf(world: World, body: Body): number {
  if (body.stunUntil > world.tick) return 0
  const { speed, role } = bodyOf(body.kind)
  let now = speed
  if (role === 'champion' && picked(world, body, 'dash')) now *= GROWTH.dashSpeed
  if (role === 'champion') now *= 1 + fromGear(world, body, 'speed')
  if (body.strideUntil > world.tick) now *= 1 + (effectOf(gearOf(world, body), 'stride')?.faster ?? 0)
  if (role === 'army' && picked(world, body, 'raiders')) now *= GROWTH.raidersSpeed
  if (role === 'army') now *= 1 + fromUpgrades(world, body, 'speed')
  now *= effectsOn(world, body).speed ?? 1
  if (body.cryUntil > world.tick) now *= ABILITIES.warCry.haste
  if (body.slowUntil > world.tick) now *= TUNING.fight.slowedSpeed
  return now
}

export function sightOf(world: World, thing: Entity): number {
  if (thing.shape === 'building' && !isBuilt(thing)) return TUNING.building.siteSight
  const { sight } = kindOf(thing.kind)
  return thing.shape === 'body' && bodyOf(thing.kind).role === 'champion' && picked(world, thing, 'spotter') ? sight * GROWTH.spotter : sight
}

/** Room in a Team's Core and Storage, for each of its goods. */
export function roomFor(world: World, team: Team): number {
  let storages = 0
  for (const thing of world.entities.values())
    if (thing.team === team.id && thing.kind === 'storage' && thing.shape === 'building' && isBuilt(thing)) storages++
  return TUNING.room.base * (1 + TUNING.goodsForEachTeammate * Math.max(0, team.size - 1)) + TUNING.room.eachStorage * storages
}

/** How much one of these heals at once. */
export const healOf = (world: World, healer: Body): number => (bodyOf(healer.kind).heal?.amount ?? 0) * (1 + fromUpgrades(world, healer, 'heals'))

export function populationRoom(world: World, player: Player): number {
  const rules = TUNING.population
  let room = startingRoom(world.teams[player.team].size) + rules.eachTeamLevel * (teamLevelOf(world.teams[player.team]) - 1)
  if (player.picks.includes('horde')) room += rules.horde
  for (const thing of world.entities.values())
    if (thing.kind === 'house' && thing.shape === 'building' && thing.team === player.team && isBuilt(thing))
      room += rules.house * (thing.owner === player.id ? 1 : rules.houseForTeammates)
  return Math.floor(room)
}

/** What's alive, and what they've ordered, at whoever's building. */
export function populationUsed(world: World, player: Player): number {
  let used = 0
  for (const thing of world.entities.values()) {
    if (thing.shape === 'building') {
      for (const job of thing.jobs) if (job.by === player.id) used += bodyOf(job.kind).population ?? 0
    } else if (thing.owner === player.id) used += bodyOf(thing.kind).population ?? 0
  }
  return used
}

/** What a building trains at this moment. The rest of its queue waits. */
export function inTraining(world: World, building: Building): Job[] {
  const { trains } = buildingOf(building.kind)
  if (!trains || !isBuilt(building)) return []
  if (trains === 'inTurn') return building.jobs.slice(0, picked(world, building, 'massTraining') ? 2 : 1)
  const kinds = new Set<BodyKind>()
  return building.jobs.filter(({ kind }) => !kinds.has(kind) && kinds.add(kind))
}

/** Seconds of this job done in one. */
export const speedOfJob = (world: World, building: Building, job: Job): number =>
  trainingSpeed(world.players.get(job.by)?.picks ?? [], building.overclockUntil > world.tick)

export const middleOf = (world: World): Point => ({ x: (world.map.width * world.map.tile) / 2, y: (world.map.height * world.map.tile) / 2 })

/** How it looks: shared/looks.ts. */
export function lookOf(world: World, thing: Entity, levels?: Record<TeamId, number>): { tier: number; marks: number } {
  if (thing.team === null) return { tier: 1, marks: 0 }
  const owner = ownerOf(world, thing)
  const champion = thing.shape === 'body' && bodyOf(thing.kind).role === 'champion'
  const tier = champion && owner ? owner.level : (levels?.[thing.team] ?? teamLevelOf(world.teams[thing.team]))
  return { tier, marks: owner ? marksOn(thing.kind, owner.picks) : 0 }
}

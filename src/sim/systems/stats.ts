// How strong things are, after Levels, Team levels and talents. Only reads.

import { ticks, type Point, type TeamId } from '../basics.ts'
import { ABILITIES } from '../content/abilities.ts'
import { bodyOf, buildingOf, kindOf, type Kind } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import type { TalentId } from '../content/talents.ts'
import { marksOn } from '../shared/looks.ts'
import type { Body, Building, Entity, Player, Team, World } from '../world.ts'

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

export const isBuilt = (building: Building): boolean => building.built >= 1

/** Anything a Tower is: it shoots for itself and isn't the Core. */
const isTower = (kind: Kind): boolean => {
  const stats = kindOf(kind)
  return stats.shape === 'building' && stats.attack !== undefined && stats.cost !== undefined
}

export const siegeMinutes = (world: World): number => Math.max(0, world.tick / ticks(1) - TUNING.siege.from) / 60
export const siegeStrength = (world: World): number => 1 + siegeMinutes(world) * TUNING.siege.grow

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
    health *= 1 + TUNING.gear.eachLevel * owner.gear.armor
    return health
  }
  let health = stats.health * (1 + GROWTH.armyHealth * extraTeamLevels)
  if (role === 'army' && owner?.picks.includes('elite')) health *= GROWTH.elite
  return health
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
    return (damage * fromTeam * strong * fromTrophies) / Math.sqrt(siegeStrength(world))
  }
  if (bodyOf(thing.kind).role === 'champion' && owner) {
    const sharp = owner.picks.includes('sharpshooter') ? GROWTH.sharpshooterDamage : 1
    return damage * (1 + GROWTH.championDamage * (owner.level - 1)) * sharp * (1 + TUNING.gear.eachLevel * owner.gear.weapon) * fromWins
  }
  return damage * fromTeam * (picked(world, thing, 'elite') ? GROWTH.elite : 1) * fromWins
}

export function reachOf(world: World, thing: Entity): number {
  const reach = kindOf(thing.kind).attack?.reach ?? 0
  if (thing.team === null) return reach
  if (thing.shape === 'body' && bodyOf(thing.kind).role === 'champion' && picked(world, thing, 'sharpshooter')) return reach + GROWTH.sharpshooterReach
  if (isTower(thing.kind) && picked(world, thing, 'strongWalls')) return reach + GROWTH.strongWallsReach
  return reach
}

export function splashOf(world: World, thing: Entity): number {
  if (thing.team !== null) {
    if (thing.shape === 'body' && bodyOf(thing.kind).role === 'champion' && picked(world, thing, 'brawler')) return GROWTH.brawlerSplash
    if (isTower(thing.kind) && picked(world, thing, 'frostTowers')) return GROWTH.frostSplash
  }
  return kindOf(thing.kind).attack?.splash ?? 0
}

export const frosts = (world: World, thing: Entity): boolean => isTower(thing.kind) && picked(world, thing, 'frostTowers')

export function speedOf(world: World, body: Body): number {
  if (body.stunUntil > world.tick) return 0
  const { speed, role } = bodyOf(body.kind)
  let now = speed
  if (role === 'champion' && picked(world, body, 'dash')) now *= GROWTH.dashSpeed
  if (role === 'army' && picked(world, body, 'raiders')) now *= GROWTH.raidersSpeed
  if (body.cryUntil > world.tick) now *= ABILITIES.warCry.haste
  if (body.slowUntil > world.tick) now *= TUNING.fight.slowedSpeed
  return now
}

export const sightOf = (thing: Entity): number =>
  thing.shape === 'building' && !isBuilt(thing) ? TUNING.building.siteSight : kindOf(thing.kind).sight

/** Room in a Team's Core and Storage, for each of its goods. */
export function roomFor(world: World, team: Team): number {
  let storages = 0
  for (const thing of world.entities.values())
    if (thing.team === team.id && thing.kind === 'storage' && thing.shape === 'building' && isBuilt(thing)) storages++
  return TUNING.room.base * (1 + TUNING.goodsForEachTeammate * Math.max(0, team.size - 1)) + TUNING.room.eachStorage * storages
}

export function populationRoom(world: World, player: Player): number {
  const rules = TUNING.population
  let room = rules.start + rules.eachTeamLevel * (teamLevelOf(world.teams[player.team]) - 1)
  if (player.picks.includes('horde')) room += rules.horde
  for (const thing of world.entities.values())
    if (thing.kind === 'house' && thing.shape === 'building' && thing.team === player.team && isBuilt(thing))
      room += rules.house * (thing.owner === player.id ? 1 : rules.houseForTeammates)
  return Math.floor(room)
}

/** What's alive, and what's waiting in a Barracks. */
export function populationUsed(world: World, player: Player): number {
  let used = 0
  for (const thing of world.entities.values()) {
    if (thing.owner !== player.id) continue
    if (thing.shape === 'body') used += bodyOf(thing.kind).population ?? 0
    else for (const job of thing.jobs) used += bodyOf(job.kind).population ?? 0
  }
  return used
}

export const middleOf = (world: World): Point => ({ x: (world.map.width * world.map.tile) / 2, y: (world.map.height * world.map.tile) / 2 })

/** How it looks: shared/looks.ts. */
export function lookOf(world: World, thing: Entity, levels?: Record<TeamId, number>): { tier: number; marks: number } {
  if (thing.team === null) return { tier: 1, marks: 0 }
  const owner = ownerOf(world, thing)
  const champion = thing.shape === 'body' && bodyOf(thing.kind).role === 'champion'
  const tier = champion && owner ? owner.level : (levels?.[thing.team] ?? teamLevelOf(world.teams[thing.team]))
  return { tier, marks: owner ? marksOn(thing.kind, owner.picks) : 0 }
}

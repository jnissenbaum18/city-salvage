// How strong something is, after its Levels, talents, Gear and formation. The server fights with these and the browser shows them.
// What's only for a moment, such as being slowed, isn't here: systems/stats.ts adds that.

import type { FormationEffects } from '../content/formations.ts'
import { bodyOf, buildingOf, kindOf, type BodyKind, type BuildingKind, type Kind } from '../content/kinds.ts'
import type { Held } from '../content/gear.ts'
import { TUNING } from '../content/tuning.ts'
import { rowOf } from './formation.ts'
import { gainOf } from './gear.ts'
import type { Role } from './roles.ts'
import type { Picks } from './talents.ts'
import { sumOf } from './upgrades.ts'

const GROWTH = TUNING.growth

/** Everything that decides it. `level`, `role`, `picks` and `gear` are its owner's. */
export type Strong = {
  kind: Kind
  /** Null without Roles. */
  role: Role | null
  teamLevel: number
  level: number
  picks: Picks
  gear: readonly Pick<Held, 'gear'>[]
  /** Its Team's, and whether the big monster's boost is on. */
  trophies: number
  /** How many times as hard the big monster's gift makes it hit: 1 is not at all. */
  buff: number
  /** What its formation does, while that counts. */
  formation: FormationEffects
  /** How many of its kind's its owner has. Army Units only. */
  upgrades: number
}

const roleOf = (kind: Kind) => (kindOf(kind).shape === 'body' ? bodyOf(kind as BodyKind).role : null)

/** With Roles, how many times as strong as kinds.ts says a Hero is, or a turret of its. */
export const timesOf = ({ kind, role }: Pick<Strong, 'kind' | 'role'>): { health: number; damage: number; toHeroes: { attacks: number; abilities: number } } =>
  (role === 'hero' ? TUNING.withRoles.times[kind as BodyKind] : undefined) ?? AS_THEY_ARE
const AS_THEY_ARE = { health: 1, damage: 1, toHeroes: { attacks: 1, abilities: 1 } }

/** What each of its owner's Levels adds to a Champion or its turret, as a share of what it begins with. */
const eachLevel = ({ role }: Pick<Strong, 'role'>): { health: number; damage: number } =>
  role === 'hero' ? TUNING.withRoles.eachLevel : { health: GROWTH.championHealth, damage: GROWTH.championDamage }

/** Who is hit, as far as it matters to what a Hero does. */
export type Struck = 'building' | 'hero' | 'army' | 'other'
/** The share of a Hero's damage, or its turret's, that counts against each. What burns round it counts as an ability. */
export function shareAgainst(by: Pick<Strong, 'kind' | 'role'>, struck: Struck, how: 'attacks' | 'abilities'): number {
  if (by.role !== 'hero' || struck === 'other') return 1
  if (struck === 'building') return 1 / timesOf(by).damage
  if (struck === 'hero') return timesOf(by).toHeroes[how]
  return how === 'abilities' ? TUNING.withRoles.abilityAgainstArmy : 1
}

/** Anything a Tower is: it shoots for itself and isn't the Core. */
export function isTower(kind: Kind): boolean {
  const stats = kindOf(kind)
  return stats.shape === 'building' && stats.attack !== undefined && stats.cost !== undefined
}

/** A Core's is its Team's size's business, and isn't here. */
export function healthOf(it: Strong): number {
  const { kind, teamLevel, level, picks, gear, upgrades } = it
  const stats = kindOf(kind)
  if (stats.shape === 'building') {
    let health = stats.health * (1 + GROWTH.teamBuildingHealth * (teamLevel - 1))
    if ((isTower(kind) || buildingOf(kind as BuildingKind).ownPass) && picks.includes('strongWalls')) health *= GROWTH.strongWallsHealth
    return health
  }
  const role = roleOf(kind)
  if (role === 'champion') {
    let health = stats.health * timesOf(it).health * (1 + eachLevel(it).health * (level - 1))
    if (picks.includes('brawler')) health *= GROWTH.brawlerHealth
    if (picks.includes('thickPlate')) health *= GROWTH.thickPlate
    health *= 1 + gainOf(gear, 'health')
    return health
  }
  // a turret grows with whoever put it there
  if (role === 'turret') return stats.health * timesOf(it).health * (1 + eachLevel(it).health * (level - 1)) * (picks.includes('toughCasing') ? GROWTH.toughCasing : 1)
  const health = stats.health * (1 + GROWTH.armyHealth * (teamLevel - 1))
  return health * (role === 'army' && picks.includes('elite') ? GROWTH.elite : 1) * (1 + sumOf(kind, upgrades, 'health'))
}

/** Of one hit, before what it's good or bad against. */
export function damageBy(it: Strong): number {
  const { kind, teamLevel, level, picks, gear, trophies, buff, upgrades } = it
  const damage = (kindOf(kind).attack?.damage ?? 0) * timesOf(it).damage
  const fromTeam = 1 + GROWTH.teamDamage * (teamLevel - 1)
  const { trophy } = TUNING.bigMonster
  const fromTrophies = 1 + trophy.damage * trophies
  const role = roleOf(kind)
  if (role === null) return damage * fromTeam * (isTower(kind) && picks.includes('strongWalls') ? GROWTH.strongWallsDamage : 1) * fromTrophies
  const fromWins = fromTrophies * buff
  if (role === 'champion') {
    const sharp = picks.includes('thornStaff') ? GROWTH.thornStaff : 1
    return damage * (1 + eachLevel(it).damage * (level - 1)) * sharp * (1 + gainOf(gear, 'damage')) * fromWins
  }
  if (role === 'turret') return damage * (1 + eachLevel(it).damage * (level - 1)) * fromWins
  return damage * fromTeam * (picks.includes('elite') ? GROWTH.elite : 1) * (1 + sumOf(kind, upgrades, 'damage')) * fromWins
}

/** With Roles, how many times as strong a Camp's monster is as kinds.ts says. */
export const guardTimes = (kind: BodyKind): { health: number; damage: number } => TUNING.withRoles.camps[kind] ?? { health: 1, damage: 1 }

/** How many times as strong as it began a monster is by now, in health and damage. `tough` is a Camp's with Roles. */
export const grownBy = (seconds: number, tough: boolean): number => 1 + seconds / (tough ? TUNING.withRoles.campsGrowOver : TUNING.monsters.growOver)

/** A monster's grows all match, and the big one's with each that has fallen. */
export function monsterDamage(kind: BodyKind, seconds: number, fallen: number, tough: boolean): number {
  const damage = (bodyOf(kind).attack?.damage ?? 0) * (tough ? guardTimes(kind).damage : 1)
  return kind === 'bigMonster' ? damage * (1 + TUNING.bigMonster.growDamage * fallen) : damage * grownBy(seconds, tough)
}

export function reachBy({ kind, picks, upgrades }: Strong): number {
  const reach = kindOf(kind).attack?.reach ?? 0
  const champion = roleOf(kind) === 'champion'
  if (champion && picks.includes('longBarrel')) return reach + GROWTH.longBarrelReach
  if (isTower(kind) && picks.includes('strongWalls')) return reach + GROWTH.strongWallsReach
  return reach * (1 + sumOf(kind, upgrades, 'reach'))
}

export function splashBy({ kind, picks, upgrades }: Strong): number {
  const champion = roleOf(kind) === 'champion'
  if (champion && picks.includes('brawler')) return GROWTH.brawlerSplash
  if (champion && picks.includes('heavyMace')) return GROWTH.heavyMaceSplash
  if (isTower(kind) && picks.includes('frostTowers')) return GROWTH.frostSplash
  const splash = kindOf(kind).attack?.splash ?? 0
  return Math.max(splash * (1 + sumOf(kind, upgrades, 'wider')), sumOf(kind, upgrades, 'sweep'))
}

/** How much faster it hits. */
export function rateBy({ kind, picks, gear, formation }: Strong): number {
  const role = roleOf(kind)
  if (role === null) return 1
  let rate = 1
  if (rowOf(kind as BodyKind) === 'shooters') rate *= formation.shootersRate ?? 1
  if (role === 'turret' && picks.includes('rapidTurrets')) rate *= GROWTH.rapidTurrets
  if (role === 'champion') rate *= (1 + gainOf(gear, 'rate')) * (picks.includes('duelist') ? GROWTH.duelist.rate : 1)
  return rate
}

/** Pixels a second. */
export function speedBy({ kind, role: whose, picks, gear, formation, upgrades }: Strong): number {
  const role = roleOf(kind)
  if (role === null) return 0
  let now = bodyOf(kind as BodyKind).speed
  if (role === 'champion' && picks.includes('dash')) now *= GROWTH.dashSpeed
  if (role === 'champion') now *= (1 + gainOf(gear, 'speed')) * (whose === 'hero' ? TUNING.withRoles.speed : 1)
  if (role === 'army' && picks.includes('raiders')) now *= GROWTH.raidersSpeed
  return now * (1 + sumOf(kind, upgrades, 'speed')) * (formation.speed ?? 1)
}

/** What one of these heals at once. */
export const healBy = ({ kind, upgrades }: Pick<Strong, 'kind' | 'upgrades'>): number => {
  const stats = kindOf(kind)
  return (stats.shape === 'body' ? (stats.heal?.amount ?? 0) : 0) * (1 + sumOf(kind, upgrades, 'heals'))
}

/** What this many more Team levels give, in words. Each adds a share of what things begin with. */
export function teamLevelsGive(levels: number): string {
  const share = (each: number): string => `+${Math.round(each * levels * 100)}%`
  return `Units ${share(GROWTH.armyHealth)} health, ${share(GROWTH.teamDamage)} damage. Buildings ${share(GROWTH.teamBuildingHealth)} health. Room for ${TUNING.population.eachTeamLevel * levels} more Units`
}

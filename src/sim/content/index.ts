// Types worked out from the lists, so adding a line to a list is all it takes. Nothing to review here.

import { ROCKET_PARTS, SALVAGE, SUIT, SUPPLIES, UPGRADES, WEAPONS } from './items.ts'
import { RECIPES } from './fabrication.ts'
import { FALLING_WRECKAGE, LOOT, LOOT_SPOTS, WRECKAGE } from './loot.ts'
import { RESEARCH, type BoostKind } from './research.ts'
import { MODULES, TRUCK_SIZES } from './truck.ts'
import { UNITS } from './units.ts'
import { CREWS, ROLES } from './stranded.ts'
import type { Vec3 } from '../basics.ts'

export * from './items.ts'
export * from './fabrication.ts'
export * from './loot.ts'
export * from './research.ts'
export * from './team-size.ts'
export * from './truck.ts'
export * from './units.ts'
export * from './stranded.ts'
export * from './practice.ts'
export * from './balance.ts'

export type WeaponKind = keyof typeof WEAPONS
/** Guns are individual things with their own upgrades. Everything else is just a count. */
export type GearKind = WeaponKind
export type UpgradeKind = keyof typeof UPGRADES
export type UpgradeSlot = (typeof UPGRADES)[UpgradeKind]['slot']
export type SuitSlot = (typeof SUIT)['slots'][number]
export type GunSlot = Exclude<UpgradeSlot, SuitSlot>
export type SalvageKind = keyof typeof SALVAGE
export type RocketPartKind = keyof typeof ROCKET_PARTS
export type StackKind = UpgradeKind | keyof typeof SUPPLIES | SalvageKind | RocketPartKind
export type ItemKind = GearKind | StackKind

export type RecipeKind = keyof typeof RECIPES
export type ModuleKind = keyof typeof MODULES
export type TechKind = keyof typeof RESEARCH
export type UnitKind = keyof typeof UNITS
export type RoleKind = keyof typeof ROLES
export type CrewKind = keyof typeof CREWS
export type LootSpot = keyof typeof LOOT_SPOTS
export type Rarity = keyof typeof LOOT
export type FallingWreckageKind = keyof typeof FALLING_WRECKAGE
export type WreckageKind = keyof typeof WRECKAGE | FallingWreckageKind

export type Cost = Partial<Record<SalvageKind, number>>
export type Amount = { item: ItemKind; count: number }
type Buildable = { cost: Cost; seconds: number; needs: TechKind | null }
export type Branch = (typeof RESEARCH)[TechKind]['branch']

export const ITEMS: Record<ItemKind, { name: string; space: number }> = { ...WEAPONS, ...UPGRADES, ...SUPPLIES, ...SALVAGE, ...ROCKET_PARTS }
export const isGearKind = (item: ItemKind): item is GearKind => item in WEAPONS
export const isWeaponKind = (item: ItemKind): item is WeaponKind => item in WEAPONS
export const isRocketPart = (item: ItemKind): item is RocketPartKind => item in ROCKET_PARTS
export const keysOf = <K extends string>(list: Record<K, unknown>): K[] => Object.keys(list) as K[]

// Spelling mistakes in the lists become compiler errors here.
RECIPES satisfies Record<string, Buildable & { makes: Amount | { turret: 'auto' | 'manned' } | { unit: UnitKind } }>
MODULES satisfies Record<string, Buildable & { size: Vec3; hp: number; capacity: number }>
RESEARCH satisfies Record<string, Omit<Buildable, 'needs'> & { branch: 'armory' | 'engineering' | 'robotics'; needs: readonly TechKind[]; boost?: Partial<Record<BoostKind, number>> }>
TRUCK_SIZES satisfies readonly (Buildable & { grid: Vec3 })[]
LOOT satisfies Record<string, readonly Amount[]>
WRECKAGE satisfies Record<string, { holds: readonly { item: SalvageKind; count: number }[] }>
FALLING_WRECKAGE satisfies Record<string, { holds: readonly { item: SalvageKind; count: number }[]; scatters: readonly Rarity[] }>
WEAPONS satisfies Record<string, { ammo: StackKind; slots: readonly UpgradeSlot[] }>
ROLES satisfies Record<string, { hp: number; gun: WeaponKind; ammo: number; suit: readonly UpgradeKind[] }>
CREWS satisfies Record<string, { members: readonly RoleKind[]; machines: readonly UnitKind[]; stash: readonly { item: SalvageKind; count: number }[] }>
UNITS satisfies Record<string, { hp: number; speed: number; visionRadius: number; flies: boolean; carries: number; can: readonly string[] }>

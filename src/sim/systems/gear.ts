// Guns and armor: their upgrade slots, and what they can do with the upgrades fitted.

import { seconds, type GearId } from '../basics.ts'
import type { HandlersFor, Rejection } from '../commands.ts'
import { ARMOR, BALANCE, UPGRADES, WEAPONS, isWeaponKind, type UpgradeKind, type UpgradeSlot } from '../content/index.ts'
import type { Gear, Player, World } from '../world.ts'
import { countIn, findGear, putStack, spaceLeft, takeStack } from './items.ts'

type Effect = { magazineTimes?: number; zoom?: number; noiseTimes?: number; absorbsPlus?: number }
const effects = (gear: Gear): Effect[] => Object.values(gear.fitted).map((upgrade) => UPGRADES[upgrade].effect)

/** A gun's numbers with its upgrades counted in. Null for armor. */
export function weaponStats(gear: Gear) {
  if (!isWeaponKind(gear.item)) return null
  const base = WEAPONS[gear.item]
  const stats = { ...base, magazine: base.magazine as number, zoom: base.zoom as number, noise: 1 }
  for (const e of effects(gear)) {
    stats.magazine = Math.round(stats.magazine * (e.magazineTimes ?? 1))
    stats.zoom = Math.max(stats.zoom, e.zoom ?? 1)
    stats.noise *= e.noiseTimes ?? 1
  }
  return stats
}

/** The share of damage this player's armor stops. */
export function armorOf(player: Player): number {
  const gear = player.worn === null ? null : findGear(player.inventory, player.worn)
  if (!gear || isWeaponKind(gear.item)) return 0
  const base: number = ARMOR[gear.item].absorbs
  return Math.min(0.9, effects(gear).reduce((sum, e) => sum + (e.absorbsPlus ?? 0), base))
}

export const slotsOf = (gear: Gear): readonly UpgradeSlot[] => (isWeaponKind(gear.item) ? WEAPONS[gear.item] : ARMOR[gear.item]).slots

export function heldWeapon(player: Player): Gear | null {
  return player.held === null ? null : findGear(player.inventory, player.held)
}

/** Takes the upgrade out and puts it in the backpack, along with any bullets that no longer fit in the gun. */
function unfit(player: Player, gear: Gear, slot: UpgradeSlot): void {
  const upgrade = gear.fitted[slot]
  if (!upgrade) return
  delete gear.fitted[slot]
  putStack(player.inventory, upgrade, 1)
  const stats = weaponStats(gear)
  if (stats && gear.loaded > stats.magazine) {
    putStack(player.inventory, stats.ammo, gear.loaded - stats.magazine)
    gear.loaded = stats.magazine
  }
}

// ---------- Reloading ----------

export function startReload(world: World, player: Player): Rejection {
  const gun = heldWeapon(player)
  const stats = gun && weaponStats(gun)
  if (!gun || !stats) return "You aren't holding a gun"
  if (player.reloading) return 'Already reloading'
  if (gun.loaded >= stats.magazine) return "It's full"
  if (countIn(player.inventory, stats.ammo) === 0) return 'You have no ammunition for it'
  player.reloading = { gun: gun.id, doneAt: world.tick + seconds(stats.reload) }
  return null
}

export function tickReload(world: World, player: Player): void {
  const { reloading } = player
  if (!reloading) return
  const gun = heldWeapon(player)
  const stats = gun && weaponStats(gun)
  if (player.place.at !== 'foot' || !stats || gun.id !== reloading.gun) player.reloading = null
  else if (world.tick >= reloading.doneAt) {
    gun.loaded += takeStack(player.inventory, stats.ammo, stats.magazine - gun.loaded)
    player.reloading = null
  }
}

const ownGear = (player: Player, id: GearId): Gear | null => findGear(player.inventory, id)

export const gearCommands: HandlersFor<'equip' | 'fitUpgrade' | 'removeUpgrade' | 'reload'> = {
  reload: (world, player) => startReload(world, player),
  equip(_world, player, { gear: id }) {
    const gear = ownGear(player, id)
    if (!gear) return "You don't have that"
    if (isWeaponKind(gear.item)) player.held = id
    else player.worn = id
    return null
  },
  fitUpgrade(_world, player, { gear: id, upgrade }) {
    const gear = ownGear(player, id)
    if (!gear || countIn(player.inventory, upgrade) < 1) return "You don't have that"
    const slot: UpgradeSlot = UPGRADES[upgrade as UpgradeKind].slot
    if (!slotsOf(gear).includes(slot)) return `It has no ${slot} slot`
    takeStack(player.inventory, upgrade, 1)
    unfit(player, gear, slot)
    gear.fitted[slot] = upgrade
    return null
  },
  removeUpgrade(_world, player, { gear: id, slot }) {
    const gear = ownGear(player, id)
    const upgrade = gear?.fitted[slot]
    if (!gear || !upgrade) return 'Nothing is fitted there'
    if (spaceLeft(player.inventory, BALANCE.backpackCapacity) < UPGRADES[upgrade].space) return "There isn't room in your backpack"
    unfit(player, gear, slot)
    return null
  },
}

// Guns and the Suit: their Upgrade Slots, and what they can do with the Upgrades fitted.

import { seconds, type GearId } from '../basics.ts'
import { boost } from '../boosts.ts'
import type { HandlersFor, Rejection } from '../commands.ts'
import { BALANCE, SUIT, UPGRADES, WEAPONS, type GunSlot, type SuitSlot, type UpgradeKind, type UpgradeSlot } from '../content/index.ts'
import type { Fighter, Gear, Player, World } from '../world.ts'
import { countIn, findGear, putStack, spaceLeft, takeStack } from './items.ts'

type Effect = {
  magazineTimes?: number; zoom?: number; noiseTimes?: number
  absorbs?: number; backpackTimes?: number; speedTimes?: number; visionTimes?: number; heals?: number; after?: number
}
const effectOf = (upgrade: UpgradeKind): Effect => UPGRADES[upgrade].effect
const effects = (fitted: Partial<Record<UpgradeSlot, UpgradeKind>>): Effect[] => Object.values(fitted).map(effectOf)

/** A gun's numbers with its Upgrades counted in. */
export function weaponStats(gear: Gear) {
  const base = WEAPONS[gear.item]
  const stats = { ...base, magazine: base.magazine as number, zoom: base.zoom as number, noise: 1 }
  for (const e of effects(gear.fitted)) {
    stats.magazine = Math.round(stats.magazine * (e.magazineTimes ?? 1))
    stats.zoom = Math.max(stats.zoom, e.zoom ?? 1)
    stats.noise *= e.noiseTimes ?? 1
  }
  return stats
}

/** What a Suit does with the Upgrades fitted. A bare Suit stops no damage and changes nothing. */
export function suitStats(player: Pick<Fighter, 'suit'>) {
  const stats = { absorbs: 0, backpackTimes: 1, speedTimes: 1, visionTimes: 1, heals: 0, after: 0 }
  for (const e of effects(player.suit)) {
    stats.absorbs += e.absorbs ?? 0
    stats.backpackTimes *= e.backpackTimes ?? 1
    stats.speedTimes *= e.speedTimes ?? 1
    stats.visionTimes *= e.visionTimes ?? 1
    if (e.heals) [stats.heals, stats.after] = [e.heals, e.after ?? 0]
  }
  stats.absorbs = Math.min(0.9, stats.absorbs)
  return stats
}

/** Sprinting speeds you up, running forwards with the gun down. Some guns slow you down while you fire them. */
export function walkingPace(fighter: Fighter): number {
  const { sprint, forward, fire, aim } = fighter.input
  if (sprint && forward > 0 && !fire && !aim) return BALANCE.sprintTimes
  const gun = fire ? heldWeapon(fighter) : null
  return gun ? weaponStats(gun).walking : 1
}

export const maxHealth = (world: World): number => BALANCE.playerHp * boost(world, 'playerHealth')
export const backpackSize = (player: Pick<Fighter, 'suit'>): number => BALANCE.backpackCapacity * suitStats(player).backpackTimes

const isSuitSlot = (slot: UpgradeSlot): slot is SuitSlot => (SUIT.slots as readonly string[]).includes(slot)
export const slotsOf = (gear: Gear): readonly GunSlot[] => WEAPONS[gear.item].slots

export function heldWeapon(player: Pick<Fighter, 'held' | 'inventory'>): Gear | null {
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

export function startReload(world: World, player: Fighter): Rejection {
  const gun = heldWeapon(player)
  const stats = gun && weaponStats(gun)
  if (!gun || !stats) return "You aren't holding a gun"
  if (player.reloading) return 'Already reloading'
  if (gun.loaded >= stats.magazine) return "It's full"
  if (countIn(player.inventory, stats.ammo) === 0) return 'You have no ammunition for it'
  player.reloading = { gun: gun.id, doneAt: world.tick + seconds(stats.reload / boost(world, 'reloadSpeed')) }
  return null
}

/** `canReload` is false if they can't use their hands right now (not on foot, or Downed). */
export function tickReload(world: World, player: Fighter, canReload: boolean): void {
  const { reloading } = player
  if (!reloading) return
  const gun = heldWeapon(player)
  const stats = gun && weaponStats(gun)
  if (!canReload || !stats || gun.id !== reloading.gun) player.reloading = null
  else if (world.tick >= reloading.doneAt) {
    gun.loaded += takeStack(player.inventory, stats.ammo, stats.magazine - gun.loaded)
    player.reloading = null
  }
}

const ownGear = (player: Player, id: GearId): Gear | null => findGear(player.inventory, id)

export const gearCommands: HandlersFor<'equip' | 'fitUpgrade' | 'removeUpgrade' | 'fitSuitUpgrade' | 'removeSuitUpgrade' | 'reload'> = {
  reload: (world, player) => startReload(world, player),
  equip(_world, player, { gear: id }) {
    if (!ownGear(player, id)) return "You don't have that"
    player.held = id
    return null
  },
  fitUpgrade(_world, player, { gear: id, upgrade }) {
    const gear = ownGear(player, id)
    if (!gear || countIn(player.inventory, upgrade) < 1) return "You don't have that"
    const slot: UpgradeSlot = UPGRADES[upgrade].slot
    if (isSuitSlot(slot)) return 'That goes on your Suit'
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
    if (spaceLeft(player.inventory, backpackSize(player)) < UPGRADES[upgrade].space) return "There isn't room in your backpack"
    unfit(player, gear, slot)
    return null
  },
  /** Swaps out whatever was in that slot, which goes in your backpack. */
  fitSuitUpgrade(_world, player, { upgrade }) {
    if (countIn(player.inventory, upgrade) < 1) return "You don't have that"
    const slot: UpgradeSlot = UPGRADES[upgrade].slot
    if (!isSuitSlot(slot)) return 'That goes on a gun'
    takeStack(player.inventory, upgrade, 1)
    const old = player.suit[slot]
    player.suit[slot] = upgrade
    if (old) putStack(player.inventory, old, 1)
    return null
  },
  removeSuitUpgrade(_world, player, { slot }) {
    const upgrade = player.suit[slot]
    if (!upgrade) return 'Nothing is fitted there'
    const without = { ...player.suit }
    delete without[slot]
    // Taking out Servos shrinks the backpack, so everything in it has to fit the smaller one.
    if (spaceLeft(player.inventory, backpackSize({ ...player, suit: without })) < UPGRADES[upgrade].space) return "There isn't room in your backpack"
    delete player.suit[slot]
    putStack(player.inventory, upgrade, 1)
    return null
  },
}

// Items wherever they are: backpacks, the Truck Inventory, Corpses and the ground.
// The Truck Inventory is the Truck's built-in hold and every working Cargo Hold, taken together.

import { distance, vec, type EntityId, type GearId, type Vec3 } from '../basics.ts'
import { groundHeight, hasLineOfSight } from '../city/index.ts'
import type { Container, HandlersFor, Rejection } from '../commands.ts'
import {
  BALANCE, BUILT_IN_HOLD, ITEMS, LOOT, LOOT_SPOTS, MODULES, ROCKET_PARTS, WEAPONS, WRECKAGE,
  isGearKind, isRocketPart, isWeaponKind, keysOf, type ItemKind, type LootSpot, type Rarity, type StackKind, type WreckageKind,
} from '../content/index.ts'
import { besideTruck, findModule, newId, roll, workingHolds, type Gear, type Item, type Player, type Stack, type World } from '../world.ts'
import { isOperator } from './cab.ts'
import { backpackSize } from './gear.ts'
import { isNearTruck, isUnderTruck } from './truck.ts'

// ---------- Lists of items ----------

const isGear = (item: Item): item is Gear => 'id' in item

export const spaceLeft = (items: Item[], capacity: number): number =>
  capacity - items.reduce((sum, i) => sum + ITEMS[i.item].space * (isGear(i) ? 1 : i.count), 0)

export const countIn = (items: Item[], kind: StackKind): number =>
  items.reduce((sum, i) => sum + (!isGear(i) && i.item === kind ? i.count : 0), 0)

export const findGear = (items: Item[], id: GearId): Gear | null => items.filter(isGear).find((g) => g.id === id) ?? null

export function putStack(items: Item[], kind: StackKind, count: number): void {
  const stack = items.find((i) => i.item === kind)
  if (stack && !isGear(stack)) stack.count += count
  else if (count > 0) items.push({ item: kind, count })
}

/** Takes up to this many and returns how many it got. */
export function takeStack(items: Item[], kind: StackKind, count: number): number {
  const stack = items.find((i) => i.item === kind)
  if (!stack || isGear(stack)) return 0
  const taken = Math.min(stack.count, count)
  stack.count -= taken
  if (stack.count === 0) items.splice(items.indexOf(stack), 1)
  return taken
}

/** A fresh gun comes fully loaded. */
export function newItem(world: World, kind: ItemKind, count: number): Item {
  if (!isGearKind(kind)) return { item: kind, count }
  return { item: kind, id: newId(world), fitted: {}, loaded: isWeaponKind(kind) ? WEAPONS[kind].magazine : 0 }
}

// ---------- The Truck Inventory ----------

const holds = (world: World): { items: Item[]; capacity: number }[] => [
  { items: world.truck.hold, capacity: BUILT_IN_HOLD.capacity },
  ...workingHolds(world).map((m) => ({ items: m.contents, capacity: MODULES[m.kind].capacity })),
]

/** How many of these fit. The tiny extra stops rounding from losing the last one. */
export const roomFor = (items: Item[], capacity: number, kind: ItemKind): number => Math.max(0, Math.floor(spaceLeft(items, capacity) / ITEMS[kind].space + 1e-6))

export function fitsInTruck(world: World, item: Item): boolean {
  return holds(world).reduce((sum, h) => sum + roomFor(h.items, h.capacity, item.item), 0) >= (isGear(item) ? 1 : item.count)
}

/** Stores as much as fits and returns what didn't, or null. */
export function storeInTruck(world: World, item: Item): Item | null {
  if (isGear(item)) {
    const hold = holds(world).find((h) => roomFor(h.items, h.capacity, item.item) >= 1)
    hold?.items.push(item)
    return hold ? null : item
  }
  let left = item.count
  for (const hold of holds(world)) {
    const fits = Math.min(left, roomFor(hold.items, hold.capacity, item.item))
    if (fits > 0) putStack(hold.items, item.item, fits)
    left -= fits
  }
  return left > 0 ? { item: item.item, count: left } : null
}

type Price = Partial<Record<StackKind, number>>

export const canPay = (world: World, price: Price): boolean =>
  keysOf(price as Record<StackKind, number>).every((kind) => holds(world).reduce((sum, h) => sum + countIn(h.items, kind), 0) >= price[kind]!)

/** Takes the whole price, or nothing and returns false. Everything the Truck spends goes through this. */
export function payFromTruck(world: World, price: Price): boolean {
  if (!canPay(world, price)) return false
  for (const kind of keysOf(price as Record<StackKind, number>)) {
    let left = price[kind]!
    for (const hold of holds(world)) left -= takeStack(hold.items, kind, left)
  }
  return true
}

/** Anything that no longer fits is left on the ground beside the Truck. */
export function refundToTruck(world: World, price: Price): void {
  for (const kind of keysOf(price as Record<StackKind, number>)) {
    const left = storeInTruck(world, { item: kind, count: price[kind]! })
    if (left) dropOnGround(world, [left], besideTruck(world))
  }
}

// ---------- The city ----------

/** Dropped in the back of the Truck, it falls through to the ground below rather than riding along in mid-air. */
const onTheGround = (world: World, { x, z }: Vec3): Vec3 => vec(x, groundHeight(world.city, x, z), z)

/** Things on the ground stay there for the whole match. */
export function dropOnGround(world: World, contents: Item[], position: Vec3): EntityId | null {
  if (contents.length === 0) return null
  const id = newId<EntityId>(world)
  world.entities.set(id, { kind: 'item', id, position, contents })
  return id
}

/**
 * Rocket Parts can never be lost, or the match couldn't be won. Anything about to destroy items calls this first.
 * Puts any Rocket Parts on the ground and returns everything else.
 */
export function dropRocketParts(world: World, items: Item[], position: Vec3): Item[] {
  dropOnGround(world, items.filter((i) => isRocketPart(i.item)), position)
  return items.filter((i) => !isRocketPart(i.item))
}

/** One random thing of this rarity. */
export function dropLoot(world: World, rarity: Rarity, at: Vec3): void {
  const { item, count } = LOOT[rarity][Math.floor(roll(world) * LOOT[rarity].length)]!
  dropOnGround(world, [newItem(world, item, count)], at)
}

/** Once, at the start of a match. After that, anything new falls from the sky. */
export function spawnLoot(world: World): void {
  const { city } = world
  for (const { at, spot } of city.lootSpots) {
    const rarity = pickRarity(world, spot)
    if (rarity === 'nothing') continue
    dropLoot(world, rarity, at)
  }

  for (const position of city.wreckageSpots) {
    const wreck = pick(world, keysOf(WRECKAGE), (w) => WRECKAGE[w].chance)
    addWreckage(world, wreck, WRECKAGE[wreck].holds, position)
  }

  // One of each Rocket Part, always, at different points.
  const spots = [...city.rocketPartSpots]
  for (const part of keysOf(ROCKET_PARTS)) {
    const [at] = spots.splice(Math.floor(roll(world) * spots.length), 1)
    if (at) dropOnGround(world, [{ item: part, count: 1 }], at)
  }
}

export function addWreckage(world: World, wreck: WreckageKind, holds: readonly Stack[], position: Vec3): void {
  const id = newId<EntityId>(world)
  world.entities.set(id, { kind: 'wreckage', id, position, wreck, contents: holds.map((h) => ({ ...h })) })
}

const pickRarity = (world: World, spot: LootSpot) => pick(world, keysOf(LOOT_SPOTS[spot]), (r) => LOOT_SPOTS[spot][r])

export function pick<T>(world: World, options: T[], chance: (option: T) => number): T {
  let left = roll(world) * options.reduce((sum, o) => sum + chance(o), 0)
  return options.find((o) => (left -= chance(o)) < 0) ?? options.at(-1)!
}

export function tickItems(world: World): void {
  for (const e of world.entities.values()) {
    if (e.kind !== 'corpse' || world.tick < e.despawnsAt) continue
    dropRocketParts(world, e.contents, e.position)
    world.entities.delete(e.id)
  }
}

// ---------- Moving items by hand ----------

type Open = { items: Item[]; capacity: number }

/** The items in a container, or why this player can't get at it. */
function open(world: World, player: Player, c: Container): Open | string {
  if (c.in === 'backpack') return { items: player.inventory, capacity: backpackSize(player) }
  if (c.in === 'truckHold' || c.in === 'cargoHold') {
    if (!isOperator(world, player) && !isNearTruck(world, player)) return 'Too far from the Truck'
    if (c.in === 'truckHold') return { items: world.truck.hold, capacity: BUILT_IN_HOLD.capacity }
    const module = findModule(world, c.module)
    if (!module || MODULES[module.kind].capacity === 0 || module.state !== 'working') return "That isn't a working Cargo Hold"
    return { items: module.contents, capacity: MODULES[module.kind].capacity }
  }
  if (player.place.at !== 'foot') return 'You have to be on foot'
  const feet = player.place.body.position
  if (c.in === 'ground') return { items: [], capacity: Infinity }
  const entity = world.entities.get(c.id)
  if (entity?.kind !== 'corpse' && entity?.kind !== 'item') return "It's gone"
  const raised = (p: Vec3) => vec(p.x, p.y + 1, p.z)
  if (isUnderTruck(world, entity.position) && isNearTruck(world, player)) return { items: entity.contents, capacity: 0 }
  if (distance(feet, entity.position) > BALANCE.reach || !hasLineOfSight(world.city, raised(feet), raised(entity.position))) return 'Too far away'
  return { items: entity.contents, capacity: 0 } // take only
}

function move(world: World, player: Player, from: Container, to: Container, kind: ItemKind, count: number, transfer: (a: Item[], b: Item[]) => Rejection): Rejection {
  const source = open(world, player, from)
  if (typeof source === 'string') return source
  const target = open(world, player, to)
  if (typeof target === 'string') return target
  if (source.items === target.items) return null
  if (roomFor(target.items, target.capacity, kind) < count) return "There isn't room"
  const problem = transfer(source.items, target.items)
  if (problem !== null) return problem
  if (to.in === 'ground' && player.place.at === 'foot') dropOnGround(world, target.items, onTheGround(world, player.place.body.position))
  if (from.in === 'entity' && source.items.length === 0 && world.entities.get(from.id)?.kind === 'item') world.entities.delete(from.id)
  return null
}

export const itemCommands: HandlersFor<'moveStack' | 'moveGear'> = {
  moveStack: (world, player, { item, count, from, to }) =>
    move(world, player, from, to, item, count, (a, b) => {
      if (countIn(a, item) < count) return "There aren't that many"
      putStack(b, item, takeStack(a, item, count))
      return null
    }),
  moveGear(world, player, { gear: id, from, to }) {
    const source = open(world, player, from)
    if (typeof source === 'string') return source
    const gear = findGear(source.items, id)
    if (!gear) return "It isn't there"
    return move(world, player, from, to, gear.item, 1, (a, b) => {
      a.splice(a.indexOf(gear), 1)
      b.push(gear)
      if (from.in === 'backpack' && player.held === id) player.held = null
      return null
    })
  },
}

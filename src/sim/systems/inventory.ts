// Inventories, and what lies on the ground. Factorio's rules, with one of James's:
//
//   a removed building's items go to whoever removed it, and if they don't fit it can't be removed
//   a destroyed building's land on the ground
//   what can stand on the map is made from goods and set down from here (building.ts)
//   there's no dropping anything else, and dying keeps everything, or removal would farm XP without end

import { distance } from '../basics.ts'
import { countOf, isGood, ITEMS, ITEM_NAMES, type Counts, type Item } from '../content/items.ts'
import { buildingOf, takesItem, type BuildingKind } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import { tileCentre } from '../map/terrain.ts'
import { indexOf, onGrid, tilesOf } from '../shared/tiles.ts'
import { onlyByBelt } from '../shared/roles.ts'
import { priceOf } from '../shared/prices.ts'
import { itemsHeld } from '../shared/removal.ts'
import { championOf, footprint, type Body, type Building, type Move, type Player, type World } from '../world.ts'
import { tryPay } from './economy.ts'
import { gapTo, SAME, wins } from './geometry.ts'
import { tellPlayer } from './notices.ts'
import { isBuilt, roomFor } from './stats.ts'

export const spaceIn = (player: Player): number => TUNING.inventory.holds - countOf(player.inventory)

/** Everything in a building, what's being worked on included. */
export const itemsIn = ({ kind, stock, ready, work, carried, lanes }: Building): Counts =>
  itemsHeld({ kind, stock, ready, working: work !== null, carried: [carried, ...lanes].flatMap((it) => (it ? [it.item] : [])) })

export function stow(player: Player, items: Counts): void {
  for (const item of ITEMS) {
    const count = items[item]
    if (count) player.inventory[item] = (player.inventory[item] ?? 0) + count
  }
}

export function useUp(player: Player, item: Item, count: number): void {
  const left = (player.inventory[item] ?? 0) - count
  if (left > 0) player.inventory[item] = left
  else delete player.inventory[item]
}

/** Makes what's carried, out of the Team's goods, straight into the inventory. Nothing's earned by it: no building made it. */
export function make(world: World, player: Player, kind: BuildingKind, count: number): string | null {
  const { item, name } = buildingOf(kind)
  if (!item) return "That can't be made by hand"
  const champion = championOf(world, player.id)
  if (!champion) return 'Your Champion is down'
  const near = [...world.entities.values()].some((it) =>
    it.shape === 'building' && it.team === player.team && (it.kind === 'core' || it.kind === 'storage') && isBuilt(it) && gapTo(world.map, champion, it) < TUNING.inventory.make)
  if (!near) return `${name}s are made beside your Core or a Storage`
  const price = priceOf(player.picks, kind)
  for (let made = 0; made < count; made++) {
    if (spaceIn(player) < 1) return made ? null : 'Your Backpack is full'
    const short = tryPay(world, player, price)
    if (short) return made ? null : short
    player.inventory[item] = (player.inventory[item] ?? 0) + 1
  }
  return null
}

/** What a destroyed building held, spread over where it stood. */
export function spill(world: World, building: Building): void {
  const items = itemsIn(building)
  if (countOf(items) === 0) return
  const tiles = tilesOf(footprint(world.map, building)).filter((tile) => onGrid(world.map, tile))
  let next = 0
  for (const item of ITEMS) {
    for (let i = 0; i < (items[item] ?? 0); i++) {
      const index = indexOf(world.map, tiles[next++ % tiles.length]!)
      const pile = world.lying.get(index)
      if (pile) pile.push(item)
      else world.lying.set(index, [item])
    }
  }
}

/** Takes the first thing lying on a tile. */
export function takeLying(world: World, tile: number): Item | null {
  const pile = world.lying.get(tile)
  const item = pile?.shift() ?? null
  if (pile?.length === 0) world.lying.delete(tile)
  return item
}

/** A Champion picks up what's in reach, nearest first, until full. */
export function pickUp(world: World, player: Player, champion: Body): void {
  const { forward } = world.teams[player.team]
  const near: { tile: number; x: number; y: number; away: number }[] = []
  for (const tile of world.lying.keys()) {
    const at = tileCentre(world.map, tile)
    const away = distance(champion, at)
    if (away <= TUNING.inventory.reach) near.push({ tile, ...at, away })
  }
  near.sort((a, b) => (Math.abs(a.away - b.away) > SAME ? a.away - b.away : wins(a, b, forward) ? -1 : 1))
  let space = spaceIn(player)
  if (space === 0) {
    tellPlayer(world, player.id, 'Your Backpack is full')
    return
  }
  for (const { tile } of near) {
    while (space > 0) {
      const item = takeLying(world, tile)
      if (!item) break
      player.inventory[item] = (player.inventory[item] ?? 0) + 1
      space--
    }
  }
}

const BY_BELT = 'Only a Belt can bring a Tower its arrows or shells'
const isStore = (building: Building): boolean => building.kind === 'core' || building.kind === 'storage'

/** How many more of something a building would take. */
function spaceFor(world: World, player: Player, building: Building, item: Item): number {
  if (onlyByBelt(player.role, building.kind, item)) return 0
  if (isStore(building)) return isGood(item) ? Math.floor(roomFor(world, world.teams[building.team]) - world.teams[building.team].goods[item]) : 0
  const { takes } = buildingOf(building.kind)
  return takes && takesItem(building.kind, item) ? takes.each - (building.stock[item] ?? 0) : 0
}

function putIn(world: World, player: Player, building: Building, item: Item, most: number): number {
  const count = Math.min(player.inventory[item] ?? 0, most, spaceFor(world, player, building, item))
  if (count <= 0) return 0
  if (isStore(building) && isGood(item)) world.teams[building.team].goods[item] += count
  else building.stock[item] = (building.stock[item] ?? 0) + count
  useUp(player, item, count)
  return count
}

/** What waits to be used first, then what has been made. It can't farm XP: it all has to fit in an inventory, and leaves that only by being used. */
function takeOut(world: World, player: Player, building: Building, item: Item, most: number): number {
  const { goods } = world.teams[building.team]
  const made = buildingOf(building.kind).makes?.item === item
  const there = isStore(building) ? (isGood(item) ? Math.floor(goods[item]) : 0) : (building.stock[item] ?? 0) + (made ? building.ready : 0)
  const count = Math.min(there, most, spaceIn(player))
  if (count <= 0) return 0
  if (isStore(building) && isGood(item)) goods[item] -= count
  else {
    const waiting = Math.min(count, building.stock[item] ?? 0)
    if (waiting) building.stock[item] = building.stock[item]! - waiting
    building.ready -= count - waiting
  }
  player.inventory[item] = (player.inventory[item] ?? 0) + count
  return count
}

/** Near enough to reach into. */
export const reachesInto = (world: World, champion: Body, building: Building): boolean => gapTo(world.map, champion, building) <= TUNING.inventory.reach

/** Anyone on the Team may, whoever owns the building: as in Factorio, James says. */
export function trade(world: World, player: Player, building: Building, { item, count, into }: Move): void {
  if (building.team !== player.team || !isBuilt(building)) return
  const { name } = buildingOf(building.kind)
  if (into) {
    if (putIn(world, player, building, item, count) || !player.inventory[item]) return
    if (onlyByBelt(player.role, building.kind, item)) {
      tellPlayer(world, player.id, BY_BELT)
      return
    }
    const uses = isStore(building) ? isGood(item) : takesItem(building.kind, item)
    tellPlayer(world, player.id, uses ? `The ${name} has no room for more ${ITEM_NAMES[item]}` : `The ${name} has no use for ${ITEM_NAMES[item]}`)
  } else if (!takeOut(world, player, building, item, count) && spaceIn(player) === 0) {
    tellPlayer(world, player.id, 'Your Backpack is full')
  }
}

/** A Champion empties what it can into a building: goods into Core and Storage, the rest where it's used. */
export function handIn(world: World, player: Player, building: Building): void {
  if (building.team !== player.team || !isBuilt(building)) return
  let moved = 0
  for (const item of ITEMS) moved += putIn(world, player, building, item, Infinity)
  if (moved) return
  const { shoots } = buildingOf(building.kind)
  const byBelt = shoots !== undefined && onlyByBelt(player.role, building.kind, shoots) && player.inventory[shoots]
  tellPlayer(world, player.id, byBelt ? BY_BELT : `The ${buildingOf(building.kind).name} has no use or room for anything in your Backpack`)
}

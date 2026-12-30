// Whether a building can be removed, and why not. The server refuses with these words, and the browser says them before anyone asks.

import { countOf, ITEMS, ITEM_NAMES, type Counts, type Item } from '../content/items.ts'
import { buildingOf, type BuildingKind } from '../content/kinds.ts'

type Holding = { kind: BuildingKind; stock: Counts; ready: number; working: boolean; carried: readonly Item[] }

/** Everything in a building, what's being worked on included. */
export function itemsHeld({ kind, stock, ready, working, carried }: Holding): Counts {
  const found: Counts = { ...stock }
  const add = (item: Item, count: number): void => {
    if (count) found[item] = (found[item] ?? 0) + count
  }
  const { makes } = buildingOf(kind)
  if (makes) {
    add(makes.item, ready)
    if (working) for (const item of ITEMS) add(item, makes.from[item] ?? 0)
  }
  for (const item of carried) add(item, 1)
  return found
}

/** `space` is what's left in the Backpack, `locked` the seconds since a hit still keep it, and `whole` that what's carried would come back. */
export type Removing = { kind: BuildingKind; items: Counts; space: number; locked: number; whole: boolean }

export function whyNotRemove({ kind, items, space, locked, whole }: Removing): string | null {
  const { name, item: carriedAs } = buildingOf(kind)
  if (locked) return `Under attack: the ${name} can't be removed for ${locked}s`
  const count = countOf(items)
  // empty ones can always go
  if (count > space) {
    const kinds = ITEMS.filter((item) => items[item])
    return `Its ${count} ${kinds.length === 1 ? ITEM_NAMES[kinds[0]!] : 'items'} won't fit in your Backpack`
  }
  return carriedAs && whole && space < 1 ? `Your Backpack has no room for the ${name}` : null
}

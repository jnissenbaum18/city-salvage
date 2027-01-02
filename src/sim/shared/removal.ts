// Whether a building can be removed, and why not. The server refuses with these words, and the browser says them before anyone asks.

import { countOf, ITEMS, ITEM_NAMES, type Counts, type Item } from '../content/items.ts'
import { buildingOf, inputsOf, recipeOf, takesItem, type BuildingKind, type Product, type Setup } from '../content/kinds.ts'

type Holding = { kind: BuildingKind; set: Product | null; stock: Counts; ready: number; working: boolean; carried: readonly Item[] }

/** Everything in a building, what's being worked on included. */
export function itemsHeld({ kind, set, stock, ready, working, carried }: Holding): Counts {
  const found: Counts = { ...stock }
  const add = (item: Item, count: number): void => {
    if (count) found[item] = (found[item] ?? 0) + count
  }
  const makes = recipeOf({ kind, set })
  if (makes) {
    add(makes.item, ready)
    if (working) for (const item of ITEMS) add(item, makes.from[item] ?? 0)
  }
  for (const item of carried) add(item, 1)
  return found
}

/** `space` is what's left in the Backpack, `locked` the seconds since a hit still keep it, and `whole` that what's carried would come back. */
export type Removing = { kind: BuildingKind; items: Counts; space: number; locked: number; whole: boolean }

/** What has to leave a building before it's `next`: all but what that uses too, up to what it holds of it. */
export function toLeave(items: Counts, next: Setup): Counts {
  const each = inputsOf(next)?.each ?? 0
  const left: Counts = {}
  for (const item of ITEMS) {
    const over = (items[item] ?? 0) - (takesItem(next, item) ? each : 0)
    if (over > 0) left[item] = over
  }
  return left
}

const notFitting = (items: Counts): string => {
  const kinds = ITEMS.filter((item) => items[item])
  return `${countOf(items)} ${kinds.length === 1 ? ITEM_NAMES[kinds[0]!] : 'items'} won't fit in your Backpack`
}

/** Why it can't be set to something else now, or null. `items` are those that have to leave it. */
export const whyNotSwitch = (items: Counts, space: number): string | null => (countOf(items) > space ? `It can't switch: its ${notFitting(items)}` : null)

export function whyNotRemove({ kind, items, space, locked, whole }: Removing): string | null {
  const { name, item: carriedAs } = buildingOf(kind)
  if (locked) return `Under attack: the ${name} can't be removed for ${locked}s`
  // empty ones can always go
  if (countOf(items) > space) return `Its ${notFitting(items)}`
  return carriedAs && whole && space < 1 ? `Your Backpack has no room for the ${name}` : null
}

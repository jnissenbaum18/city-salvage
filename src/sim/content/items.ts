// What belts carry. An item is only a type and a place: never add who made it.

export const ITEMS = ['rock', 'wood', 'stone', 'planks', 'arrow', 'steel'] as const
export type Item = (typeof ITEMS)[number]

/** The items a Team keeps in its Core and Storage. The rest can't be stored. */
export const GOODS = ['stone', 'planks', 'steel'] as const
export type Good = (typeof GOODS)[number]

export const isGood = (item: Item): item is Good => (GOODS as readonly Item[]).includes(item)

export const ITEM_NAMES: Readonly<Record<Item, string>> = {
  rock: 'rock', wood: 'wood', stone: 'stone', planks: 'planks', arrow: 'arrows', steel: 'steel',
}

/** How many of each, for when only some are there. */
export type Counts = Partial<Record<Item, number>>

export const countOf = (counts: Counts): number => ITEMS.reduce((sum, item) => sum + (counts[item] ?? 0), 0)

// What belts carry. An item is only a type and a place: never add who made it.

export const ITEMS = [
  'rock', 'wood', 'ore', 'coal',
  'stone', 'planks', 'iron', 'steel', 'gears', 'weapons', 'plates', 'parts',
  'arrow', 'shell',
] as const
export type Item = (typeof ITEMS)[number]

/** The items a Team keeps in its Core and Storage. The rest can't be stored. */
export const GOODS = ['stone', 'planks', 'iron', 'steel', 'weapons', 'plates', 'parts'] as const
export type Good = (typeof GOODS)[number]

export const isGood = (item: Item): item is Good => (GOODS as readonly Item[]).includes(item)

export const ITEM_NAMES: Readonly<Record<Item, string>> = {
  rock: 'rock', wood: 'wood', ore: 'iron ore', coal: 'coal',
  stone: 'stone', planks: 'planks', iron: 'iron', steel: 'steel', gears: 'gears', weapons: 'weapons', plates: 'armor plates', parts: 'siege parts',
  arrow: 'arrows', shell: 'shells',
}

/** How many of each good, whatever they are. */
export const eachGood = (count: (good: Good) => number): Record<Good, number> =>
  Object.fromEntries(GOODS.map((good) => [good, count(good)])) as Record<Good, number>

/** How many of each, for when only some are there. */
export type Counts = Partial<Record<Item, number>>

export const countOf = (counts: Counts): number => ITEMS.reduce((sum, item) => sum + (counts[item] ?? 0), 0)

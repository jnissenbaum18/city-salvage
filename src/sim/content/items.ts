// What belts carry. An item is only a type and a place: never add who made it.

export const ITEMS = [
  'rock', 'wood', 'ore', 'coal',
  'stone', 'planks', 'iron', 'steel', 'gears', 'weapons', 'plates', 'parts',
  'arrow', 'shell',
  'wall',
] as const
export type Item = (typeof ITEMS)[number]

/** The items a Team keeps in its Core and Mini-Cores. The rest can't be stored. */
export const GOODS = ['stone', 'planks', 'iron', 'steel', 'weapons', 'plates', 'parts'] as const
export type Good = (typeof GOODS)[number]

export const isGood = (item: Item): item is Good => (GOODS as readonly Item[]).includes(item)

export const ITEM_NAMES: Readonly<Record<Item, string>> = {
  rock: 'rock', wood: 'wood', ore: 'iron ore', coal: 'coal',
  stone: 'stone', planks: 'planks', iron: 'iron', steel: 'steel', gears: 'gears', weapons: 'weapons', plates: 'armor plates', parts: 'siege parts',
  arrow: 'arrows', shell: 'shells', wall: 'Walls',
}

/** What burns, and how much of a coal it is. The weaker goes first, so that a log is never wasted on what needs coal. */
export const FUELS = [{ item: 'wood', worth: 0.5 }, { item: 'coal', worth: 1 }] as const satisfies readonly { item: Item; worth: number }[]
export const isFuel = (item: Item): boolean => FUELS.some((fuel) => fuel.item === item)

/** How many of each good, whatever they are. */
export const eachGood = (count: (good: Good) => number): Record<Good, number> =>
  Object.fromEntries(GOODS.map((good) => [good, count(good)])) as Record<Good, number>

/** How many of each, for when only some are there. */
export type Counts = Partial<Record<Item, number>>

export const countOf = (counts: Counts): number => ITEMS.reduce((sum, item) => sum + (counts[item] ?? 0), 0)

// What turns up in the city. All numbers are placeholders.
//   Loot and Wreckage at fixed points (see map.ts): rolled once, at the start of a match, and never again.
//   Falling Wreckage: pieces of spaceships that come down at random times and places all match long.

/** How likely each rarity is at each kind of spawn point. Each row adds up to 100. */
export const LOOT_SPOTS = {
  street:  { nothing: 45, common: 40, uncommon: 13, rare: 2 },
  indoors: { nothing: 20, common: 45, uncommon: 27, rare: 8 },
  vault:   { nothing: 0,  common: 15, uncommon: 45, rare: 40 },
} as const

/** Once the rarity is rolled, one of these is picked, all equally likely. */
export const LOOT = {
  common:   [{ item: 'bullets', count: 30 }, { item: 'metalIngots', count: 10 }, { item: 'turretAmmo', count: 100 }],
  uncommon: [{ item: 'repairKit', count: 1 }, { item: 'resupplyPack', count: 1 }, { item: 'rareMetals', count: 5 }, { item: 'assaultRifle', count: 1 }, { item: 'shotgun', count: 1 }, { item: 'shells', count: 18 }],
  rare:     [{ item: 'rocketLauncher', count: 1 }, { item: 'sniperRifle', count: 1 }, { item: 'heavyPlating', count: 1 }, { item: 'scope', count: 1 }, { item: 'rareMetals', count: 20 }],
} as const

/** Things Robots break down, with the chance of each at a Wreckage spawn point. The chances add up to 100. */
export const WRECKAGE = {
  scrapHeap:   { name: 'Scrap heap',   chance: 50, holds: [{ item: 'metalIngots', count: 100 }] },
  car:         { name: 'Wrecked car',  chance: 35, holds: [{ item: 'metalIngots', count: 180 }, { item: 'rareMetals', count: 5 }] },
  electronics: { name: 'Server racks', chance: 15, holds: [{ item: 'metalIngots', count: 40 }, { item: 'rareMetals', count: 40 }] },
} as const

/**
 * Pieces of spaceships that fall from the sky. `holds` is what Robots break them down into. `scatters` is loot thrown
 * around where they land, for anyone to pick up: one thing from LOOT for each rarity listed. The chances add up to 100.
 * Every kind holds some Rare Metals, so a team that has run out of everything can always start again.
 */
export const FALLING_WRECKAGE = {
  hullPlating:   { name: 'Hull plating',   chance: 50, holds: [{ item: 'metalIngots', count: 150 }, { item: 'rareMetals', count: 10 }], scatters: ['common'] },
  cargoPod:      { name: 'Cargo pod',      chance: 35, holds: [{ item: 'metalIngots', count: 80 }, { item: 'rareMetals', count: 10 }],  scatters: ['common', 'common', 'uncommon', 'uncommon'] },
  engineSection: { name: 'Engine section', chance: 15, holds: [{ item: 'metalIngots', count: 100 }, { item: 'rareMetals', count: 50 }], scatters: ['uncommon', 'rare'] },
} as const

/** A random wait between these two, over and over, until the match ends. */
export const FALLS = {
  shortestWait: 120, // seconds
  longestWait: 300,
  visibleFor: 12, // seconds everyone can see it coming down, and where
  clearOfTruck: 15, // metres
} as const

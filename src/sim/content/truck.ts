// The Truck's Modules, and the sizes it can grow to. All numbers are placeholders.

/** `size` is the box of Module Slots it fills: width, height, length. Any Module with `capacity` is a Cargo Hold of that size. */
export const MODULES = {
  fabricator:  { name: 'Fabricator',   size: { x: 1, y: 1, z: 1 }, hp: 500, capacity: 0,   cost: { metalIngots: 100 },                 seconds: 30, needs: null },
  cargoHold:   { name: 'Cargo Hold',   size: { x: 1, y: 1, z: 1 }, hp: 500, capacity: 500, cost: { metalIngots: 60 },                  seconds: 20, needs: null },
  largeCargoHold: { name: 'Large Cargo Hold', size: { x: 1, y: 1, z: 2 }, hp: 800, capacity: 1500, cost: { metalIngots: 150, rareMetals: 10 }, seconds: 40, needs: 'largeCargoHold' },
  turretMount: { name: 'Turret Mount', size: { x: 1, y: 1, z: 1 }, hp: 400, capacity: 0,   cost: { metalIngots: 50 },                  seconds: 20, needs: 'turretMounts' },
  launchPad:   { name: 'Launch Pad',   size: { x: 2, y: 1, z: 2 }, hp: 800, capacity: 0,   cost: { metalIngots: 200, rareMetals: 30 }, seconds: 60, needs: 'rocketEngineering' },
} as const

/** The first is the starting Truck. Each Truck Expansion moves to the next one, once `needs` is researched. */
export const TRUCK_SIZES = [
  { grid: { x: 2, y: 2, z: 3 }, cost: {},                                 seconds: 0,  needs: null },
  { grid: { x: 3, y: 2, z: 4 }, cost: { metalIngots: 150 },                 seconds: 60, needs: 'truckExpansion' },
  { grid: { x: 3, y: 3, z: 6 }, cost: { metalIngots: 300, rareMetals: 30 }, seconds: 90, needs: 'truckExpansion2' }, // big enough to walk inside
] as const

/** What sits on a Turret Mount. Both use turret ammo from the Truck Inventory. */
export const TURRETS = {
  auto:   { damage: 10, range: 45, shotsPerSecond: 5 }, // fires at the nearest enemy the team can see
  manned: { damage: 20, range: 90, shotsPerSecond: 5 }, // fires where its player aims
} as const

/** Built into the Truck itself. It takes no Module Slots and lasts as long as the Truck. */
export const BUILT_IN_HOLD = { capacity: 150 } as const

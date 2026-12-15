// Every item in the game. To add one, add a line to the right list.
// All numbers are placeholders until playtesting. `space` is how much room one takes up in a backpack or Cargo Hold.

/**
 * Guns. `slots` are the places an upgrade can go: one upgrade per slot.
 *   damage   per pellet. Only the shotgun fires more than one pellet a shot
 *   spread   how far off a shot can go, in degrees. 0 is perfectly accurate
 *   splash   explosion radius in metres. Guns with one fire a projectile you can see coming; the rest hit at once
 *   reload   seconds
 *   zoom     while aiming, how many times further you see in that direction. A Scope does the same for guns that take one
 */
export const WEAPONS = {
  pistol:         { name: 'Pistol',          space: 2, ammo: 'bullets',      damage: 15,  pellets: 1, spread: 1,   splash: 0, shotsPerSecond: 4,   range: 60,  magazine: 12, reload: 1.5, zoom: 1, slots: ['magazine', 'muzzle'] },
  assaultRifle:   { name: 'Assault Rifle',   space: 5, ammo: 'bullets',      damage: 20,  pellets: 1, spread: 1.5, splash: 0, shotsPerSecond: 10,  range: 120, magazine: 30, reload: 2,   zoom: 1, slots: ['magazine', 'sight', 'muzzle'] },
  shotgun:        { name: 'Shotgun',         space: 5, ammo: 'shells',       damage: 12,  pellets: 8, spread: 5,   splash: 0, shotsPerSecond: 1.2, range: 30,  magazine: 6,  reload: 3,   zoom: 1, slots: ['magazine'] },
  sniperRifle:    { name: 'Sniper Rifle',    space: 7, ammo: 'sniperRounds', damage: 120, pellets: 1, spread: 0,   splash: 0, shotsPerSecond: 0.7, range: 250, magazine: 5,  reload: 3,   zoom: 6, slots: ['magazine', 'muzzle'] }, // the scope is built in
  rocketLauncher: { name: 'Rocket Launcher', space: 8, ammo: 'rockets',      damage: 150, pellets: 1, spread: 0,   splash: 5, shotsPerSecond: 1,   range: 200, magazine: 1,  reload: 3,   zoom: 1, slots: ['sight'] },
} as const

/** Armor. `absorbs` is the share of damage it stops, from 0 to 1. */
export const ARMOR = {
  armorVest: { name: 'Armor Vest', space: 6, absorbs: 0.3, slots: ['plate'] },
} as const

/** Upgrade parts, printed at the Fabricator and fitted to any gun or armor with the matching slot. */
export const UPGRADES = {
  extendedMagazine: { name: 'Extended Magazine', space: 1, slot: 'magazine', effect: { magazineTimes: 1.5 } },
  scope:            { name: 'Scope',             space: 1, slot: 'sight',    effect: { zoom: 4 } },
  silencer:         { name: 'Silencer',          space: 1, slot: 'muzzle',   effect: { noiseTimes: 0.2 } },
  ceramicPlate:     { name: 'Ceramic Plate',     space: 2, slot: 'plate',    effect: { absorbsPlus: 0.15 } },
} as const

export const SUPPLIES = {
  bullets:      { name: 'Bullets',          space: 0.02 },
  shells:       { name: 'Shotgun Shells',   space: 0.1 },
  sniperRounds: { name: 'Sniper Rounds',    space: 0.1 },
  rockets:      { name: 'Rockets',          space: 1 },
  turretAmmo:   { name: 'Turret Ammo',      space: 0.02 }, // turrets feed themselves from anywhere in the Truck Inventory
  resupplyPack: { name: 'Resupply Pack',    space: 3 },
  repairKit:    { name: 'Repair Kit',       space: 3 },
} as const

export const SALVAGE = {
  metalIngots: { name: 'Metal Ingots', space: 1 },
  rareMetals:  { name: 'Rare Metals',  space: 1 },
} as const

/** The Rocket needs one of each. They can never be lost for good. OPEN 8: which, and how many. */
export const ROCKET_PARTS = {
  flightComputer: { name: 'Flight Computer', space: 15 },
  engine:         { name: 'Engine',          space: 15 },
  fuelCell:       { name: 'Fuel Cell',       space: 15 },
} as const

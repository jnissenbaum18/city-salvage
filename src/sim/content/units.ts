// The team's Units and the city's enemies. All numbers are placeholders.

/** `can` is which orders each one takes. All of them can also be told to move or stop. `carries` is in the same units as `space`. */
export const UNITS = {
  robot:       { name: 'Robot',        hp: 100, speed: 4,  visionRadius: 20, flies: false, carries: 20, can: ['gather', 'fetch', 'drop'] },
  hauler:      { name: 'Hauler',       hp: 250, speed: 3,  visionRadius: 20, flies: false, carries: 60, can: ['gather', 'fetch', 'drop'] }, // a slow, tough Robot
  scoutDrone:  { name: 'Scout Drone',  hp: 40,  speed: 10, visionRadius: 40, flies: true,  carries: 0,  can: [] },
  combatDrone: { name: 'Combat Drone', hp: 120, speed: 8,  visionRadius: 30, flies: true,  carries: 0,  can: ['attack'] },
  repairDrone: { name: 'Repair Drone', hp: 60,  speed: 6,  visionRadius: 15, flies: true,  carries: 0,  can: ['repairTruck'] },
  gunship:     { name: 'Gunship',      hp: 300, speed: 6,  visionRadius: 30, flies: true,  carries: 0,  can: ['attack'] },  // a heavy Combat Drone
} as const

export const UNIT_WORK = {
  breaksDown: 2, // Salvage a Robot gets out of Wreckage each second
  /** The guns on Drones that fight. */
  guns: {
    combatDrone: { damage: 10, range: 25, shotsPerSecond: 3 },
    gunship:     { damage: 25, range: 35, shotsPerSecond: 3 },
  },
  repairDrone: { heals: 20, cost: { metalIngots: 1 }, unitsWithin: 10 }, // each second. With Field Repair, also fixes Units this close to the Truck
  hoverHeight: 2.5, // where Drones stop, and how high they fly indoors: low enough for doorways
} as const

/** PASS 5: enemies get their own design round. */
export const ENEMIES = {
  placeholder: { name: 'Placeholder', hp: 60, speed: 4, damage: 10 },
} as const

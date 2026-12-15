// The team's Units and the city's enemies. All numbers are placeholders.

/** `can` is which orders each one takes. All of them can also be told to move or stop. `carries` is in the same units as `space`. */
export const UNITS = {
  robot:       { name: 'Robot',        hp: 100, speed: 4,  visionRadius: 20, flies: false, carries: 20, can: ['gather', 'fetch', 'drop'] },
  scoutDrone:  { name: 'Scout Drone',  hp: 40,  speed: 10, visionRadius: 40, flies: true,  carries: 0,  can: [] },
  combatDrone: { name: 'Combat Drone', hp: 120, speed: 8,  visionRadius: 30, flies: true,  carries: 0,  can: ['attack'] },
  repairDrone: { name: 'Repair Drone', hp: 60,  speed: 6,  visionRadius: 15, flies: true,  carries: 0,  can: ['repairTruck'] },
} as const

export const UNIT_WORK = {
  breaksDown: 2, // Salvage a Robot gets out of Wreckage each second
  combatDrone: { damage: 10, range: 25, shotsPerSecond: 3 },
  repairDrone: { heals: 20, cost: { metalIngots: 1 } }, // each second
  hoverHeight: 2.5, // low enough for doorways
} as const

/** PASS 5: enemies get their own design round. */
export const ENEMIES = {
  placeholder: { name: 'Placeholder', hp: 60, speed: 4, damage: 10 },
} as const

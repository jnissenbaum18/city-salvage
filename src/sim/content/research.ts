// The tech tree: three branches, from docs/game/tech-tree.md. All costs and numbers are placeholders.
//
//   needs   Research that must be done first (or be earlier in the queue)
//   boost   what it improves for the whole team, as "times": 1.25 is 25% more. Leave it out if it only unlocks things
//
// What a step unlocks is written on the thing it unlocks, as `needs` in fabrication.ts and truck.ts,
// so each list stays the one place to look. The comments here say what that is.

const T1 = { cost: { metalIngots: 50 }, seconds: 25 }
const T2 = { cost: { metalIngots: 100, rareMetals: 15 }, seconds: 45 }
const T3 = { cost: { metalIngots: 180, rareMetals: 35 }, seconds: 75 }

export const RESEARCH = {
  // ---------- Armory: Ground Players' guns and Suits ----------
  fieldRifles:    { name: 'Field Rifles',    branch: 'armory', ...T1, needs: [] },                // Assault Rifle, Shotgun
  gunUpgrades:    { name: 'Gun Upgrades',    branch: 'armory', ...T1, needs: [] },                // Extended Magazine, Scope, Silencer
  suitPlating:    { name: 'Suit Plating I',  branch: 'armory', ...T1, needs: [] },                // Light Plating
  marksman:       { name: 'Marksman',        branch: 'armory', ...T2, needs: ['fieldRifles'] },   // Sniper Rifle
  suitServos:     { name: 'Suit Servos',     branch: 'armory', ...T2, needs: ['suitPlating'] },   // Servos
  suitSensors:    { name: 'Suit Sensors',    branch: 'armory', ...T2, needs: ['gunUpgrades'] },   // Sensors
  fieldMedicine:  { name: 'Field Medicine',  branch: 'armory', ...T2, needs: ['suitPlating'] },   // Life Support
  heavyWeapons:   { name: 'Heavy Weapons',   branch: 'armory', ...T3, needs: ['marksman'] },      // Rocket Launcher, Rockets
  suitPlating2:   { name: 'Suit Plating II', branch: 'armory', ...T2, needs: ['suitPlating'] },   // Heavy Plating
  gunUpgrades2:   { name: 'Gun Upgrades II', branch: 'armory', ...T2, needs: ['gunUpgrades'] },   // Drum Magazine, Long Scope
  quickHands:     { name: 'Quick Hands',     branch: 'armory', ...T2, needs: ['fieldRifles'], boost: { reloadSpeed: 1.25 } },
  chaingun:       { name: 'Chaingun',        branch: 'armory', ...T3, needs: ['suitPlating2'] },  // Chaingun
  exosuit:        { name: 'Exosuit',         branch: 'armory', ...T3, needs: ['suitServos', 'suitPlating2'], boost: { playerHealth: 1.5 } },

  // ---------- Engineering: the Truck and the Operator ----------
  efficientFabrication: { name: 'Efficient Fabrication', branch: 'engineering', ...T1, needs: [], boost: { fabricationSpeed: 1.25 } },
  efficientResearch:    { name: 'Efficient Research',    branch: 'engineering', ...T1, needs: [], boost: { researchSpeed: 1.25 } },
  turretMounts:         { name: 'Turret Mounts',         branch: 'engineering', ...T1, needs: [] },               // Turret Mount, Manned Turret
  autoTurrets:          { name: 'Auto Turrets',          branch: 'engineering', ...T2, needs: ['turretMounts'] }, // Auto Turret
  truckExpansion:       { name: 'Truck Expansion I',     branch: 'engineering', ...T2, needs: [] },               // the first Truck Expansion
  rapidConstruction:    { name: 'Rapid Construction',    branch: 'engineering', ...T2, needs: ['truckExpansion'], boost: { constructionSpeed: 1.3 } },
  reinforcedHull:       { name: 'Reinforced Hull',       branch: 'engineering', ...T2, needs: ['truckExpansion'], boost: { truckHealth: 1.5 } },
  largeCargoHold:       { name: 'Large Cargo Hold',      branch: 'engineering', ...T2, needs: ['truckExpansion'] }, // Large Cargo Hold
  turretCalibration:    { name: 'Turret Calibration',    branch: 'engineering', ...T2, needs: ['autoTurrets'], boost: { turretDamage: 1.25, turretRange: 1.25 } },
  truckExpansion2:      { name: 'Truck Expansion II',    branch: 'engineering', ...T3, needs: ['truckExpansion'] }, // the second, walk-in Truck Expansion
  massFabrication:      { name: 'Mass Fabrication',      branch: 'engineering', ...T3, needs: ['efficientFabrication', 'rapidConstruction'], boost: { buildCost: 0.8 } },
  rocketEngineering:    { name: 'Rocket Engineering',    branch: 'engineering', ...T3, needs: ['truckExpansion'] }, // Launch Pad

  // ---------- Robotics: Units ----------
  cargoRacks:         { name: 'Cargo Racks',        branch: 'robotics', ...T1, needs: [], boost: { robotCarrying: 1.5 } },
  cuttingTools:       { name: 'Cutting Tools',      branch: 'robotics', ...T1, needs: [], boost: { robotStripping: 1.5 } },
  drones:             { name: 'Drones',             branch: 'robotics', ...T2, needs: [] },              // Scout Drone
  repairDrones:       { name: 'Repair Drones',      branch: 'robotics', ...T2, needs: ['drones'] },      // Repair Drone
  combatDrones:       { name: 'Combat Drones',      branch: 'robotics', ...T2, needs: ['drones'] },      // Combat Drone
  reinforcedChassis:  { name: 'Reinforced Chassis', branch: 'robotics', ...T2, needs: ['cargoRacks'], boost: { unitHealth: 1.5 } },
  hauler:             { name: 'Hauler',             branch: 'robotics', ...T2, needs: ['cargoRacks'] },  // Hauler
  droneOptics:        { name: 'Drone Optics',       branch: 'robotics', ...T2, needs: ['drones'], boost: { droneVision: 1.3 } },
  overclockedMotors:  { name: 'Overclocked Motors', branch: 'robotics', ...T2, needs: ['cuttingTools'], boost: { unitSpeed: 1.25 } },
  droneWeapons:       { name: 'Drone Weapons',      branch: 'robotics', ...T3, needs: ['combatDrones'], boost: { droneDamage: 1.5 } },
  gunship:            { name: 'Gunship',            branch: 'robotics', ...T3, needs: ['droneWeapons'] }, // Gunship
  fieldRepair:        { name: 'Field Repair',       branch: 'robotics', ...T3, needs: ['repairDrones', 'reinforcedChassis'] }, // Repair Drones also fix Units
} as const

/** Everything a `boost` can improve. Each is "times", so several multiply together. */
export type BoostKind =
  | 'reloadSpeed' | 'playerHealth'
  | 'fabricationSpeed' | 'researchSpeed' | 'constructionSpeed' | 'truckHealth' | 'turretDamage' | 'turretRange' | 'buildCost'
  | 'robotCarrying' | 'robotStripping' | 'unitHealth' | 'droneVision' | 'unitSpeed' | 'droneDamage'

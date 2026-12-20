// Everything the Fabricator can make. `needs` is the Research that unlocks it, or null.
// All numbers are placeholders.

export const RECIPES = {
  // Guns
  pistol:           { makes: { item: 'pistol', count: 1 },           cost: { metalIngots: 10 },                 seconds: 5,  needs: null },
  assaultRifle:     { makes: { item: 'assaultRifle', count: 1 },     cost: { metalIngots: 40 },                 seconds: 15, needs: 'fieldRifles' },
  shotgun:          { makes: { item: 'shotgun', count: 1 },          cost: { metalIngots: 40 },                 seconds: 15, needs: 'fieldRifles' },
  sniperRifle:      { makes: { item: 'sniperRifle', count: 1 },      cost: { metalIngots: 60, rareMetals: 5 },  seconds: 25, needs: 'marksman' },
  chaingun:         { makes: { item: 'chaingun', count: 1 },         cost: { metalIngots: 80, rareMetals: 10 }, seconds: 30, needs: 'chaingun' },
  rocketLauncher:   { makes: { item: 'rocketLauncher', count: 1 },   cost: { metalIngots: 60, rareMetals: 10 }, seconds: 30, needs: 'heavyWeapons' },
  // Gun Upgrades
  extendedMagazine: { makes: { item: 'extendedMagazine', count: 1 }, cost: { metalIngots: 15 },                 seconds: 10, needs: 'gunUpgrades' },
  scope:            { makes: { item: 'scope', count: 1 },            cost: { metalIngots: 10, rareMetals: 2 },  seconds: 10, needs: 'gunUpgrades' },
  silencer:         { makes: { item: 'silencer', count: 1 },         cost: { metalIngots: 15, rareMetals: 2 },  seconds: 10, needs: 'gunUpgrades' },
  drumMagazine:     { makes: { item: 'drumMagazine', count: 1 },     cost: { metalIngots: 25, rareMetals: 3 },  seconds: 15, needs: 'gunUpgrades2' },
  longScope:        { makes: { item: 'longScope', count: 1 },        cost: { metalIngots: 20, rareMetals: 5 },  seconds: 15, needs: 'gunUpgrades2' },
  // Suit Upgrades
  lightPlating:     { makes: { item: 'lightPlating', count: 1 },     cost: { metalIngots: 20 },                 seconds: 10, needs: 'suitPlating' },
  heavyPlating:     { makes: { item: 'heavyPlating', count: 1 },     cost: { metalIngots: 40, rareMetals: 8 },  seconds: 20, needs: 'suitPlating2' },
  servos:           { makes: { item: 'servos', count: 1 },           cost: { metalIngots: 30, rareMetals: 5 },  seconds: 15, needs: 'suitServos' },
  sensors:          { makes: { item: 'sensors', count: 1 },          cost: { metalIngots: 25, rareMetals: 5 },  seconds: 15, needs: 'suitSensors' },
  lifeSupport:      { makes: { item: 'lifeSupport', count: 1 },      cost: { metalIngots: 30, rareMetals: 5 },  seconds: 15, needs: 'fieldMedicine' },
  // Supplies
  bullets:          { makes: { item: 'bullets', count: 60 },         cost: { metalIngots: 5 },                  seconds: 5,  needs: null },
  shells:           { makes: { item: 'shells', count: 24 },          cost: { metalIngots: 8 },                  seconds: 5,  needs: null },
  sniperRounds:     { makes: { item: 'sniperRounds', count: 15 },    cost: { metalIngots: 10 },                 seconds: 5,  needs: null },
  rockets:          { makes: { item: 'rockets', count: 3 },          cost: { metalIngots: 15 },                 seconds: 10, needs: 'heavyWeapons' },
  turretAmmo:       { makes: { item: 'turretAmmo', count: 200 },     cost: { metalIngots: 10 },                 seconds: 5,  needs: null },
  resupplyPack:     { makes: { item: 'resupplyPack', count: 1 },     cost: { metalIngots: 15 },                 seconds: 10, needs: null },
  repairKit:        { makes: { item: 'repairKit', count: 1 },        cost: { metalIngots: 20 },                 seconds: 10, needs: null },
  // Turrets go straight onto an empty Turret Mount
  autoTurret:       { makes: { turret: 'auto' },                     cost: { metalIngots: 80, rareMetals: 5 },  seconds: 30, needs: 'autoTurrets' },
  mannedTurret:     { makes: { turret: 'manned' },                   cost: { metalIngots: 60 },                 seconds: 20, needs: 'turretMounts' },
  // Units
  robot:            { makes: { unit: 'robot' },                      cost: { metalIngots: 50 },                 seconds: 20, needs: null },
  hauler:           { makes: { unit: 'hauler' },                     cost: { metalIngots: 120, rareMetals: 10 }, seconds: 35, needs: 'hauler' },
  scoutDrone:       { makes: { unit: 'scoutDrone' },                 cost: { metalIngots: 40, rareMetals: 5 },  seconds: 20, needs: 'drones' },
  combatDrone:      { makes: { unit: 'combatDrone' },                cost: { metalIngots: 80, rareMetals: 15 }, seconds: 40, needs: 'combatDrones' },
  repairDrone:      { makes: { unit: 'repairDrone' },                cost: { metalIngots: 60, rareMetals: 10 }, seconds: 30, needs: 'repairDrones' },
  gunship:          { makes: { unit: 'gunship' },                    cost: { metalIngots: 200, rareMetals: 40 }, seconds: 60, needs: 'gunship' },
} as const

// Everything the Fabricator can make. `needs` is the Research that unlocks it, or null.
// All numbers are placeholders.

export const RECIPES = {
  // Guns and armor
  pistol:           { makes: { item: 'pistol', count: 1 },           cost: { metalIngots: 10 },                 seconds: 5,  needs: null },
  assaultRifle:     { makes: { item: 'assaultRifle', count: 1 },     cost: { metalIngots: 40 },                 seconds: 15, needs: null },
  shotgun:          { makes: { item: 'shotgun', count: 1 },          cost: { metalIngots: 40 },                 seconds: 15, needs: null },
  sniperRifle:      { makes: { item: 'sniperRifle', count: 1 },      cost: { metalIngots: 60, rareMetals: 5 },  seconds: 25, needs: null },
  rocketLauncher:   { makes: { item: 'rocketLauncher', count: 1 },   cost: { metalIngots: 60, rareMetals: 10 }, seconds: 30, needs: 'heavyWeapons' },
  armorVest:        { makes: { item: 'armorVest', count: 1 },        cost: { metalIngots: 40 },                 seconds: 15, needs: null },
  // Upgrade parts
  extendedMagazine: { makes: { item: 'extendedMagazine', count: 1 }, cost: { metalIngots: 15 },                 seconds: 10, needs: 'gearUpgrades' },
  scope:            { makes: { item: 'scope', count: 1 },            cost: { metalIngots: 10, rareMetals: 2 },  seconds: 10, needs: 'gearUpgrades' },
  silencer:         { makes: { item: 'silencer', count: 1 },         cost: { metalIngots: 15, rareMetals: 2 },  seconds: 10, needs: 'gearUpgrades' },
  ceramicPlate:     { makes: { item: 'ceramicPlate', count: 1 },     cost: { metalIngots: 20, rareMetals: 5 },  seconds: 15, needs: 'gearUpgrades' },
  // Supplies
  bullets:          { makes: { item: 'bullets', count: 60 },         cost: { metalIngots: 5 },                  seconds: 5,  needs: null },
  shells:           { makes: { item: 'shells', count: 24 },          cost: { metalIngots: 8 },                  seconds: 5,  needs: null },
  sniperRounds:     { makes: { item: 'sniperRounds', count: 15 },    cost: { metalIngots: 10 },                 seconds: 5,  needs: null },
  rockets:          { makes: { item: 'rockets', count: 3 },          cost: { metalIngots: 15 },                 seconds: 10, needs: 'heavyWeapons' },
  turretAmmo:       { makes: { item: 'turretAmmo', count: 200 },     cost: { metalIngots: 10 },                 seconds: 5,  needs: null },
  resupplyPack:     { makes: { item: 'resupplyPack', count: 1 },     cost: { metalIngots: 15 },                 seconds: 10, needs: null },
  repairKit:        { makes: { item: 'repairKit', count: 1 },        cost: { metalIngots: 20 },                 seconds: 10, needs: null },
  // Turrets go straight onto an empty Turret Mount
  autoTurret:       { makes: { turret: 'auto' },                     cost: { metalIngots: 80, rareMetals: 5 },  seconds: 30, needs: null },
  mannedTurret:     { makes: { turret: 'manned' },                   cost: { metalIngots: 60 },                 seconds: 20, needs: null },
  // Units
  robot:            { makes: { unit: 'robot' },                      cost: { metalIngots: 50 },                 seconds: 20, needs: null },
  scoutDrone:       { makes: { unit: 'scoutDrone' },                 cost: { metalIngots: 40, rareMetals: 5 },  seconds: 20, needs: 'drones' },
  combatDrone:      { makes: { unit: 'combatDrone' },                cost: { metalIngots: 80, rareMetals: 15 }, seconds: 40, needs: 'drones' },
  repairDrone:      { makes: { unit: 'repairDrone' },                cost: { metalIngots: 60, rareMetals: 10 }, seconds: 30, needs: 'drones' },
} as const

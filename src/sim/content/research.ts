// The tech tree. `needs` is the Research that must be done first, or null.
// These three are examples so the queue has something in it. PASS 4: design the real tree with the user.

export const RESEARCH = {
  gearUpgrades: { name: 'Gear Upgrades', cost: { metalIngots: 50 },                 seconds: 30, needs: null },
  heavyWeapons: { name: 'Heavy Weapons', cost: { metalIngots: 80, rareMetals: 10 }, seconds: 45, needs: 'gearUpgrades' },
  drones:       { name: 'Drones',        cost: { metalIngots: 80, rareMetals: 15 }, seconds: 60, needs: null },
} as const

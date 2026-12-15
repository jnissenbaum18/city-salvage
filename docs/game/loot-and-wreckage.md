# Loot and Wreckage

Everything the team finds in the city comes from three sources. **Loot** at fixed spawn points in the streets and inside buildings is rolled once, at the start of the match. **Wreckage** (scrap heaps, wrecked cars, server racks) at fixed points is also rolled once, and only Robots can break it down into Salvage. **Falling Wreckage**, pieces of spaceships, comes down at random times and places all match long, so the team can never run out of Salvage. One of each Rocket Part is always placed at the start, at different spots chosen at random.

## How it works today

### Loot spots

- There are three kinds of loot spot: **street**, **indoors** and **vault**. Each spot first rolls a rarity (nothing, common, uncommon or rare), with chances set per kind of spot. Vaults always have something.
- Then one thing of that rarity is picked from the loot table, all equally likely, and left on the ground there.
- Loot never respawns. Once picked up, it's gone from that spot for the match.
- Loot ignores Research: a gun or Upgrade found in the city can be used before the team could Fabricate it.
- Street spots are listed in the map. Indoor and vault spots sit in the corners of buildings.

### Wreckage

- Each Wreckage spot rolls one kind of Wreckage. Each kind holds a fixed amount of Salvage.
- Only Robots can break it down, a piece at a time (see [units.md](units.md)). It disappears when it's empty.
- Wreckage stops bullets.

### Rocket Parts

- Some buildings have Rocket Part spots in their corners. At the start of each match every Rocket Part is placed at a different one, chosen at random.
- There is always exactly one of each part.
- Players or Robots bring them back to the Truck. They can never be lost (see [items-and-inventory.md](items-and-inventory.md)).

### Falling Wreckage

- After a random wait, a piece of a spaceship starts falling. A new wait starts at once, so this repeats until the match ends.
- It lands somewhere random: in the open with no roof overhead, with room for it, at least 15 m from where the Truck is when it starts falling, and somewhere Robots can reach from the Truck's starting point. If no such spot is found after many tries, that fall is skipped.
- Everyone sees it coming down, and where, for 12 seconds before it lands, whether or not the team Observes that place.
- When it lands it becomes Wreckage holding Salvage, and scatters loot around it for anyone to pick up: one thing from the loot table for each rarity listed for that kind.
- Every kind holds some Rare Metals, so a team that has spent everything can always start again.
- Nothing is hurt when it lands.

## Numbers

All from [loot.ts](../../src/sim/content/loot.ts), placeholders.

| Loot spot | Nothing | Common | Uncommon | Rare |
|---|---|---|---|---|
| Street | 45% | 40% | 13% | 2% |
| Indoors | 20% | 45% | 27% | 8% |
| Vault | 0% | 15% | 45% | 40% |

| Rarity | One of |
|---|---|
| Common | 30 Bullets, 10 Metal Ingots, 100 Turret Ammo |
| Uncommon | Repair Kit, Resupply Pack, 5 Rare Metals, Assault Rifle, Shotgun, 18 Shotgun Shells |
| Rare | Rocket Launcher, Sniper Rifle, Heavy Plating (a Suit Upgrade, see [suit.md](suit.md)), Scope, 20 Rare Metals |

| Wreckage | Chance | Holds |
|---|---|---|
| Scrap heap | 50% | 100 Metal Ingots |
| Wrecked car | 35% | 180 Metal Ingots, 5 Rare Metals |
| Server racks | 15% | 40 Metal Ingots, 40 Rare Metals |

| Falling Wreckage | Chance | Holds | Scatters |
|---|---|---|---|
| Hull plating | 50% | 150 Metal Ingots, 10 Rare Metals | 1 common |
| Cargo pod | 35% | 80 Metal Ingots, 10 Rare Metals | 2 common, 2 uncommon |
| Engine section | 15% | 100 Metal Ingots, 50 Rare Metals | 1 uncommon, 1 rare |

Falls come every 120 to 300 seconds (also in loot.ts). The map has 12 street loot spots, 16 Wreckage spots and 8 Rocket Part spots ([map.ts](../../src/sim/content/map.ts)).

## Not built yet

- OPEN 8: which Rocket Parts, and how many.
- OPEN 10: should Falling Wreckage hurt what it lands on? Today it doesn't.
- The Stranded drop what they carry on a Corpse, and each Crew keeps a Stash of Salvage at its Crash Site; their Robots compete with the team's for Wreckage. See [stranded.md](stranded.md).

## Where it lives

- [loot.ts](../../src/sim/content/loot.ts): chances, the loot table, Wreckage and Falling Wreckage.
- [map.ts](../../src/sim/content/map.ts): where every spot is.
- [items.ts](../../src/sim/systems/items.ts): placing loot, Wreckage and Rocket Parts at the start.
- [falling-wreckage.ts](../../src/sim/systems/falling-wreckage.ts): Falling Wreckage.
- [build.ts](../../src/sim/city/build.ts): turns building corners into spawn points.

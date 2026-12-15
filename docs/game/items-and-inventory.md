# Items and inventory

Every item takes up some space. Things are carried in a Ground Player's backpack, stored in the Truck Inventory (the Built-in Hold plus every working Cargo Hold), left on Corpses, or lie on the ground. Guns are individual things, each with its own Upgrades and loaded rounds. Everything else (ammunition, Salvage, Upgrades, supplies, Rocket Parts) is just a count of one kind. Players move items by hand between these places. Rocket Parts can never be lost.

## How it works today

### Kinds of item

- **Guns** are each their own thing. A gun keeps its Upgrades and the rounds in its magazine when it changes hands. A fresh gun comes fully loaded.
- **Stacks** are counts of one kind: Salvage (Metal Ingots, Rare Metals), ammunition, Turret Ammo, Resupply Packs, Repair Kits, Upgrades and Rocket Parts.
- The Suit every Ground Player wears is not an item and never leaves them. Suit Upgrades are ordinary stacks until fitted. See [suit.md](suit.md).

### Space

- Each kind of item takes a fixed amount of space per item. A container is full when the space of everything in it reaches its size.
- Moving something is refused if the destination hasn't room for all of it.

### Where items can be

| Place | Who can get at it | Put in? | Take out? |
|---|---|---|---|
| Your backpack | you | yes | yes |
| Built-in Hold | anyone within reach of the Truck, in the Cab, at a turret or aboard | yes | yes |
| A working Cargo Hold (either size) | same as the Built-in Hold | yes | yes |
| A Corpse or item on the ground | a player on foot within reach, with a clear line to it | no | yes |
| The ground | a player on foot | drop only | (pick up as above) |

- Dead players can't move items. Players in the Cab, at a turret or aboard the Rocket count as being at the Truck, so they can reach the Truck Inventory, but not Corpses or the ground.
- Something lying under a parked Truck can be reached from beside the Truck.
- Dropping puts a new pile on the ground at your feet. Things on the ground stay for the whole match. A pile disappears when the last thing is taken from it. A Corpse stays until it despawns (see [players.md](players.md)).

### The Truck Inventory

- The Built-in Hold is part of the Truck and never goes away. Each working Cargo Hold adds its own space. Any Module that stores items counts as a Cargo Hold; today that's the Cargo Hold and the Large Cargo Hold. A Cargo Hold being built or deconstructed doesn't count.
- When the Truck stores something (finished Fabrication, a Robot unloading, a refund), it fills the Built-in Hold first, then each Cargo Hold in turn. One stack can be split across several holds.
- When the Truck pays for something (Jobs, the Rocket Hull, installing Rocket Parts, turret shots, Repair Drones), it takes from all holds together. A payment is all or nothing.
- Salvage only counts for the team once it is in the Truck.
- A Cargo Hold has to be empty before it can be deconstructed.

### Your hands and Upgrades

- A player chooses which gun from their backpack is in their hands. Moving that gun out of the backpack leaves their hands empty.
- Fitting and removing Upgrades happens in the backpack: gun Upgrades onto a gun in the backpack (see [weapons-and-combat.md](weapons-and-combat.md)), Suit Upgrades onto the Suit (see [suit.md](suit.md)). Removing one needs room in the backpack for it.
- On death, Suit Upgrades go onto the Corpse with the backpack.
- **The Stranded** pick up things lying on the ground and from Corpses, as much as fits in their own backpacks, but can never reach the Truck Inventory. A destroyed Cargo Hold spills everything in it beside the Truck, for anyone to pick up. See [stranded.md](stranded.md).

### Rocket Parts are never lost

Whenever something holding items is about to disappear, any Rocket Parts in it are put on the ground first:
- a Corpse despawning (on the spot);
- a destroyed Cargo Hold (beside the Truck, with everything else that was in it);
- a player disconnecting (where they stand);
- a Robot destroyed (it drops everything it carried).

## Numbers

| What | Space | Where |
|---|---|---|
| Backpack | holds 40, 60 with Servos | [balance.ts](../../src/sim/content/balance.ts), Servos in items.ts |
| Built-in Hold / Cargo Hold / Large Cargo Hold | holds 150 / 500 / 1500 | [truck.ts](../../src/sim/content/truck.ts) |
| Pistol, Assault Rifle, Shotgun, Sniper Rifle, Rocket Launcher | 2, 5, 5, 7, 8 each | [items.ts](../../src/sim/content/items.ts) |
| Bullets, Turret Ammo | 0.02 each | items.ts |
| Shotgun Shells, Sniper Rounds | 0.1 each | items.ts |
| Rockets | 1 each | items.ts |
| Resupply Pack, Repair Kit | 3 each | items.ts |
| Metal Ingots, Rare Metals | 1 each | items.ts |
| Gun Upgrades | 1 each (Drum Magazine 2) | items.ts |
| Suit Upgrades | 1 to 3 each | items.ts |
| Rocket Parts | 15 each | items.ts |
| Reach | 3 m | balance.ts |

So a bare-Suit backpack holds 2,000 bullets, or 40 Salvage, or two Rocket Parts with room to spare.

## Not built yet

- Chest-style inventory screens and interaction prompts (pass 6).
- Reaching a particular Module. Today, being within reach of the Truck (from outside, or standing in its back) is enough for all of them.

## Where it lives

- [items.ts](../../src/sim/systems/items.ts): space, the Truck Inventory, paying, refunds, moving items, dropping, Rocket Part safety.
- [gear.ts](../../src/sim/systems/gear.ts): your hands, Upgrades and backpack size.
- [items.ts (content)](../../src/sim/content/items.ts): every item and its space.
- [commands.ts](../../src/sim/commands.ts): the places items can be moved between.

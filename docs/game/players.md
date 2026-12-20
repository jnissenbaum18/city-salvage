# Ground Players

A Ground Player is any player not in the Cab, fighting in first person. They walk, jump, carry a backpack, shoot, use Modules by walking up to them, and can be hurt. At zero health they go Downed, and a teammate can revive them. If nobody does, they die, leave a Corpse holding everything they carried, and come back beside the Truck after a wait that depends on team size, with only a pistol and some bullets. Every player, wherever they are, can chat and Ping.

## How it works today

### Where a player can be

At any moment a player is in exactly one of these places: **on foot**, **in the Cab** (driver's or passenger seat), **at a Manned Turret**, **aboard the Rocket**, or **dead** (waiting to respawn). Many commands depend on this: for example only players on foot can reload, repair or board the Rocket. See [truck.md](truck.md) for the Cab and turrets.

### Moving and jumping

- Walking speed is fixed, except that Servos on the Suit make it a little faster. Moving diagonally is not faster than moving straight.
- Sprinting is 1.6 times as fast, but only running forwards, and not while firing or aiming.
- A jump only starts from the ground. Gravity brings the player back down.
- Walls stop players, and they slide along them. Small steps (up to 0.4 m) are walked up. See [map.md](map.md).
- The Truck pushes players out of its way without hurting them.
- There is no sprinting.

### Health and damage

- Only players on foot or at a Manned Turret can be hurt. The Cab and the Rocket are safe. The Stranded shoot at players on foot or at a turret, and at the Truck and Units (see [stranded.md](stranded.md)).
- **The Suit.** Every Ground Player always wears a Suit. It isn't an item and can't be dropped or lost, but it takes Suit Upgrades: Plating stops a share of damage, Servos give a bigger backpack and faster walking, Sensors give a bigger Vision Radius, and Life Support slowly heals the player once nothing has hurt them for a few seconds. A bare Suit does nothing. Detail in [suit.md](suit.md).
- **Most health** is 100, and Research can raise it for the whole team. When it does, everyone's current health goes up by the same share at once. See [tech-tree.md](tech-tree.md).
- The team's own shots and explosions don't hurt teammates (see [weapons-and-combat.md](weapons-and-combat.md)).

### Downed and revived

- At zero health the player goes **Downed**: on the ground where they fell (beside the Truck, if they were at a turret). They can't move, shoot, reload or use anything, and nothing more can hurt them. The Stranded ignore them.
- They bleed out over 30 seconds, then die.
- A teammate on foot within reach can **revive** them by staying beside them for 4 seconds. Moving, firing, or either of them going elsewhere stops it. They get back up with 30% of their most health.
- The Stranded go Downed too, and their own Crew revives them (see [stranded.md](stranded.md)).

### Death and the Corpse

- When a Downed player bleeds out, they die. A **Corpse** appears where they were, holding their whole backpack, guns included, and every Upgrade that was on their Suit. The Suit itself stays with them.
- Anyone on foot within reach can take things from the Corpse, one item at a time. Nothing can be put into it.
- The Corpse disappears after 5 minutes. Any Rocket Part in it is left on the ground there, so it is never lost.

### Respawning

- A dead player respawns when their timer runs out. The wait depends on how many players are connected at the moment of death (see [team-size.md](team-size.md)).
- They come back on foot beside the Truck, at full health, in a bare Suit, holding a fresh, fully loaded pistol, with spare bullets in their backpack. Nothing else.

### Backpack

Each player has a backpack with limited space; Servos on the Suit make it bigger. What fits and how items move is in [items-and-inventory.md](items-and-inventory.md).

### Pings

- **On the map:** any player can Ping a spot on the Field Map or Scanner, and can attach it to something.
- **At what you're looking at:** players on foot or at a turret can Ping whatever their aim meets, up to 300 m away: a wall, the ground or a thing. Pinging the empty sky is refused.
- A Ping has a meaning: go, danger, enemy, loot or defend.
- A Ping on something that moves follows it while the team Observes it. When nobody can see it, the Ping stays where it was last seen.
- Each player has at most 3 Pings at once. A new one replaces their oldest. Pings disappear after 15 seconds.

### Chat

Any player can send typed party text, during the match and on the end screen. Messages are up to 200 characters.

### Losing connection

If a player disconnects, they leave the Cab or turret, any Rocket Part they carry is dropped on the ground where they are, and their character stops moving where it stands. When they reconnect, they carry on as the same player.

## Numbers

| What | Value | Where |
|---|---|---|
| Health | 100, before Research | [balance.ts](../../src/sim/content/balance.ts) |
| Suit Upgrade effects | see [suit.md](suit.md) | [items.ts](../../src/sim/content/items.ts) |
| Walking speed | 5 m/s | balance.ts |
| Sprinting | 1.6 times walking | balance.ts |
| Jump speed / gravity | 5.5 / 15 | balance.ts |
| Spare bullets on respawn | 36 | balance.ts |
| Corpse lasts | 5 minutes (settled) | balance.ts |
| Reach | 3 m | balance.ts |
| Downed: bleeding out / revive / health after | 30 s / 4 s / 30% | `downed` in balance.ts |
| Pings each / lifetime / range | 3 / 15 s / 300 m | balance.ts |
| Respawn wait | 10 to 24 s by team size | [team-size.ts](../../src/sim/content/team-size.ts) |

## Not built yet

- The Downed screen, showing time left and who is coming (pass 6).
- The heads-up display, Field Map, Silhouettes on screen and controls (pass 6).
- Smooth movement over a real connection: the client will predict its own movement with the same rules (pass 6).

## Where it lives

- [players.ts](../../src/sim/systems/players.ts): spawning, walking, damage, Life Support, Downed and reviving, death, respawning, Resupply Packs and Manned Turrets.
- [gear.ts](../../src/sim/systems/gear.ts): what the Suit does with its Upgrades, most health, backpack size.
- [team.ts](../../src/sim/systems/team.ts): Pings and chat.
- [aim.ts](../../src/sim/systems/aim.ts): what a player is looking at.
- [match.ts](../../src/sim/match.ts): what happens on disconnect and reconnect.
- [world.ts](../../src/sim/world.ts): the places a player can be.

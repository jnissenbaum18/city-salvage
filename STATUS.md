# Where City Salvage stands

How each system works in detail: [docs/game/](docs/game/README.md).

Partway through pass 6 of 6. The rules of the game run and are tested, enemies included. Browsers can now connect, join a party and walk and shoot through the city in first person, drawn in plain boxes.

## What's done

**Before a match**
- Friends gather in a Party by link, and everyone presses Ready.
- Each Party chooses to fill up with strangers or keep to its own members.

**The city**
- The city part of the map: 26 buildings, hills, doorways and alleys, with walls that stop movement, sight and bullets.
- Loot, Wreckage and Rocket Parts are rolled once at the start.
- Falling Wreckage comes down every 2 to 5 minutes, all match long.

**Players**
- Walking, jumping, going Downed and being revived by a teammate, dying, leaving a Corpse and respawning.
- Six guns: pistol, assault rifle, shotgun, sniper rifle, chaingun, rocket launcher. Each has its own spread, reload and range.
- A Suit for every player, with Upgrades for plating, carrying, seeing and healing. Upgrades on guns, Resupply Packs, Repair Kits, backpacks, Pings and chat.

**The Truck**
- Driving it, or ordering it around from Scanner Mode while someone else takes the wheel.
- Modules with their own health, Truck Expansion, the Built-in Hold and Cargo Holds.
- Auto Turrets and Manned Turrets that feed themselves.
- Players can walk into the open back of the Truck and move about between its Modules, riding along safely as it drives. They can shoot out the open end, and be shot through it.
- Three Queues (Fabrication, Construction, Research) with Locks.
- With nobody in the Cab, the Truck follows a Standing Order: hold and guard, gather nearby Wreckage, or patrol a loop. The Truck is just as capable; only its decisions are simpler than a player's.

**Research**
- A tech tree of three branches (Ground Players, the Truck, Units), twelve steps each. It unlocks guns, Suit Upgrades, Modules, Units and Truck Expansions, and gives team-wide boosts.

**Units**
- Robots strip Wreckage and fetch Rocket Parts by themselves once ordered. Haulers do the same, carrying more.
- Scout, Combat and Repair Drones and Gunships follow orders. They fly straight over the rooftops, and come down to go indoors through a doorway. Roofs block their sight, so to see inside a building they have to go in.

**Vision**
- The team sees only what someone has a clear line to. The rest is hidden, and places seen before stay Mapped.

**The Stranded (the enemy)**
- Four Crews of stranded survivors, each at its own Crash Site with a Stash worth raiding: Riflemen, Marksmen, Heavies with chainguns, and Engineers who build Sentries and Barricades and revive the fallen.
- They play by the players' rules: same guns, Suits and movement, and they can walk into the back of the Truck.
- They keep to themselves until the team comes close or attacks, then fight, hunt and shout what they're doing. Their leftover Robots compete for Wreckage, and their Drones fight alongside them.
- Once the Truck is Deployed, nearby Crews come for the Rocket.

**Winning and losing**
- Deploy, build the Rocket, install the parts, survive the Launch Countdown, board.
- Defeat if the Truck is destroyed.

**Team size**
- Smaller teams respawn sooner and meet fewer, weaker Stranded.

## How it works together

Thirty times a second, the server runs these steps in this order ([tick.ts](src/sim/tick.ts)):

| Step | What happens | What it feeds |
|---|---|---|
| 1. Commands | Checks who may do each thing, then does it | Everything below |
| 2. Movement | Truck, then players, Robots and Drones, then enemies | Where everyone is when shots land |
| 3. Fighting | Projectiles and Auto Turrets. Players fire as they move | Damage to enemies, players, Modules and the Truck |
| 4. Economy | The Queues, the Rocket, Falling Wreckage | New items, Units and Modules |
| 5. Vision | Works out what the team can see | What turrets may fire at, what Robots can be sent to, what players are shown |
| 6. Win or lose | Checks the Truck and the Countdown | The end of the match |

The main loop of a match, through those systems:

1. A player or Drone **sees** Wreckage, so the Operator can send Robots to it.
2. Robots carry **Salvage** to the Truck, which needs room in its holds.
3. Salvage pays for the **Queues**: guns, ammo, Modules, Robots and Research.
4. Players take guns and ammo from the Truck, then **fight** and search buildings for Rocket Parts.
5. Rocket Parts and Salvage together become the **Rocket**, and the team defends it until liftoff.

## What's left

**Pass 6: making it playable**
- Done, the first slice: a real server browsers connect to; your own movement predicted at once and corrected by the server; first person in Babylon.js, with the city, the Truck and everything seen as plain coloured boxes; a party lobby, the match queue, Downed, dead and end screens. Then a pass on first person: sprinting, any mouse button fires, guns in hand, tracers, health and gun slots along the top, E to use what's in front of you with a prompt, G to Ping, an inventory screen, bigger Stranded to hit, and practice targets around the Truck. Then the Scanner's first slice: Tab changes seats in the Cab; the passenger seat shows the city in blue as the team knows it, with markers on everything seen; click, Shift-click or drag a box to select Units, and one click orders them to gather, fetch, attack or move; a command bar moves the Truck and sets its Standing Order.
- Still to do: driving, the Scanner's panels (Queues, Truck Inventory, Modules, Rocket) and the Field Map, turrets and the Rocket (you can drive, but the camera only watches from behind); turning your view with the Truck while you ride in its back; the backpack, Pings and the management panels; sound; sending only what changed in each view; models instead of boxes.

**After that**
- Playtests. Nearly every number is a guess until then, and only win rates can show whether two players really have the same chance as four.
- Open ground beside the city, for when the Truck is too big for its streets. Needs a design round first.
- Sound, hosting, light vehicles and multi-storey buildings.

# City Salvage: design handoff

**How each system works today:** [docs/game/](docs/game/README.md), one page per system. Keep those pages current with every change.

Status: six design rounds done. The user is now having the whole game written as a TypeScript skeleton, broadest systems first (see "Skeleton"). Passes 1 to 3 of 6 are done. Nothing is playable yet. [STATUS.md](STATUS.md) lists what's done, how it fits together and what's left, in plain terms for the user; keep it current after each pass.

To resume, read this file, [GLOSSARY.md](GLOSSARY.md) and [ADR 0001](docs/adr/0001-engine-free-simulation-on-authoritative-server.md) and [ADR 0002](docs/adr/0002-server-decides-vision-client-draws-it.md), then continue with the next pass in "Skeleton", settling the open questions it needs. Use the glossary's terms, and update it as new terms are settled.

**Proposed changes, pending Peter's confirmation (20 Dec 2026):** the sections below still describe the design as built. Don't build from these until Peter confirms them. [ADR 0003](docs/adr/0003-a-match-holds-several-teams.md) groups a team's state so a match can hold several teams (issue #2). [ADR 0004](docs/adr/0004-the-rocket-is-a-module-and-the-truck-stays-mobile.md) removes Deploy: the Rocket becomes a Module on the Truck, and the Truck braces only for the Launch Countdown (issues #12 and #14). Issue #2 also holds a deadline, a random 30 to 45 minute countdown shown as rising heat, that teams can push back with Research; [ADR 0006](docs/adr/0006-the-server-keeps-the-deadline-secret.md) says how the server keeps it secret.

**Unsettled ideas to fold in:** [notes from a design chat with a friend](docs/ideas/2026-12-14-friend-notes.md) (14 Dec 2026). Several clash with decisions below, above all co-op vs PvP. They are being worked through as a wayfinder map on GitHub issues; don't build from them until settled.

## The idea

A team of one to five players enters an enemy-filled city in first person, with FPS staples such as assault rifles and rocket launchers. Any one player at a time can become the Operator in the Truck's Cab, which switches their camera, UI and game mode to a vehicle and RTS-style interface. The team grows the Truck with Modules and finally Deploys it to build and launch a Rocket. The Truck and its Scanner are the core idea that the rest of the game is built around.

## Decisions

### Technology

- Babylon.js in the browser for rapid prototyping, with a possible later port to a more capable engine.
- Game logic stays separate from the view engine and runs on a hosted authoritative server (ADR 0001).
- The server decides what's Observed and Mapped; each client draws the light (ADR 0002).

The user delegated networking details, so these are defaults chosen on their behalf:

- TypeScript throughout, with the simulation on Node.js.
- One server-side simulation per match. Friends gather in a Party through a shareable link, with a display name and no accounts.
- Client-side prediction for movement. No lag compensation for shooting until playtests show it's needed.
- If the Operator disconnects, the seat opens, the Truck slowly stops unless someone else is driving, and Units continue their last orders. Reconnecting returns a player to the same match.

### Build order

Playtest after each step. The user asked Claude to keep revising this list as features are fleshed out.

1. Networked Ground Players moving and shooting on terrain, with one enemy type.
2. The Truck and Drive Mode.
3. The Scanner, with point-light vision and Mapped and Observed surfaces.
4. Scanner Mode as an RTS: select and order Robots, which break down Wreckage into Salvage. **This is the MVP to show friends.**
5. Modules: the Fabricator, Cargo Holds and Turret Mounts, used by walking up to them.
6. Rocket Parts, the Launch Pad, the Rocket and Extraction. This completes the first full match.
7. Research and Truck Expansion, up to a walk-in Truck.
8. Drones.

The Operator's full feature set:

- RTS-style selection and orders for Units.
- A build menu for Units, Modules and Truck Expansions.
- Choosing Research.
- Managing the Truck Inventory.
- Reconfiguring the Truck by deconstructing and rebuilding modules.
- Growing the Truck's interior incrementally through upgrades.

### Match

- Co-op against AI enemies, for one to five players. A single player acting only as Operator must be able to win.
- Winning is Extraction, by Rocket. There are no Extraction Points or Salvage Quota any more.
- The Launch Pad is a Module built and stored in the Truck. Deploying it converts the Truck into an immobile construction hub. The Rocket Hull is built on it, then Rocket Parts are installed in the Hull.
- Rocket Parts are found and looted in the city and brought back to the Truck, mainly by Ground Players.
- Installing the last Rocket Part starts a three-minute Launch Countdown, which the team defends.
- Before a match, every member of the Party presses Ready, and the Party then enters the Match Queue.
- The Truck, the Deployed Launch Pad and the Rocket share one health bar, separate from the health of each Module. Destroying the Truck is still the only Defeat.
- The match can never become unwinnable: Rocket Parts are never lost, the Truck's Built-in Hold is permanent, and a team with no Robots and no way to make one gets one free.
- In the style of Helldivers, the Rocket lifts off as long as at least one player is aboard. Players who don't board in time die. Players can get off the Rocket during the Countdown. If nobody is aboard when it ends, the Countdown is aborted. The Operator has to leave the Cab and board like anyone else.
- Nothing persists outside a match for now.
- A team of two should have as good a chance of winning as a team of four. `team-size.ts` sets what changes with team size. Only playtest win rates can show whether it's fair.
- Each Party chooses whether strangers may fill its empty places, or locks itself to its own members.
- Starting state: the Truck, five Robots, and a pistol and backpack for each player.
- Research doesn't carry over between matches.

### Truck and Operator

- The user renamed Commander to Operator in round 6, because "Commander" assumed too much.
- The Truck's front Cab has a driver's seat and a passenger seat, and players in it can't be hurt. In Scanner Mode the Operator moves automatically to the passenger seat, so another player can drive. Ground Players can move through the back of the Truck once it has room, where they can be hurt (for example at Cargo Holds or Manned Turrets).
- Only one player can be Operator at a time.
- Another player can take the driver's seat and drive while the Operator is in Scanner Mode. The Truck slows to a stop only if nobody takes the driver's seat.
- Leaving is instant, and a Ground Player can't force a swap.
- The Operator has two modes: Drive Mode (third-person driving) and Scanner Mode (RTS controls).
- With the driver's seat empty, the Operator in Scanner Mode can order the Truck around like a Unit.
- With an empty Cab, the Truck follows its Standing Order: Hold (the default), Gather or Patrol, set by the Operator. The Truck's mechanics (speed, turrets, health) are the same with or without a player (user, 15 Dec 2026); only its decisions are simpler: it only acts on what's Observed now and never spends Salvage. Anyone sitting in the Cab takes over at once. The Operator leaving still cancels a direct move order. (Changed by the user on 15 Dec 2026; before, the Truck never moved with an empty Cab. See [docs/game/truck-autonomy.md](docs/game/truck-autonomy.md).)
- Repair Drones repair the Truck, using Salvage. Ground Players repair the Truck or a Module with a Fabricated Repair Kit.
- Turrets feed themselves from turret ammo anywhere in the Truck Inventory.
- The Truck starts small, with a few Module Slots. Modules are square and modular, and players use them by walking up to them, like a chest in Minecraft.
- Modules include the Fabricator (which prints guns and ammunition), Cargo Holds (extra inventory) and Turret Mounts (which hold Auto Turrets or Manned Turrets), among others.
- Truck Expansion adds space for more Modules, and eventually makes the Truck big enough to walk inside. The Truck must stay stationary, and is vulnerable, while an Expansion is built.
- The user chose this walk-in, physical design knowing it's harder to build than an abstract slot grid in the UI.
- Collisions between the Truck and players are simple bump-offs for now.
- Before the Truck has an interior big enough to walk in, Modules open to players standing outside it.
- Modules fill a three-dimensional box of Module Slots, sized individually for balance. Building or swapping one takes time, so it isn't practical under fire.
- A Module under construction can be cancelled for a full refund. A destroyed Module, whether built or still under construction, loses all the resources it cost. What was stored in a destroyed Cargo Hold spills on the ground (pass 5). Construction continues without the Operator as long as the Module survives. Cancelling a Truck Expansion works the same way.
- Players can both use Manned Turrets and ride inside the Truck when there's room.
- The back of the Truck (decided with the user in pass 4): the Cab is solid; the back is walkable wherever there's open space between Modules, at any Truck size with two empty slots stacked. The only way in or out is the open rear end. Riders are carried along safely and their spot is kept relative to the Truck (which also answers risk 1 below for the server). While aboard, the client must turn the player's view with the Truck (pass 6).
- As the Truck grows, some parts of the map stop being drivable, and the map is built with this in mind.
- Only the Operator uses the Fabricator. Ground Players ask for items through Build Requests. The Fabricator also prints Resupply Packs.
- Deploying is irreversible for now. Later, the Truck may Fabricate light vehicles, such as two-seater motorcycles, to help with distance.

### Vision and Scanner

- The Scanner draws simple blocky buildings and surfaces in shades of blue.
- Each friendly entity sees like a point light shining from its chest: walls and objects block it, indoors and outdoors alike. This replaces the earlier "no sight lines within buildings" idea.
- Surfaces seen at any point are Mapped and drawn dark blue. Surfaces currently Observed are drawn bright blue, updating live as entities move, including through building interiors.
- Each Unit's and player's Vision Radius shows as a light blue bubble, clipped by the surfaces that block it.
- Drones follow the same line-of-sight rule from the air, out to a fixed radius. Roofs block it, so a Drone sees inside a building only through a doorway or by flying in (settled 15 Dec 2026).
- Enemies and interactable objects appear only while Observed.

### Ground Players

- They have a heads-up display with waypoints, Pings and markers.
- Any entity Observed by another friendly entity appears through walls as a Silhouette: red for enemies, green for friendly entities.
- Every player can Ping, on their map and at what they are looking at, and use typed party text.
- Guns have Upgrade Slots for Fabricated Upgrades such as an extended magazine, a scope or a silencer. A gun has no inventory beyond those slots.
- Every Ground Player wears a Suit, which replaced armor on 15 Dec 2026. It takes Suit Upgrades (plating, servos, sensors, life support). The player keeps the Suit through death, but its Upgrades stay on the Corpse (user's decision). See [docs/game/suit.md](docs/game/suit.md).
- Each Ground Player has their own inventory and can collect and carry Salvage.
- They can open the Field Map, a top-down 2D version of the Scanner with Mapped and Observed surfaces, Pings, Silhouettes and the Truck, but no command controls.
- After death, they respawn beside the Truck when a timer expires, with only a simple pistol and a backpack.
- Their belongings stay on their Corpse, which they or teammates can loot. It despawns after 5 minutes.

### Salvage, Fabrication and Research

- Salvage comes as Metal Ingots and Rare Metals, so items can be gated. It only counts once it's in the Truck.
- Destroyed Robots drop what they were carrying.
- Robots don't unload unless the Truck has room. They hold their load and idle until the Operator tells them to drop it or gives them other orders.
- Robots can also carry Rocket Parts back to the Truck.
- Loot comes in three kinds: Metal Ingots (the user says "raw metal"), Rare Metals, and Rocket Parts. The map also has other drops, such as rare weapons and Suit Upgrades for Ground Players.
- Loot and Wreckage at fixed points appear once, at the start of the match, and never respawn.
- Falling Wreckage, pieces of spaceships, comes down at random times and places all match long. It holds Salvage for Robots and scatters loot for players, so a team can't get stuck.
- Only Robots can break down Wreckage. Like SCVs in StarCraft, a Robot ordered to Wreckage keeps breaking it down and carrying Salvage to the Truck until the Wreckage is used up, then idles near the Truck until it gets new orders.
- Salvage pays for Fabrication (Units, Modules, Auto Turrets, guns, ammunition, Resupply Packs) and Research.
- Only the Operator can start Fabrication or Research. Ground Players can make Build Requests.
- There are three Queues: Fabrication, Construction (Modules and Expansions) and Research. They keep running with nobody in the Cab.
- A player can Lock a Job they queued. Later Operators can't cancel it, but its owner can.
- Finished items go to the Truck Inventory, where Ground Players loot them.

### Map

- The map combines a city with wide open ground, so the Truck still has somewhere to go once it's too big for the city's streets (user, 15 Dec 2026). Only the city is built so far; the open ground's size, layout and contents aren't designed yet. See [docs/game/map.md](docs/game/map.md).
- Simple square buildings with gaps as doorways and no doors. Single-storey to start; multi-storey later.
- One static map for version 1, with fixed spawn points. What appears at each, and how rare it is, is rolled per match.
- Players, Robots and Drones can all go inside.
- Uneven terrain, never steep enough to block the Truck.

### Enemies: the Stranded (decided with the user in pass 5)

How it all works today: [docs/game/stranded.md](docs/game/stranded.md). The first draft and its reasoning: [docs/ideas/2026-12-15-enemy-factions.md](docs/ideas/2026-12-15-enemy-factions.md).

- The enemy is the **Stranded**: crews who landed before the team and lost their Truck, stuck on the planet. In-universe they scavenge and guard what they have, and want the team's Truck.
- They mirror the team: a Rifleman (assault rifle; a Marksman variant with a sniper rifle), a Heavy (heavy plating and a belt-fed chaingun fired from the hip), an Engineer (builds and repairs in the field), and Drones and Robots that fly and work alongside them.
- **All Stranded are on one side** and never fight each other. May change later.
- **Built like players.** The Stranded are the same kind of thing as players in the simulation: a body, a Suit, gear, a Corpse, the same walking and firing rules. They can board the Truck by its open rear end, just as players can.
- **They can't touch the Truck Inventory.** Nobody can unless they're on the Truck's team. They can pick up what lies on the ground, such as what spills from a destroyed Cargo Hold.
- **Mostly passive.** A Crew keeps to itself and attacks only when the team comes within range or attacks it first. A big Truck parked near its Crash Site also provokes it.
- **Downed and revived**, for both the Stranded and players: at zero health you go Downed, and a teammate (or Crew member) can revive you before you bleed out.
- **Leftover machines.** A Crew's Drones and Robots are what's left from its own Truck. It can repair them but can't build more.
- **The chaingun** is a player gun too, unlocked by Research in the Armory branch.
- **Shouts.** The Stranded call out what they're doing, for flavour and so players can read them. ("Shout", because the glossary keeps "callout" away from Pings.)
- **The endgame is local.** Only Crews close enough to see or hear the Rocket being built come for it, not every Crew on the map.
- **No escalation for now.** Crews don't get tougher as the match goes on. Can be revisited.
- **Tune after the MVP.** The system exists to be playtested; all numbers wait for that.
- Pressure to keep moving comes from Wreckage running out (the Crews' Robots take it too), provoked Crews hunting the team, and a big Truck provoking Crews near it.
- A destroyed Cargo Hold now spills everything in it beside the Truck (it used to lose everything but Rocket Parts), following the user's description of the Stranded looting it.

## Skeleton

Real types and signatures, with pseudocode comments in the functions that aren't written yet. Unfinished work is marked `PASS n`, and assumptions about open questions are marked `OPEN n`, using the numbers below.

1. **Whole game (done):** match lifecycle, world state, commands and who may use them, the tick, views, the server room and the client's screens. The Cab, Rocket, respawning and Truck Inventory storage have working logic.
2. **Foundations (done):** the fixed city, movement and collision, sight lines, pathfinding, and full checking of messages from browsers. Also done here, at the user's request: the Party lobby and Match Queue, the three Queues with Locks, Modules and Expansion, Gear and Upgrades, the Truck Inventory, Repair Kits, turret ammo, loot spawning and Pings. Most of pass 4 is therefore finished.
3. **Core play (done):** combat, Truck handling, Vision, Units and orders, reloading and Resupply Packs. Also Falling Wreckage, the shotgun and sniper rifle, and team size scaling.
4. **Economy (done):** walking around in the back of a moving Truck ([docs/game/truck.md](docs/game/truck.md), `src/sim/systems/truck-back.ts`). Also done this pass: the tech tree (three branches of twelve, agreed by the user; [docs/game/tech-tree.md](docs/game/tech-tree.md)), the Suit, Drones flying over buildings (`src/sim/city/flight.ts`) and Truck Standing Orders (`src/sim/systems/autopilot.ts`).
5. **Endgame and enemies (done):** the Stranded ([docs/game/stranded.md](docs/game/stranded.md), `src/sim/systems/stranded.ts`), Downed and revives for players, and the chaingun.
6. **Client and server shell (first slice done):** the real server (`src/server/main.ts`, WebSockets on `/play`), predicted movement (`src/client/client.ts`), and walking and shooting in first person drawn in Babylon.js (`src/client/draw.ts`, plain boxes), with menus and a HUD (`src/client/hud.ts`). The user asked to keep this slice light and simple. A first-person pass the user asked for followed: Shift sprints (a new `sprint` input; 1.6 times walking, forwards only, not while firing or aiming); any mouse button fires, because the user tests on a Mac with one button, so aiming moved to Q (listen for pointer events, not mouse events: Babylon.js cancels pointerdown on the canvas, so no mousedown ever arrives; and a tap is kept until a tick has used it, in the browser and in match.ts, because it can be pressed and let go between two ticks); E is a contextual use key (revive the Downed teammate you're looking at, search a pile, get in or out of the Cab; `src/client/interact.ts`) with a prompt beside the thing; G Pings, its meaning taken from what's under the crosshair; I opens an inventory; guns are drawn in hand and on the Stranded, and each bullet as a tracer (a new `shot` event); health and gun slots along the top; the Stranded are hit in a bigger shape than players (2.2 m tall, `SHAPES.stranded`); and, for testing only (decided with the user), five lone practice targets stand around the Truck at the start and every player spawns with an Assault Rifle and a Rocket Launcher as guns 2 and 3 (`src/sim/content/practice.ts`, `world.practice`, the `practice` option of `createMatch`, which the real server turns on unless `PRACTICE=0`). The real starting kit is still just the pistol, and the chaingun still needs Research. Enemies show health bars (each Stranded keeps its `maxHp`). Guns are drawn from lists of parts in `src/client/gun-models.ts`. Then Scanner Mode, first slice (`src/client/scanner.ts`, `scanner-hud.ts`, and the blue city in draw.ts): E takes the driver's seat, or the passenger seat if it's taken, and Tab changes seats; the passenger seat looks down on the city in blue (Mapped dark, Observed bright, never-seen surfaces not drawn) with markers on the Truck, teammates, Units, enemies, Wreckage, Salvage and Rocket Parts; one click does everything because the user has a one-button trackpad: click or Shift-click a Unit, or drag a box, to select; with Units selected, a click on Wreckage gathers, on Salvage or a Rocket Part fetches, on an enemy attacks, and anywhere else moves; two fingers pan, a pinch zooms; a command bar has Stop, Drop, Repair the Truck, Move and Stop the Truck, and the Standing Order (Hold, Gather, Patrol through clicked points). No simulation changes: the server already checked every order. Slice 2, not started: the Queues, Truck Inventory, Modules and Rocket panels, and the Field Map. Still to do: Drive Mode, the Field Map, turrets, the Rocket, turning the view with the Truck while aboard, fitting Upgrades, the management panels, sound, and sending only what changed. Open for the user: every Crash Site is within hearing (100 m) of the Truck's start, so shooting there draws all four Crews. `npm start` builds the client with esbuild and runs the server; Babylon.js is imported one file at a time to keep the bundle small, and `skipLibCheck` is on because its types mention WebGPU types we don't load. Pointer lock is optional: where a browser refuses it, the keys still work once the page has focus, and the arrow keys look around.

**The user reviews the game logic themself and asked for it to stay easy to read.** Keep content in the lists, rules in small files with plain comments, and scenario names written as rules. Tell them which files to review after each pass.

- Content lists, in `src/sim/content/`: `items.ts` (guns, the Suit, Upgrades, supplies), `fabrication.ts`, `truck.ts` (Modules and Truck sizes), `research.ts`, `units.ts`, `loot.ts` (including Falling Wreckage), `team-size.ts`, `map.ts`, `balance.ts`. All numbers are placeholders unless marked settled.
- `docs/map.svg` is the map drawn. Run `npm run map` after changing `map.ts`.
- The scenario names in `scenarios/` read as a list of the rules.

Where to start reading: `src/sim/tick.ts` (the order everything happens in), `src/sim/world.ts` (all state), `src/sim/commands.ts` (everything a player can do) and `src/sim/match.ts` (the simulation's whole interface).

`npm run scenarios` plays situations through the real room and simulation and needs only Node 24. `npm run check` type-checks and needs `npm install` first. Add scenarios with each pass.

Assumptions not yet confirmed by the user:

- A Party that allows strangers waits up to 30 seconds for them.
- Nobody can join a match after it starts, except to reconnect.
- A Lock stops counting while its owner is disconnected. Its owner can unlock it at any time, but has to be the Operator to cancel the Job.
- The team's own shots and explosions don't hurt it (`friendlyFire` in `balance.ts`), though teammates still block bullets.
- Falling Wreckage hurts nothing when it lands, and everyone sees where it's coming down.
- Players start and respawn with 36 spare bullets as well as the pistol, or they'd run dry after one magazine.
- Shotgun shells and sniper rounds are their own kinds of ammunition. The sniper rifle's scope is built in.
- Aiming a gun with zoom extends how far you see, in that direction only.
- A shot at the Truck damages the Module at that spot, or the Truck where there is none. Explosions damage only the Truck.
- A Resupply Pack heals fully, fills the gun in your hands and adds two spare magazines for it.
- Robots carry only Salvage and Rocket Parts. Idle Combat Drones fire at enemies that come close.
- Gather mode only goes for Wreckage Observed right now; Hold sends idle armed Drones at enemies within 40 m.
- The Hauler and Gunship are stronger versions of the Robot and Combat Drone. Haulers count as Robots for the free-Robot rule.
- Drones cross the city 2 m above the tallest roof and come down to hover height (2.5 m) where they arrive. A Repair Drone sent to the Truck stops above it.
- Team size counts connected players, so it changes if someone drops out.
- Upgrades fit any gun with the matching slot. The 26-building map is an example made up to have something to work with.
- Deconstructing a Module refunds its full cost.
- If the Truck is destroyed on the same tick the Rocket would launch, the team loses.

Known limit: the ground is Mapped in 8 m squares, so a square crossed by a wall counts as seen from either side. Walls are exact. Clients draw the exact lit area themselves (ADR 0002).

Measured under heavy load (5 players shooting, 23 Units, many enemies): a tick takes about 2.4 ms on average and 8 to 10 ms at the 99th percentile, out of 33 ms. Ordering 20 Robots on the same tick can take 40 to 100 ms, because each finds its route at once. Spread those over several ticks in pass 6.

## Open questions

9. Settled: Falling Wreckage keeps Salvage coming.
10. Should Falling Wreckage hurt what it lands on?

Still open from the interview:

1. Settled: another player can drive while the Operator is in Scanner Mode.
2. Settled: Modules have their own health, and cancelling an Expansion refunds it.
3. After an aborted Launch Countdown, how does it restart?
4. "Raw metal" versus "Metal Ingots": what's the right word? Is it raw in Wreckage and becomes Ingots, or the same thing?
5. Settled for now as Gear.
6. A term for the back of the Truck.
7. Settled: the Truck Inventory is the Built-in Hold plus every Cargo Hold.
8. Rocket Parts: which, how many, and where (deferred by the user).

Later rounds: tuning Research costs, Drones and Repair Drones, light vehicles, Unit control details, and enemy design (its own round).

## After the interview

Once the frontier is empty and the user confirms a shared understanding, turn the build order into an implementation plan, starting with the engine-free simulation and server. Consider an ADR for the city's geometry model, and one if vision moves to 2D sight-line shapes, if those choices turn out to be costly to reverse.

## Architecture

The simulation, the map format and the network protocol are shared TypeScript packages. Clients only draw what they receive.

```
Browser client (Babylon.js)              Node server (one room per match)
├─ Views: first-person, Drive,           ├─ Engine-free simulation (fixed tick, ~20–30 Hz)
│  Scanner, Field Map, Truck interior    │  ├─ Movement and collision (capsules vs boxes)
├─ Input → server                        │  ├─ Vision: Observed set and Mapped panels
├─ Movement prediction                   │  ├─ Pathfinding and unit AI (Robots, enemies)
└─ Draws vision light on the GPU         │  ├─ Truck: vehicle, Module grid, Expansion
                                         │  ├─ Items, inventories, Fabrication queue
        ◄── WebSocket snapshots ──       │  └─ Match state (Deploy, Countdown, launch)
            filtered by vision           └─ Sends each client only what it may know
```

## Systems to build

The step number in brackets is the build-order step that first needs each system. "MVP" means steps 1–4.

**Shared foundation**

- Map data format: buildings as boxes, terrain heightfield, Wreckage and loot spawns. [MVP]
- Geometry and spatial queries: ray casts, overlap tests, a spatial grid. [MVP]
- Entity model with IDs, components and a fixed-tick update loop. [MVP]
- Network protocol for inputs, snapshots and events. [MVP]

**Server**

- Rooms and lobby: shareable links, display names, joining, reconnecting. [MVP]
- Simulation tick and delta snapshots, filtered by what the team can see. [MVP]
- Player movement and collision against boxes and terrain. [MVP]
- Combat: hitscan and projectiles, splash damage, health and death. [MVP]
- Respawning and Corpses. [1]
- Truck driving physics on uneven terrain. [2]
- Cab seats, entering and leaving, Drive and Scanner Modes, Cab invulnerability. [2]
- Vision: sight-line shapes, the Observed set, Mapped panels and tiles (ADR 0002). [3]
- Pathfinding for ground Units, enemies and the Truck. [MVP]
- Unit orders: move, gather, carry, drop, idle, selection groups. [4]
- The Robot gathering loop. [4]
- Enemy AI: one type first, then more types and the pressure system. [1, then its own round]
- Items and inventories, including Cargo Holds and transfers. [5]
- The Module grid: placement, construction and deconstruction, refunds, destroyed Modules. [5]
- The Fabrication queue, recipes and Build Requests. [5]
- Auto Turrets and Manned Turrets. [5]
- Loot spawning: Wreckage, Rare Metals, Rocket Parts, rare weapons and Suit Upgrades. [4–6]
- Match flow: Deploy, the Rocket Hull, installing Rocket Parts, the Launch Countdown and aborts, boarding, liftoff, Defeat, the end screen. [6]
- Research and the tech tree. [7]
- Truck Expansion, including a walk-in interior while the Truck moves. [7]
- Drones: flight, vision from the air, combat, repair. [8]

**Client**

- Rendering of the city, players, Units, enemies and the Truck. [MVP]
- Input and cameras: first-person, third-person driving, RTS. [MVP]
- Prediction for your own movement and interpolation for everyone else's. [MVP]
- First-person heads-up display with health, ammo, waypoints, Pings and Silhouettes. [1–3]
- The Scanner view: Mapped and Observed shading, Vision Radius bubbles. [3]
- The RTS interface: box selection, orders, the ping wheel, unit panels. [4]
- The Field Map. [3–4]
- Operator management screens: Fabrication, Cargo Holds, Module placement, Research, Expansion. [5–7]
- Interaction prompts and chest-style inventory screens. [5]
- Rendering the Truck's interior and walking inside it. [7]
- Party chat, the lobby screen and the end screen. [MVP / 6]

**Supporting work**

- Content data files for items, Modules, recipes, enemies and Research. [5+]
- Authoring the static map. [MVP]
- Debug tools: vision and pathfinding overlays, spawn commands, simulated lag. [MVP]
- Hosting and deployment. [MVP]
- Audio. [later]

## Feasibility, risks and rough estimates

The idea is feasible. The MVP is a realistic hobby-scale project, mainly because a boxy, single-storey world lets collision, sight lines and pathfinding use cheap 2D geometry. Risks, hardest first:

1. A walk-in Truck that moves: players inside it need positions relative to the Truck, or client-side prediction makes them jitter.
2. Scanner lighting: many shadow-casting point lights in Babylon is expensive. 2D sight-line shapes from the boxy buildings could serve both the server's Observed checks and the client's drawing.
3. Writing physics from scratch: Truck handling and collision on the server.
4. Server load: fine for 5 players and dozens of Units, if pathfinding is spread across ticks.

Rough estimates for one developer comfortable with TypeScript, using AI coding help, with simple box art:

| Milestone | Full-time | Part-time (~10–15 h/week) |
|---|---|---|
| MVP (steps 1–4) | ~3–5 months | ~9–15 months |
| First complete match (steps 5–6) | ~6–10 months | ~1.5–2.5 years |
| Full vision (steps 7–8, enemies, polish) | ~1.5–2 years | several years |

Ways to get somewhere fun sooner: skip the walk-in interior at first, use 2D sight-line shapes for vision, keep one enemy type until the first complete match works, and treat the MVP as the point to decide whether the rest is worth it.

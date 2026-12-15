# How the game works today

These pages describe City Salvage **as it is built right now**, one system per page, in plain English. They are a semi-source of truth: they follow the code, not the design wishes, and are kept up to date with each change. When code and page disagree, the code wins and the page needs fixing.

Design decisions, the reasons behind them and open questions live in [HANDOFF.md](../../HANDOFF.md). The game's words are in [GLOSSARY.md](../../GLOSSARY.md), and these pages use them exactly. What's done and what's left overall is in [STATUS.md](../../STATUS.md).

Every number quoted here is a placeholder unless marked settled, and each page says which file it lives in.

## The pages

- [tick.md](tick.md): the order one step of the game runs in, and what feeds what.
- [match-flow.md](match-flow.md): Party, Ready, Match Queue, phases, Deploy, the Rocket, Launch Countdown, Extraction and Defeat.
- [map.md](map.md): the map (a city now; open ground for a big Truck is planned), buildings, doorways, hills, moving and bumping into things, sight lines and finding a way.
- [players.md](players.md): Ground Players moving, jumping, going Downed and being revived, dying, their Corpse, respawning, Pings and chat.
- [weapons-and-combat.md](weapons-and-combat.md): the six guns, the two sides, firing, reloading, gun Upgrades, Resupply Packs, explosions, friendly fire and noise.
- [suit.md](suit.md): Ground Players' Suits and their Upgrades.
- [truck.md](truck.md): driving, the Cab, Drive and Scanner Mode, Modules, Truck Expansion, turrets, health and repairs.
- [truck-autonomy.md](truck-autonomy.md): Truck Standing Orders with an empty Cab.
- [queues-and-fabrication.md](queues-and-fabrication.md): the three Queues, Jobs, Locks, Build Requests, recipes, paying and refunds.
- [tech-tree.md](tech-tree.md): Research, and what each step unlocks.
- [items-and-inventory.md](items-and-inventory.md): items, space, backpacks, the Truck Inventory, moving, dropping and picking things up.
- [loot-and-wreckage.md](loot-and-wreckage.md): loot spots and tables, Wreckage, Falling Wreckage and where Rocket Parts appear.
- [units.md](units.md): Robots and Drones, and how they carry out orders.
- [vision.md](vision.md): Vision Radius, Observed and Mapped, Silhouettes and scopes.
- [stranded.md](stranded.md): the enemy: Stranded Crews, their roles, machines and Crash Sites, when they fight, Downed and revives, Shouts, and the endgame.
- [team-size.md](team-size.md): what changes with the number of players.
- [networking.md](networking.md): server rooms, messages, the client's screens, and what is still a stub.

## Known gaps between docs and code

Places where the code does something other than what the design documents say, or something worth a decision. Each needs a choice from the designers; until then the pages above describe what the code does.

- **Players left behind at Extraction.** GLOSSARY.md and HANDOFF.md say they die. The code just ends the match and lists those aboard as survivors.
- **Using Modules "by walking up to them".** Only Cargo Holds, Manned Turrets and Repair Kits check reach. Players in the Cab, at a turret or aboard the Rocket count as at the Truck, so they can use the Truck Inventory from there.
- **A stale Truck order.** An order the Operator gives while someone else is driving isn't cleared. If the Driver then leaves while the Operator stays in the passenger seat, the Truck resumes that old order.
- **Fitting an Upgrade into a filled slot** puts the old one in the backpack without checking for room. Removing an Upgrade does check.
- **Build Requests are not cleared** when the Operator starts the matching Job; the Operator has to dismiss them. Nothing checks that what's requested is unlocked.
- **A destroyed Cargo Hold.** HANDOFF.md once said a destroyed Module loses everything in it. In pass 5 the user described Cargo Hold contents spilling on the ground for the Stranded to pick up, and the code now does that. HANDOFF.md is updated; worth confirming in a playtest.
- **Sprinting.** STATUS.md and a scenario name mention it, but there is no sprint control.

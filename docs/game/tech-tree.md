# Tech tree (Research)

Research is how the team unlocks new guns, Suit Upgrades, Modules, Units and Truck sizes, and gets lasting boosts. The tree has three branches: **Armory** for Ground Players (thirteen steps, with the Chaingun added in pass 5), **Engineering** for the Truck and the Operator (twelve), and **Robotics** for Units (twelve). Agreed with the user on 15 Dec 2026 as the starting tree; every cost and number is a placeholder.

## How it works today

- Only the Operator starts Research. Each step is a Job in the Research Queue: paid for when queued, refunded in full if cancelled, and finished one at a time. The queue keeps going with nobody in the Cab.
- A step can need one or two earlier steps. A step that's earlier in the queue counts, so a whole branch can be queued at once. A step can't be cancelled while a later step in the queue needs it.
- Research doesn't carry over between matches.
- A step either **unlocks** things or gives a **boost**. Unlocks are written on the thing unlocked (as `needs`), so asking for a locked recipe, Module or Truck Expansion is refused with "Research … first".
- Boosts apply to the whole team at once, including Units and Gear that already exist. Several boosts to the same thing multiply.
- A boost to health (Reinforced Hull, Reinforced Chassis, Exosuit) also raises current health by the same share, so finishing it never leaves anything looking damaged.
- Mass Fabrication makes Fabrication and Construction cheaper, but not Research. Deconstructing a Module refunds today's discounted price, so building and scrapping never makes Salvage.
- Loot can still hand out things the team hasn't researched, for example a Sniper Rifle or Heavy Plating from a rare loot spot.

## Costs

From [research.ts](../../src/sim/content/research.ts).

| Tier | Cost | Time |
|---|---|---|
| 1 | 50 Metal Ingots | 25 s |
| 2 | 100 Metal Ingots, 15 Rare Metals | 45 s |
| 3 | 180 Metal Ingots, 35 Rare Metals | 75 s |

Efficient Research makes every step 25% quicker.

## Armory (Ground Players)

| Step | Tier | Needs | What it does |
|---|---|---|---|
| Field Rifles | 1 | none | Unlocks the Assault Rifle and Shotgun |
| Gun Upgrades | 1 | none | Unlocks the Extended Magazine, Scope and Silencer |
| Suit Plating I | 1 | none | Unlocks Light Plating |
| Marksman | 2 | Field Rifles | Unlocks the Sniper Rifle |
| Suit Servos | 2 | Suit Plating I | Unlocks Servos |
| Suit Sensors | 2 | Gun Upgrades | Unlocks Sensors |
| Field Medicine | 2 | Suit Plating I | Unlocks Life Support |
| Heavy Weapons | 3 | Marksman | Unlocks the Rocket Launcher and Rockets |
| Suit Plating II | 2 | Suit Plating I | Unlocks Heavy Plating |
| Gun Upgrades II | 2 | Gun Upgrades | Unlocks the Drum Magazine and Long Scope |
| Quick Hands | 2 | Field Rifles | Boost: every gun reloads 25% faster |
| Chaingun | 3 | Suit Plating II | Unlocks the Chaingun, the Heavy's belt-fed gun |
| Exosuit | 3 | Suit Servos, Suit Plating II | Boost: players have 50% more health (150 instead of 100) |

What each Suit Upgrade does is in [suit.md](suit.md).

## Engineering (the Truck and the Operator)

| Step | Tier | Needs | What it does |
|---|---|---|---|
| Efficient Fabrication | 1 | none | Boost: Fabrication is 25% faster |
| Efficient Research | 1 | none | Boost: Research is 25% faster |
| Turret Mounts | 1 | none | Unlocks the Turret Mount Module and the Manned Turret |
| Auto Turrets | 2 | Turret Mounts | Unlocks the Auto Turret |
| Truck Expansion I | 2 | none | Unlocks the first Truck Expansion |
| Rapid Construction | 2 | Truck Expansion I | Boost: Construction and Truck Expansion are 30% faster |
| Reinforced Hull | 2 | Truck Expansion I | Boost: the Truck has 50% more health |
| Large Cargo Hold | 2 | Truck Expansion I | Unlocks the Large Cargo Hold (two Module Slots long, three times a Cargo Hold's room) |
| Turret Calibration | 2 | Auto Turrets | Boost: turrets do 25% more damage and reach 25% further |
| Truck Expansion II | 3 | Truck Expansion I | Unlocks the second Truck Expansion: big enough to walk inside |
| Mass Fabrication | 3 | Efficient Fabrication, Rapid Construction | Boost: Fabrication and Construction cost 20% less |
| Rocket Engineering | 3 | Truck Expansion I | Unlocks the Launch Pad |

## Robotics (Units)

| Step | Tier | Needs | What it does |
|---|---|---|---|
| Cargo Racks | 1 | none | Boost: Robots and Haulers carry 50% more |
| Cutting Tools | 1 | none | Boost: Robots and Haulers break down Wreckage 50% faster |
| Drones | 2 | none | Unlocks the Scout Drone |
| Repair Drones | 2 | Drones | Unlocks the Repair Drone |
| Combat Drones | 2 | Drones | Unlocks the Combat Drone |
| Reinforced Chassis | 2 | Cargo Racks | Boost: every Unit has 50% more health |
| Hauler | 2 | Cargo Racks | Unlocks the Hauler: a slower, tougher Robot that carries three times as much |
| Drone Optics | 2 | Drones | Boost: Drones' Vision Radius is 30% larger |
| Overclocked Motors | 2 | Cutting Tools | Boost: every Unit moves 25% faster |
| Drone Weapons | 3 | Combat Drones | Boost: Combat Drones and Gunships do 50% more damage |
| Gunship | 3 | Drone Weapons | Unlocks the Gunship: a heavy Combat Drone |
| Field Repair | 3 | Repair Drones, Reinforced Chassis | Repair Drones also fix damaged Units near the Truck once the Truck is whole |

## What's free from the start

No Research is needed for the pistol, bullets, shotgun shells, sniper rounds, turret ammo, Resupply Packs, Repair Kits, Robots, the Fabricator and the Cargo Hold.

## Not built yet

- No screen shows the tree: the Operator's management panels come in pass 6.
- Build Requests can ask for something still locked; nothing stops or flags it.
- All costs, times and boost sizes are guesses until playtests.

## Where it lives

- The tree: [research.ts](../../src/sim/content/research.ts). What each step unlocks: `needs` in [fabrication.ts](../../src/sim/content/fabrication.ts) and [truck.ts](../../src/sim/content/truck.ts).
- Working out boosts: [boosts.ts](../../src/sim/boosts.ts).
- Queueing and finishing Research: [queues.ts](../../src/sim/systems/queues.ts).
- Scenarios: the "Tech tree" group in [tech.ts](../../scenarios/tech.ts).

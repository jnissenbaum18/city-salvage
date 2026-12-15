# The Truck

The Truck is the team's mobile home base, and losing it means Defeat. Its Cab has a driver's seat and a passenger seat, and whoever sits there decides who is the Operator. It is driven by hand in Drive Mode, or ordered around from Scanner Mode when the driver's seat is empty. It carries Modules in a three-dimensional grid of Module Slots, grows through Truck Expansion, and stores items in its Built-in Hold and Cargo Holds. Turret Mounts carry Auto Turrets and Manned Turrets that feed themselves from the Truck Inventory.

## How it works today

### The Cab and its seats

- A Ground Player within reach of the Truck can take a free seat. Nobody can be forced out of a seat.
- **Who is who** follows from who sits where:
  - Driver's seat only: that player drives, and is the Operator in **Drive Mode**.
  - Passenger seat only: that player is the Operator in **Scanner Mode**.
  - Both: the passenger is the Operator, and the other player is the Driver.
- Switching seats (if the other one is free) is how the Operator changes between Drive Mode and Scanner Mode.
- Leaving is instant. The player steps out beside the Truck.
- Players in the Cab can't be hurt.

### Driving

- The Driver's controls are throttle (forwards and backwards) and steering. The Truck speeds up and slows down gradually, and turns more slowly at low speed, so it can't spin on the spot when driven by hand.
- It slides along walls, and scraping along one slows it to the speed it actually manages.
- The bigger the Truck, the wider it is, so a fully grown one no longer fits down the alleys.

### Ordering the Truck

- The Operator in Scanner Mode can order the Truck to a place, or cancel the order. The order is refused if the Truck can't get there. Only during the field phase.
- An ordered Truck drives itself along the route at half its top speed. It turns on the spot if it has to, slows for corners and stops at the end.
- Sitting in the driver's seat takes over from any order and clears it. The Operator leaving the Cab also clears it.
- With someone in the Cab but nobody driving and no order being followed, the Truck slowly coasts to a stop.
- **Empty Cab.** With nobody in the Cab, the Truck follows its Standing Order (hold, gather or patrol), driving itself exactly as an ordered Truck does. Anyone sitting down takes over at once and the Truck stops where it is. The Operator sets the Standing Order from Scanner Mode. Detail in [truck-autonomy.md](truck-autonomy.md).
- The Truck can't move at all once Deployed, or while a Truck Expansion is being built.

### The back of the Truck

Behind the Cab, the Module grid is a box with solid sides and a roof, open only at the rear end. Players can walk around inside it, among the Modules.

- **Solid and open.** The Cab is solid. Every built Module (and one being built or deconstructed) fills its slots solidly. A Module still waiting in the Queue isn't there yet. Every empty slot is open space.
- **Where you can stand.** Anywhere two slots, one above the other, are both empty: 2 m of headroom on the floor of the back, 1 m off the ground. This works at any Truck size; the starting Truck has an empty column beside its Fabricator.
- **Who.** Players, and the Stranded too: they walk in the same way to get at someone inside (see [stranded.md](stranded.md)). Nobody but the team can take from the Truck Inventory.
- **Getting in.** Walk into the open rear end, from up to 1 m behind it, with room just inside. The sides can't be walked through.
- **Inside.** Players slide along Modules and the walls, and walk right up to them. They keep their spot in the Truck as it drives and turns, so they are carried along safely. They are still on foot in every other way: they can shoot, reload, use items, and be hurt.
- **Getting out.** Only by walking out the open rear end, onto the ground just behind it (or beside the Truck if a wall is in the way).
- **A Module built where someone stands** moves them to the nearest free spot inside, or out the back if there is none.
- Items dropped inside land on the ground under the Truck.

### Bumping

Nothing can stand inside the Truck's outline, except players and the Stranded in its back. Players, Robots, Drones and the Stranded are pushed aside without harm. Everything but players is pushed slightly to one side, so one walking straight at the Truck goes round it. Something lying under a parked Truck can still be reached from beside it.

### Modules and Module Slots

- The Truck starts with a grid of 2 × 2 × 3 Module Slots and a working Fabricator in one corner.
- Each Module fills a box of slots of its own size. The Operator chooses where; it must fit inside the grid and not overlap another Module, including ones still waiting to be built. Turret Mounts, the Large Cargo Hold and the Launch Pad need Research first (see [tech-tree.md](tech-tree.md)).
- Research can make Construction faster and cheaper (see [queues-and-fabrication.md](queues-and-fabrication.md)).
- Building, deconstructing and Truck Expansion all go through the Construction Queue (see [queues-and-fabrication.md](queues-and-fabrication.md)). A Module waiting its turn keeps its slots reserved.
- Players use a Module by walking up to it. A Module being deconstructed stops working at once.
- **Deconstructing** is free, takes half the build time, and needs the Module empty. The Module's build cost at today's price comes back to the Truck Inventory (so with Mass Fabrication researched, the discounted price). A turret on a deconstructed Turret Mount is lost.

### Truck Expansion

Each Expansion moves the Truck to the next size, with more Module Slots. Each one needs its own Research first. Only one can be queued at a time, and only during the field phase. From the moment it starts until it finishes, the Truck can't move and the team can't Deploy. Cancelling it refunds it in full.

### Built-in Hold and Cargo Holds

The Built-in Hold is part of the Truck and lasts as long as it does. Each working Cargo Hold adds more room. There are two sizes: the Cargo Hold and the Large Cargo Hold; any Module that stores items counts as a Cargo Hold. Together they are the Truck Inventory. See [items-and-inventory.md](items-and-inventory.md).

### Turret Mounts and turrets

- A turret is Fabricated straight onto the first empty working Turret Mount. If there is none, the Job waits at the front of the Fabrication Queue until there is.
- **Auto Turret.** Fires by itself at the nearest enemy the team Observes, in range and with a clear shot.
- **Manned Turret.** A Ground Player within reach mounts it, if nobody else is on it, and fires where they aim. They can be hurt there. If the Mount is destroyed or removed, they are put on foot beside the Truck.
- Research can raise turret damage and range (see [tech-tree.md](tech-tree.md)).
- Both feed themselves: each shot uses one Turret Ammo from anywhere in the Truck Inventory. With none left, they don't fire. They fire from the Truck's roof above their Mount, and their shots never hit the Truck itself.

### Health and repairs

- The Truck, the Deployed Launch Pad and the Rocket share one health bar. At zero, the match ends in Defeat. Research can raise its most health; when it does, current health goes up by the same share at once.
- Each Module has its own health. A destroyed Module is gone, with everything it cost, finished or not. Everything that was in a destroyed Cargo Hold spills on the ground beside the Truck, where anyone can pick it up, the Stranded included.
- Shots follow the Truck's real shape: the Cab, the floor, the sides and roof, and each Module. A bullet hits the Module at the spot it strikes, or the Truck where there's none. It passes through empty slots, so someone in the back can shoot out the open end, and be shot through it. Explosions only damage the Truck.
- **Repair Kit.** A Ground Player within reach uses one up to repair the Truck or one built Module. It is refused if that thing isn't damaged. Repair Drones also repair the Truck (see [units.md](units.md)).

## Numbers

| What | Value | Where |
|---|---|---|
| Truck health | 5000, before Research | [balance.ts](../../src/sim/content/balance.ts) |
| Ordered and Standing Order driving speed | half the top speed | truck.ts (system) |
| Top speed / acceleration / coasting braking | 14 m/s / 5 / 3 | balance.ts |
| Repair Kit heals | Truck 500, Module 250 | balance.ts |
| Vision Radius | 40 m | balance.ts |

From [truck.ts](../../src/sim/content/truck.ts):

| Module | Slots (w × h × l) | Health | Cost | Build time |
|---|---|---|---|---|
| Fabricator | 1 × 1 × 1 | 500 | 100 Metal Ingots | 30 s |
| Cargo Hold (holds 500) | 1 × 1 × 1 | 500 | 60 Metal Ingots | 20 s |
| Large Cargo Hold (holds 1500) | 1 × 1 × 2 | 800 | 150 Metal Ingots, 10 Rare Metals | 40 s |
| Turret Mount | 1 × 1 × 1 | 400 | 50 Metal Ingots | 20 s |
| Launch Pad | 2 × 1 × 2 | 800 | 200 Metal Ingots, 30 Rare Metals | 60 s |

| Truck size | Module Slots | Expansion cost | Time |
|---|---|---|---|
| Starting | 2 × 2 × 3 | | |
| 1st Expansion | 3 × 2 × 4 | 150 Metal Ingots | 60 s |
| 2nd Expansion | 3 × 3 × 6 | 300 Metal Ingots, 30 Rare Metals | 90 s |

Module Slots are 1.4 m wide and long and 1 m high; the floor of the back is 1 m up; the Cab sticks out 1.4 m in front of the grid. These are in [truck-back.ts](../../src/sim/systems/truck-back.ts).

Turrets: Auto 10 damage, 45 m, 5 shots/s; Manned 20 damage, 90 m, 5 shots/s, before Research. Built-in Hold holds 150. Both in truck.ts. Which Research each Module and Expansion needs: [tech-tree.md](tech-tree.md).

## Not built yet

- Light vehicles such as motorcycles (later).
- Drawing Drive Mode and the Module screens (pass 6). Scanner Mode is drawn, with Move the Truck, Stop the Truck and the Standing Order on its command bar.
- OPEN 6: a term for the back of the Truck.
- Drawing the inside, and turning the player's view as the Truck turns under them (pass 6).

## Where it lives

- [truck.ts](../../src/sim/systems/truck.ts): driving, orders, bumping, where Modules are on the Truck.
- [truck-back.ts](../../src/sim/systems/truck-back.ts): the back of the Truck: walking in, about and out, carrying riders, and where shots hit.
- [cab.ts](../../src/sim/systems/cab.ts): seats, Operator and Driver.
- [autopilot.ts](../../src/sim/systems/autopilot.ts): the Standing Order with an empty Cab.
- [boosts.ts](../../src/sim/boosts.ts): what Research has improved, including the Truck's most health.
- [repair.ts](../../src/sim/systems/repair.ts): damage and Repair Kits.
- [queues.ts](../../src/sim/systems/queues.ts): building, deconstructing and Expansion.
- [combat.ts](../../src/sim/systems/combat.ts): turrets firing.
- [units.ts](../../src/sim/systems/units.ts): the Truck order command.
- [truck.ts (content)](../../src/sim/content/truck.ts): Modules, sizes, turrets, the Built-in Hold.

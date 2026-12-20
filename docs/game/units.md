# Units: Robots and Drones

Units are the team's machines, commanded by the Operator from Scanner Mode. **Robots** walk the streets, break Wreckage down into Salvage and carry it to the Truck by themselves, like workers in an RTS, and also fetch Rocket Parts; the **Hauler** is a slow, tough Robot that carries three times as much. **Drones** fly: Scout Drones see, Combat Drones and the heavier Gunship fight, and Repair Drones mend the Truck with Salvage. Research makes Units better across the board. Drones cross the city above the rooftops and come down to go indoors through doorways. Units keep following their last order with nobody in the Cab. The kinds of Unit are a list in content/units.ts and may grow.

## How it works today

### Giving orders

- Only the Operator in Scanner Mode can give orders.
- Every Unit can be told to **move** somewhere or to **stop**. Other orders depend on the kind (table below).
- Ordering a group gives the order only to the Units that can do it, so the Operator can select everything and tell it to gather: only the Robots go. If none can, the order is refused.
- A Unit can only be sent to something the team currently Observes. Gathering needs Wreckage, attacking needs one of the Stranded or anything of theirs (a person, machine, Sentry or Barricade), and fetching needs a pile on the ground with Salvage or a Rocket Part in it.
- A new order replaces the old one at once.
- With nobody in the Cab, the Truck's Standing Order can also give idle Units orders: idle Robots and Haulers to gather, idle Combat Drones and Gunships to attack. See [truck-autonomy.md](truck-autonomy.md).

### Robots and Haulers

Everything here applies to Haulers too: they are Robots in every rule, including the free Robot.


- **Gather.** The Robot walks to the Wreckage and breaks off one piece of Salvage at a time. When it is full, or the Wreckage is used up, it takes its load to the Truck and unloads. Then it goes back for more, until the Wreckage is gone. Then it waits beside the Truck for new orders.
- **Fetch.** The same loop for a pile on the ground, but it picks up as much as it can carry at once. Robots only carry Salvage and Rocket Parts. Guns and supplies are left for players. A Rocket Part is big, so a Robot carries one at a time.
- **Waiting for room.** If the Truck has no room, the Robot waits beside it, holding what didn't fit. As soon as there is room, it unloads and carries on by itself.
- **Drop.** The Robot puts down everything it carries where it stands, then waits.
- Robots follow the Truck if it moves, and can reach something under a parked Truck.
- If a Robot can't find a way, it gives up and waits.
- A destroyed Robot drops everything it was carrying.
- **Free Robot.** If the team has no Robots or Haulers and can't make a Robot (no working Fabricator, or no Robot in the Fabrication Queue and not enough Salvage in the Truck to pay for one), a free Robot appears beside the Truck after 30 seconds. If either changes before then, the wait starts over.

### Drones

- **Flying.** Drones cross the city 2 m above the tallest roof in a straight line, then come down to hover height (2.5 m above the ground) where they arrive. They don't bump into anything: every leg of a route is checked clear of walls and roofs.
- **Going indoors.** If the destination is inside a building, a Drone flies over to the last open-sky spot on the ground route to it, comes down outside, and flies low through the doorway. Leaving a building works the other way round. If the whole trip is under cover, it stays low.
- **Seeing.** Roofs block a Drone's sight. To see inside a building it must look in through a doorway or fly in. See [vision.md](vision.md).
- **Scout Drone.** Moves and sees, with a large Vision Radius. No other orders.
- **Combat Drone and Gunship.** Told to attack one of the Stranded, it closes in until it has a clear shot within most of its range, then fires. If the team stops Observing it, or it goes Downed, the Drone stops and waits: finishing the Downed is up to the players. When idle, it fires at the nearest Observed Stranded person, machine or Sentry in range (not Barricades, nor the Downed), like an Auto Turret.
- **Repair Drone.** Told to repair the Truck, it flies over the Truck and stays there. Each second, while the Truck is damaged, it spends Metal Ingots from the Truck Inventory to repair it. Once the Field Repair Research is done, a Repair Drone whose Truck is at full health instead repairs the most damaged Unit within 10 m of the Truck's edge, at the same price. It stays until given another order.

### The Stranded's machines

Each Stranded Crew still has a few Drones and Robots from its lost Truck. They're the same kinds as the team's, with the same health, speed and guns, and they move, haul and fire by the same rules. But they belong to the Crew: the Operator can't order them, Research doesn't improve them, they don't help the team see, and the team only sees them while it Observes them. A Crew can repair them but never replace them. What they do is in [stranded.md](stranded.md).

### Research boosts

Research can raise how much Robots carry, how fast they strip Wreckage, every Unit's health and speed, Drones' Vision Radius and armed Drones' damage. Extra health counts at once for Units already built. Which steps do what: [tech-tree.md](tech-tree.md).

### Getting about

- Routes are found when an order is given. A moving target gets a new route at most once a second, and every route is checked again every five seconds.
- The Truck pushes Units aside without harm (Drones keep their height).

## Numbers

From [units.ts](../../src/sim/content/units.ts), placeholders, before Research:

| Unit | Health | Speed | Vision Radius | Carries | Orders besides move and stop |
|---|---|---|---|---|---|
| Robot | 100 | 4 m/s | 20 m | 20 space | gather, fetch, drop |
| Scout Drone | 40 | 10 m/s | 40 m | none | none |
| Combat Drone | 120 | 8 m/s | 30 m | none | attack |
| Repair Drone | 60 | 6 m/s | 15 m | none | repair the Truck |
| Hauler | 250 | 3 m/s | 20 m | 60 space | gather, fetch, drop |
| Gunship | 300 | 6 m/s | 30 m | none | attack |

| Work | Value |
|---|---|
| Robot breaks off | 2 Salvage a second |
| Combat Drone gun | 10 damage, 25 m, 3 shots a second |
| Gunship gun | 25 damage, 35 m, 3 shots a second |
| Repair Drone | 20 health a second, for 1 Metal Ingot a second; Units within 10 m with Field Repair |
| Hover height | 2.5 m |

Starting Robots (5) and the free Robot wait (30 s) are in [balance.ts](../../src/sim/content/balance.ts). Cruising 2 m above the roofs is in [flight.ts](../../src/sim/city/flight.ts). Costs are in [queues-and-fabrication.md](queues-and-fabrication.md).

## Not built yet

- Numbered selection groups (Ctrl and a number). Selecting, box selecting and one-click orders are built in Scanner Mode.
- Spreading route-finding over several ticks when many Units are ordered at once (pass 6).

## Where it lives

- [units.ts](../../src/sim/systems/units.ts): orders, the Robot loop, Drones, Field Repair, the free Robot.
- [boosts.ts](../../src/sim/boosts.ts): what Research has improved.
- [flight.ts](../../src/sim/city/flight.ts): Drone routes.
- [paths.ts](../../src/sim/city/paths.ts): ground routes.
- [units.ts (content)](../../src/sim/content/units.ts): the kinds of Unit and their numbers.

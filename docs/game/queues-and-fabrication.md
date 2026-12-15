# Queues and Fabrication

The Operator spends Salvage through three Queues: **Fabrication** (items, turrets and Units, made at the Fabricator), **Construction** (building and deconstructing Modules, and Truck Expansion) and **Research**. Each Queue works on one Job at a time, in order, side by side with the other two, and keeps going with nobody in the Cab. Every Job is paid for in full when it is added and refunded in full if cancelled. A player can Lock a Job they queued so later Operators can't cancel it. Ground Players ask for things through Build Requests.

## How it works today

### Adding a Job

- Only the Operator can add Jobs.
- The cost is taken from the Truck Inventory at once. If there isn't enough Salvage in the Truck, the Job is refused. Salvage in backpacks doesn't count.
- A recipe, Module or Truck Expansion that needs Research is refused until that Research is done.
- **Research** can be queued when every step it needs is done or is earlier in the Research Queue, so a whole branch can be queued at once. The same Research can't be queued twice or redone.
- **Modules** must fit in a free place in the Truck (see [truck.md](truck.md)). Deconstruction is free. Only one Truck Expansion can be queued at a time.

### Research boosts

Some Research steps improve things for the whole team instead of (or as well as) unlocking them. For the Queues:
- **Speed.** Separate boosts make the Fabrication, Construction and Research Queues work faster. A Job's time is fixed when it's queued, but a faster Queue gets through more of it each tick, so Jobs already waiting speed up too.
- **Cost.** Mass Fabrication makes Fabrication and Construction Jobs (including Truck Expansion) cheaper, rounded up. Research costs the same. Deconstructing a Module refunds today's discounted price, never more, so building and scrapping can't make Salvage.
- A cancelled Job always refunds exactly what was paid for it.

Which steps do what is in [tech-tree.md](tech-tree.md).

### Working through a Queue

- Only the front Job of each Queue makes progress, one tick at a time.
- **Fabrication** only runs while there is a working Fabricator. Without one it pauses. More Fabricators don't make it faster.
- **When a Job finishes:**
  - Items go into the Truck Inventory. If the whole batch doesn't fit, the Job waits, finished, at the front of the Queue, holding up everything behind it, until there is room.
  - Turrets go onto an empty Turret Mount, or wait the same way until there is one.
  - Units appear beside the Truck.
  - Modules start working. Truck Expansion makes the Truck bigger.
  - Research is added to what the team knows. If it raises the most health of the Truck, Units or players, their current health goes up by the same share at once.
- Construction marks a Module as being built (or deconstructed) when its Job reaches the front.

### Cancelling and refunds

- The Operator can cancel any Job in any Queue, waiting or under way, for a full refund into the Truck Inventory. Anything that doesn't fit is left on the ground beside the Truck.
- Cancelling a Module's construction frees its slots. Cancelling a deconstruction puts the Module back to work.
- Research that something later in the Research Queue needs can't be cancelled.
- A destroyed Module loses everything paid for it, finished or not, and its Jobs are removed with no refund.

### Locks

- A player can Lock or unlock a Job they queued, at any time, even after they stop being the Operator.
- While a Job is Locked, only the player who queued it can cancel it, and they have to be the Operator to do so.
- A Lock doesn't count while its owner is disconnected, so a Queue can never be stuck for good.

### Build Requests

- Any player can ask the Operator for a particular Fabrication or Research. Each player can have up to five waiting.
- The Operator sees them and can dismiss them. Starting the Job doesn't remove the request; the Operator dismisses it.
- A request is only a message: it doesn't pay for or start anything.

## Numbers

From [fabrication.ts](../../src/sim/content/fabrication.ts), all placeholders. Which Research unlocks each recipe: see [tech-tree.md](tech-tree.md).

| Recipe | Makes | Cost | Time |
|---|---|---|---|
| Pistol / Assault Rifle / Shotgun | 1 gun | 10 / 40 / 40 Metal Ingots | 5 / 15 / 15 s |
| Sniper Rifle | 1 | 60 Metal Ingots, 5 Rare Metals | 25 s |
| Rocket Launcher | 1 | 60 Metal Ingots, 10 Rare Metals | 30 s |
| Bullets / Shells / Sniper Rounds | 60 / 24 / 15 | 5 / 8 / 10 Metal Ingots | 5 s |
| Rockets | 3 | 15 Metal Ingots | 10 s |
| Turret Ammo | 200 | 10 Metal Ingots | 5 s |
| Resupply Pack / Repair Kit | 1 | 15 / 20 Metal Ingots | 10 s |
| Extended Magazine, Scope, Silencer | 1 | 10 to 15 Metal Ingots, up to 2 Rare Metals | 10 s |
| Drum Magazine / Long Scope | 1 | 25+3 / 20+5 (Metal Ingots + Rare Metals) | 15 s |
| Auto Turret / Manned Turret | onto a Turret Mount | 80 + 5 Rare / 60 Metal Ingots | 30 / 20 s |
| Robot / Hauler | 1 | 50 / 120+10 | 20 / 35 s |
| Scout / Combat / Repair Drone | 1 | 40+5 / 80+15 / 60+10 (Metal Ingots + Rare Metals) | 20 / 40 / 30 s |
| Gunship | 1 | 200+40 | 60 s |

Prices are before Mass Fabrication. Suit Upgrade recipes are in [suit.md](suit.md). Module and Expansion costs are in [truck.md](truck.md). Research costs are in [tech-tree.md](tech-tree.md). Most Build Requests waiting per player: 5, in [queues.ts](../../src/sim/systems/queues.ts).

## Not built yet

- The Operator's screens for the Queues, Locks and Build Requests (pass 6).

## Where it lives

- [queues.ts](../../src/sim/systems/queues.ts): the three Queues, Locks, cancelling, Build Requests and where Modules fit.
- [items.ts](../../src/sim/systems/items.ts): paying from and refunding to the Truck Inventory.
- [fabrication.ts](../../src/sim/content/fabrication.ts): recipes.
- [research.ts](../../src/sim/content/research.ts): Research.
- [boosts.ts](../../src/sim/boosts.ts): what Research has improved.
- [truck.ts (content)](../../src/sim/content/truck.ts): Modules and Truck sizes.

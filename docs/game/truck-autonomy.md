# Truck autonomy: Standing Orders

When nobody is in the Cab, the Truck follows its **Standing Order**: Hold, Gather or Patrol. The Operator picks it from Scanner Mode. It keeps the team's base useful when everyone is fighting on foot. The Truck itself is exactly as capable as with a player aboard (same speed, same turrets, same health); only its decisions are simpler, like a short list of commands, so the Operator's seat still matters.

## How it works today

- **Who sets it:** the Operator, in Scanner Mode, while the Truck is in the field (not after Deploying). It stays set for the rest of the match until changed.
- **When it runs:** only while both Cab seats are empty. As soon as anyone sits in the Cab, they're in charge and the Truck stops where it is. When the Cab empties again, the Standing Order carries on.
- **Hold** (the default): the Truck stays put, as it always used to. Once a second, idle Combat Drones and Gunships are sent after the nearest enemy the team can see within 40 m of the Truck. Turrets fire as they always do.
- **Gather:** once a second, the Truck picks the nearest Wreckage that someone can see *right now*, within 150 m. It drives there, parks within 20 m, and sends every idle, empty-handed Robot and Hauler to break it down. When the Wreckage is used up, it picks the next. If nobody can see any Wreckage, it waits where it is.
- **Patrol:** the Operator gives two to eight points. The Truck drives to each in turn and starts the loop again. A patrol is refused if the Truck can't drive between the points, or with fewer than two.
- It drives exactly as when the Operator orders it from Scanner Mode: the same routes at the same speed (7 m/s, half of top speed), going round buildings and avoiding alleys it no longer fits.
- Turrets, health and everything else about the Truck work the same with or without a player aboard.
- Expanding the Truck and Deploying still keep it still, whatever the Standing Order.

## Where it falls short of a player

Only in its choices, never in what the Truck can do:

- Gather only goes for Wreckage someone can see at that moment, not anything Mapped earlier.
- It never starts Fabrication, Construction or Research, never orders Drones to scout, and never sends Units anywhere except Robots to the Wreckage it picked and armed Drones at nearby enemies.
- It only gives orders to idle Units, so it never overrides the Operator's earlier orders.

## Numbers

From `AUTOPILOT` in [balance.ts](../../src/sim/content/balance.ts).

| What | Value |
|---|---|
| Parks within | 20 m of the Wreckage |
| Furthest Wreckage it goes for | 150 m |
| Hold: how close enemies must be | 40 m from the Truck's edge |
| How often it decides | once a second |

## Not built yet

- No Scanner screen for setting a Standing Order or placing patrol points yet (pass 6).
- It doesn't run away when the Truck is badly damaged, and doesn't avoid enemies on its route.
- An AI that also does the Operator's other jobs (spending Salvage, Research) isn't planned yet. See issue #8 and the research note on the `research/rts-fps-hybrids` branch.

## Where it lives

- Deciding what to do: [autopilot.ts](../../src/sim/systems/autopilot.ts).
- Driving along the route: the `autopilot` mode in [truck.ts](../../src/sim/systems/truck.ts).
- Taking over when someone sits down: [cab.ts](../../src/sim/systems/cab.ts).
- Scenarios: the "Truck Standing Orders" group in [autopilot.ts](../../scenarios/autopilot.ts).

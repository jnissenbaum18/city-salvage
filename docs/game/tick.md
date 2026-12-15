# The tick

The whole game moves forward in small steps called ticks, 30 times a second. Each tick runs the same list of systems in the same fixed order. The order is a design decision: first players' commands are carried out, then everything moves, then fighting, then the economy, then the team's sight is worked out, and last the game checks whether the match is won or lost. Something that happens late in one tick is only noticed by earlier systems on the next tick.

## How it works today

**Before anything else**, the tick counter goes up and last tick's events (sounds, messages, deaths) are cleared.

1. **Commands.** Every command players sent since the last tick is handled in the order it arrived. Each is first checked against a single rule list: who may do it (anyone, alive, on foot, in the Cab, the Operator, the Operator in Scanner Mode, and so on) and in which phases. If allowed, the system that owns it carries it out. If not, only that player gets a message saying why. Commands from disconnected players are ignored.
2. **If the match has ended, stop here.** Chat still works on the end screen, but nothing else moves.
3. **Movement.**
   - The Truck's Standing Order, if nobody is in the Cab. Once a second it decides where the Truck should drive and which idle Units to send. See [truck-autonomy.md](truck-autonomy.md).
   - The Truck moves. Players standing in its back move with it, and anyone or anything bumped by it is pushed before they move.
   - Ground Players walk and jump, and Life Support heals those who have it. Downed players bleed, and revives finish. Reloads finish. Players holding the trigger fire now, and so do players at a Manned Turret. Shots land at once against wherever everyone is at that moment.
   - Robots and Drones carry out their orders (including armed Drones firing, Repair Drones repairing, and the free Robot check). The Stranded Crews' machines do their own work here too.
   - The Stranded. Six times a second each Crew looks around. Each Stranded hears this tick's gunfire, decides what keys to hold like a player, then walks, reloads and fires by the players' rules. Sentries fire. See [stranded.md](stranded.md).
4. **Fighting.** Rockets already in flight move and may explode. Auto Turrets pick a target and fire.
5. **Respawns.** Dead players whose timer has run out come back beside the Truck.
6. **Economy.**
   - The three Queues each move their front Job on by one tick's work, or more once Research has sped that Queue up.
   - The Rocket Hull finishes if its time is up.
   - Corpses past their time disappear (Rocket Parts in them are left on the ground).
   - Falling Wreckage lands, and a new piece starts falling when it's due.
7. **Vision.** What the team Observes and has Mapped is worked out again, but only every third tick (ten times a second). Between updates, everything uses the last result.
8. **Team.** Old Pings expire, and Pings on moving things follow them while they are Observed.
9. **Win or lose.** If the Truck's health is zero, the match ends in Defeat. This is checked before the Launch Countdown, so if the Truck dies on the very tick the Rocket would lift off, the team loses. Otherwise, if the Countdown has run out, the game checks who is aboard.

After the tick, the server builds each player's view of the world from the result. See [networking.md](networking.md).

## What feeds what

| Step | Feeds |
|---|---|
| Commands | Everything below: orders, seats, Jobs, items |
| Movement | Where everyone is when shots land and when sight is worked out |
| Fighting | Damage to the Stranded, Ground Players, Units, Modules and the Truck |
| Economy | New items, Units, Modules, Wreckage and loot |
| Vision | What Auto Turrets and armed Drones may fire at, what Units can be ordered to, which Wreckage a Standing Order goes for, what Pings follow, what each player is shown |
| Win or lose | The end of the match |

Because Vision comes late, a Unit order or Auto Turret on the next tick uses what the team saw at the end of this one (or up to three ticks earlier).

## Numbers

| What | Value | Where |
|---|---|---|
| Ticks a second | 30 | [basics.ts](../../src/sim/basics.ts) |
| Vision updates | every 3rd tick | [vision.ts](../../src/sim/systems/vision.ts) |

## Not built yet

- Measured with all four Crews and four players fighting one, a tick takes 0.5 ms on average and about 6 ms at worst, out of 33 ms. Under heavy load before the Stranded it took about 2.4 ms, but ordering 20 Robots at once can take 40 to 100 ms because each finds its route on the same tick. Spreading that over several ticks is left for pass 6 (HANDOFF.md).

## Where it lives

- [tick.ts](../../src/sim/tick.ts): the order itself.
- [autopilot.ts](../../src/sim/systems/autopilot.ts): the Standing Order step.
- [rules.ts](../../src/sim/rules.ts): who may use each command, and when.
- [commands.ts](../../src/sim/commands.ts): the complete list of what players can do.
- [match.ts](../../src/sim/match.ts): how the server feeds commands in and runs each tick.
- [events.ts](../../src/sim/events.ts): the events a tick can produce.

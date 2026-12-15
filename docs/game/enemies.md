# Enemies

There are no real enemies yet. Their design gets its own round with the designers in pass 5. What exists today is one placeholder kind of enemy and the connections every other system needs: enemies can be created, damaged and killed, the team can shoot them, turrets and armed Drones aim at them, and they only show while Observed. Nothing places them in the city, and they don't move, look, listen or attack.

## How it works today

- **One placeholder kind.** It has health, a speed and a damage value. Only health is used today.
- **Nothing spawns.** The start of a match calls the enemy setup, but it places nothing. Enemies only appear in test scenarios.
- **Created weaker for small teams.** Every enemy is created in one place, which scales its health by team size at that moment. Enemies already in the city keep their health if the team size changes later. See [team-size.md](team-size.md).
- **Taking damage.** Shots and explosions from the team hurt enemies. At zero health an enemy is removed. It drops nothing.
- **Being seen.** Enemies appear to players only while the team Observes them (see [vision.md](vision.md)).
- **Being shot at.** Auto Turrets and idle armed Drones (Combat Drones and Gunships) fire at the nearest Observed enemy with a clear shot. The Operator can send an armed Drone to attack one, and with an empty Cab the Truck's Hold order sends idle armed Drones after Observed enemies that come near the Truck (see [truck-autonomy.md](truck-autonomy.md)).
- **Hurting the team.** The damage rules already let an enemy's shot or explosion hurt players on foot or at a turret, Units, Modules and the Truck. Nothing fires those shots yet.
- **Bumping.** The Truck pushes enemies out of its way.
- **Hearing.** Every gunshot already produces a noise with a loudness, at the place it was fired. Silenced guns are quieter. Nothing listens yet.
- **Their turn in the tick** comes after players and Units move, and they will act on what was true the tick before. See [tick.md](tick.md).

## Numbers

From [units.ts](../../src/sim/content/units.ts): the placeholder has 60 health, speed 4 and damage 10. How many enemies and how tough, by team size, is in [team-size.ts](../../src/sim/content/team-size.ts).

## Not built yet (pass 5)

All of this is written down as plans in the code, waiting for the design round:

- What kinds of enemy there are.
- Where they wait: stationary groups placed at enemy spawn points (the map has none yet), scaled in number by team size.
- **Pressure:** hunters sent after the team so it has to keep moving, also scaled by team size.
- For each enemy: **look** (pick a target it has a sight line to, or head for the loudest recent noise), **move** (find a route, then walk it), **attack** (shoot from range, or a melee hit).
- Whether enemies drop loot.
- Some enemies stay put and some hunt the team (HANDOFF.md).

## Where it lives

- [enemies.ts](../../src/sim/systems/enemies.ts): creating, damaging and removing enemies, and the plans for pass 5.
- [units.ts (content)](../../src/sim/content/units.ts): the placeholder enemy.
- [combat.ts](../../src/sim/systems/combat.ts): damage, explosions, and finding the nearest enemy.
- [events.ts](../../src/sim/events.ts): the noise event.

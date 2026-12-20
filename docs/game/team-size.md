# Team size

A team can be one to five players, and a team of two should have as good a chance of winning as a team of four. One table sets what changes with the number of players. A team of four is the starting point, where everything is "as designed". Smaller teams respawn sooner and meet fewer, weaker enemies; a team of five meets more and tougher ones. Only playtest win rates can show whether the table is fair.

## How it works today

- **Who counts.** The number of players connected right now, from 1 to 5. If someone drops out, the team is treated as smaller until they come back.
- **Respawn wait.** Used when a player dies: the wait is set from the team size at that moment.
- **Enemy health.** Used when one of the Stranded is created: its health is multiplied by the row for the team size at that moment. The Stranded already in the city don't change if the team size changes.
- **How many enemies.** Used when each Crew is created at the start of the match: it has that share of its people, rounded, but always at least one of each role it has. A garrison of five meets a lone player with four, and a team of five with all five. See [stranded.md](stranded.md).
- Nothing else changes with team size: Salvage, loot, costs, the Truck and the Rocket are the same for every team.

## Numbers

From [team-size.ts](../../src/sim/content/team-size.ts), all guesses:

| Players | Enemies | Enemy health | Respawn wait |
|---|---|---|---|
| 1 | 0.4× | 0.8× | 10 s |
| 2 | 0.6× | 0.9× | 13 s |
| 3 | 0.8× | 1× | 16 s |
| 4 | 1× | 1× | 20 s |
| 5 | 1.2× | 1.1× | 24 s |

The most players in a team (5, settled) is in [balance.ts](../../src/sim/content/balance.ts).

## Not built yet

- Recording each match's outcome and team size, to check fairness from real win rates (pass 6).
- A single player acting only as Operator must be able to win (HANDOFF.md). Nothing checks this yet.

## Where it lives

- [team-size.ts](../../src/sim/content/team-size.ts): the table.
- [world.ts](../../src/sim/world.ts): how the current team size is counted.
- [players.ts](../../src/sim/systems/players.ts): respawn wait.
- [stranded.ts](../../src/sim/systems/stranded.ts): the Stranded's health and how many of each Crew there are.

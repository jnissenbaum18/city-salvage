# A match holds several teams, each with its own state

**Status: proposed.** Settled between James and Claude on 20 Dec 2026. It rests on the multi-team plan on issue #2, which Peter hasn't confirmed yet. With one team in play it changes nothing a player sees, so it can go ahead before then.

City Salvage starts as co-op: one team of up to five players against the Stranded. Later, several teams will share one map, each racing to launch its own Rocket before the deadline (see issue #2). Today the simulation is written for exactly one team. `World` keeps that team's state as top-level fields (`players`, `truck`, `rocket`, `queues`, `researched`, `knowledge`, `buildRequests`, `pings`, `freeRobotAt`), the match `Phase` and `Outcome` are single values, and `Side` is only `'team'` or `'stranded'`.

We group everything that belongs to one team into a `Team` record, and the `World` holds a map of them. For now every match has exactly one. Co-op plays as before, and several teams later means adding more records, not rewriting the rules.

## What belongs to a team, and what is shared

| A team's own | Shared by the whole match |
|---|---|
| its players and the Truck, which is its base | the city and its terrain |
| the Rocket, and where the team is in the match (field, deployed, countdown, or its result) | the Stranded Crews and their machines |
| the three Queues, Research done, Build Requests, Pings | Wreckage, Falling Wreckage and loose items |
| what the team knows: Mapped and Observed surfaces, and Silhouettes | the deadline (rolled once per match, the same for every team), the clock and the dice |
| its Units | |

Team-wide boosts from Research apply to that team only. A team's own deadline extensions (issue #2) are part of its record, and the shared deadline is the base they push back from.

`Side` becomes a team's id, or `'stranded'`. Units, Corpses and shots carry the team they belong to, instead of `crew: null` meaning "the team's own".

## Considered Options

- **One separate world per team:** rejected, because teams must share the map, the Wreckage and each other's bullets. Linking the worlds would mean rebuilding half of one world inside another.
- **Leave it until PvP is being built:** rejected, because every feature added meanwhile assumes there's one team. The change gets more expensive the longer it waits. It is cheaper to do it while the code is about 5,700 lines and `npm run scenarios` can catch mistakes.
- **Group the state into a `Team` now, with one team in play (chosen).**

## Consequences

- **Many call sites change.** Reads of `world.truck`, `world.queues` and the rest become reads of one team's record: about 240 places in `src/` and `scenarios/` at the time of writing.
- **Vision, views and the end of a match are per team.** Each team sees only what its own members see. A match ends at the deadline, and each team's result is extracted, cooked or defeated. Phase 1 still shows one team and one result.
- **The lobby is unchanged for now.** A Party still starts its own room with one team. Putting several Parties in one room is a later step, and needs its own decision about matchmaking.
- **A team's player count is its own.** Team-size scaling (`forTeamSize`) is worked out per team, so a team of two and a team of five in one match each get the scaling for their size.
- **Cost to the Stranded:** they stay a single shared side. They fight every team, and nothing about them changes.
- **Hidden information stays on the server.** The deadline's real length is never sent to a client, only the temperature each team is shown (ADR 0002).

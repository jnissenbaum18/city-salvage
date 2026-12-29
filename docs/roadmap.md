# Roadmap: the rewrite

**Outline agreed by James, 26 Dec 2026.** The game is rebuilt as a server-run TypeScript app, using `prototypes/hero-army-factory-2.html` as the reference for behavior, not for code. It gets playable early and grows to match the prototype.

## Architecture

```
src/
  sim/        rules only: no browser, network or drawing
    shared/   what the server, browser and AI all work out: placement, routes, prices
    content/  Units, buildings, talents, tuning
    systems/  movement, combat, vision, economy, factory, XP, monsters
    view.ts   the only place that decides what a team may know
  ai/         computer players: get a team view, send orders
  server/     lobby, rooms, reconnect, sends changes
  client/     top-down Canvas 2D, input, panels
scenarios/    every rule as a named, runnable test
```

- **State is per team** from the start ([ADR 0008](adr/0008-every-team-has-its-own-state.md)).
- **The server sends changes, not whole views** ([ADR 0009](adr/0009-the-server-sends-changes.md)). In a trial on three AI 5v5s, changes sent 10 times a second took 7–9 KB/s per player at the median and 39–44 at p99, against about 540 for whole views 30 times a second.
- **Port from `truck-game-final`:** the server, rooms, lobby with reconnect, message checking, the host script and the scenario harness. Leave the 3D client, city, Truck and Stranded.

## Phases

Each phase is one branch. **On 27 Dec James asked for phases 3 to 7 to be finished without stopping for review between them,** and for multiplayer to work at a basic level after that.

| # | Phase | What gets built | Done when | State |
|---|---|---|---|---|
| 0 | **Cleanup** | Remove the old game, rewrite the docs | An agent opening the repo describes the new game | Built |
| 1 | **Skeleton** | Server, lobby, map, Champion movement, team vision | Two browsers move Champions, and opposite teams can't see each other through fog | Built |
| 2 | **Combat** | Attacks, abilities, Grunts, Towers, monsters, Core, siege time (Units and Towers placed by scenarios until phase 3) | A match can be won and lost | Approved |
| 3 | **Economy and basic refining** | Gold, building, Builders, Barracks, population, Walls, levels, the XP rule, the talent system. Basic refining: Quarry, Lumber Camp and the free-tile rule, Masonry, Sawmill, Belts, Ports, Storage, production rewards | You can grow from one Champion to an army, stone and planks flow from node to Core, a cut belt stops them, delivery pays nothing, and every XP source that exists so far has a scenario (the rest get theirs as they arrive) | Built |
| 4 | **Basic AI** | An opponent written against team views that builds, trains, scouts, defends, attacks and runs a stone and a plank line, with its Lumber Camps beside forests. A host script for play from two computers | **First playable PvE, with all three Branches worth testing. Peter and James playtest before phase 5** (James, 27 Dec: the rebuild carries on first) | Built |
| 5 | **Advanced factory** | Splitters, Underpasses, Fletcher, Archer Towers, Steelworks, wreckage, repair, and the AI's use of them | Arrow and steel lines deliver, lines can split and cross, wreckage can be repaired | Built |
| 6 | **Full content** | All seven army Units, every talent, gear and the Forge, the big monster, contested nodes | Everything in the prototype exists | Built |
| 7 | **Full PvE** | AI roles and teammates, difficulty, balance runs, UI polish | A scored playtest is at least as good as one of the prototype (score that by phase 4), which is then retired | Built. The playtest and balance runs are still to do |
| Then | **Smoothing** | The bugs and rough edges listed in the handoff, then balance | James is happy with how it plays | Started 28 Dec with the first playtest's fixes |
| Then | **Heroes and chains** | Four more heroes, and iron, coal and what they make | James likes being each hero, and has enough to build as an Engineer | Built 28 Dec, not yet played |
| Then | **Breaking bases** | Trebuchets, a big monster bonus against buildings and Walls you carry, instead of Siege time | A base can be broken by force alone | Built 28 Dec. Some AI matches still don't end, which is left for balance |
| Then | **A better look** | Light, shadows, outlines and a textured ground, without new art or a new engine | James likes how it looks, and it runs no slower | Built 28 Dec |
| Then | **Inventories and more Camps** | Seeing inside buildings, dragging items in and out, and more monsters that come back sooner | Hauling by hand works as in Factorio, and there's always something to hunt | Built 28 Dec. James has used the dragging |
| Then | **Basic multiplayer** | People together against AI, and people against people, from two computers | Two browsers on a network address finish a match each way, and can drop out and come back | Built |
| Next | **3v3 demo, one Role each** | Strict Roles, no Champion for the Army and Engineer players, training at the Core, a Hero shop, neutral waves, and hosting that works over the internet. [The plan](feedback/2026-12-29-3v3-demo-plan.md), [the tickets](https://github.com/jnissenbaum18/city-salvage/milestone/1) | Peter and James have played it over the internet and scored it | Planned 29 Dec |
| Later | **PvP polish, team requests, permanent hosting and security** | | Planned separately | |

## Deferred

Balancing the two sides and match length is for future passes, after the game works. See [HANDOFF.md](../HANDOFF.md#balance-left-for-future-passes). Phases report both and don't tune for them.

## The lobby

Port the connection, room and reconnect code, but not the Truck game's matchmaking. The lobby itself is the one in the [spec](ideas/2026-12-22-hero-army-factory-spec.md#version-3-teams-ai-teammates-and-a-lobby-built-23-dec-2026): a host, five seats, AI or open places, and AI takes over for someone who leaves until they reconnect. For testing, phase 1 also lets people take seats on both teams.

## How each phase is proved

- **Scenarios for every rule.** The checks counted in the 23 Dec progress note aren't in the repo, so they're written fresh.
- **A PvP guard from phase 1:** people on both teams, failing if either is sent something it can't see.
- **AI match batches** from phase 4: match length, and wins by side and Branch.
- **A real-browser run** before every delivery.

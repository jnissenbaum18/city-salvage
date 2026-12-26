# Hero, Army, Factory: handoff

**Where things stand (26 Dec 2026):** phases 0 (cleanup) and 1 (skeleton) of the [roadmap](docs/roadmap.md) are built and waiting for James's review. Phase 1 is on `phase-1-skeleton`, on top of `hero-army-factory-refactory`. Phase 2 hasn't started. Keep this file current after each phase.

## What phase 1 built

- **Where to read:** `src/sim/match.ts` (the rules' interface), `src/sim/view.ts` (what a Player may know), `src/server/server.ts` (rooms and reconnecting), `scenarios/` (the rules as names).
- **Placeholders until their phase:** AI seats stand still and someone who leaves has their Champion wait (phase 4). Camps are places on the map with no monsters, and Champions have no health (phase 2).
- **Not ported yet:** the host script (`npm run host`), which waits for hosting to be planned.
- **James, 26 Dec:** edge scrolling is an option in the Menu, off by default. Someone who drops out has 60 seconds to come back before losing host (and in the lobby their seat and name). Late arrivals waiting for the next match, as in the spec, stays for now.
- **Claude's choices, for James to check:** the mouse isn't captured, so two Teams fit on one screen. Edge scrolling waits 120 ms at an edge, so crossing to the other half doesn't scroll. Closing a tab and opening the same link again is the same person coming back. The server only listens on this computer unless told otherwise. A building is seen when any tile of it is.

The game as designed is described by the [progress note of 23 Dec](docs/ideas/2026-12-23-james-progress-for-peter.md) on top of the [spec](docs/ideas/2026-12-22-hero-army-factory-spec.md). This file records what has changed since, and wins where they differ.

## Decided

| Decision | Who | Has Peter seen it? |
|---|---|---|
| Park the Truck game and build Hero, Army, Factory | Peter and James, 22 Dec | Yes |
| The earner keeps half of mining and kill XP | Peter proposed 24 Dec, James agreed 26 Dec | Their proposal |
| All XP and gold from fighting comes on the kill, never for hits, as in MOBAs | James, 26 Dec | No. It replaces their "damage XP stays personal" |
| Kill gold is split exactly like XP | James, 26 Dec | No |
| That split is the general rule for XP, including destroying buildings | James, 26 Dec | No |
| A building hit in the last 10 seconds can't be removed with `X`, or replaced by a Splitter or Underpass, so kills can't be denied | James, 26 Dec (replacing is the same exploit by another key) | No |
| Production pays when it finishes, never on delivery. Items have no owner | James, 26 Dec | No |
| AI obeys fog of war. Difficulty comes from income and timing | James, 26 Dec | No |
| A Lumber Camp goes next to a forest, never on it | James, 26 Dec | The rule is in the 23 Dec note |
| No other building goes on a forest. Belts, Splitters and Underpasses may | Claude's default, accepted by James 26 Dec | No |
| Basic refining is built in phase 3, so the phase 4 playtest can test the Engineer | James, 26 Dec | No |
| PvE first, on a design that allows PvP without a rewrite | James, 26 Dec | No |
| Remove the Truck game from the tree and keep it in tags | James, 26 Dec | No |
| Security waits while testing is only between James and Peter | James, 26 Dec | No |

### XP

Whoever earns XP keeps half, and the other half is divided evenly across the team, earner included. Keep fractions. Any new source uses this rule unless it's added here as an exception.

| Source | Who is the earner | Split |
|---|---|---|
| Gold Mine, Quarry or Lumber Camp cycle | The building's owner | The rule |
| Killing a monster | The Champion's player, or the owner of the Unit, Tower or Archer Tower | The rule |
| Killing a Unit or Champion | The Champion's player, or the owner of the Unit, Tower or Archer Tower | The rule |
| Destroying a building | The same | The rule |
| **Exception:** a kill by a team's own Core | The team, since nobody owns the Core | All of it divided evenly |
| **Exception:** Fletcher cycle | The Fletcher's owner | Personal |
| **Exception:** big monster bonus | Every player on the team | Each gets it in full, as well as the kill XP |

A kill pays 1.8 times the victim's value in XP and 0.42 times in gold. Hits pay neither. Kill gold uses the same split as XP: the killer keeps half and the other half is divided evenly across the team, killer included, or all of it evenly for a Core kill. Looters and the behind bonus raise the amount before it's split. If nobody on a team lands the kill (a monster does), nothing is paid. An owner can't get out of a kill by removing the building: every hit, from anyone, locks removal and replacement of that building for 10 seconds.

### Production rewards

Anything earned from making something is awarded when it's finished, through the building that made it. Belts and deliveries earn nothing. An item is only a type and a place. The numbers are in the [spec](docs/ideas/2026-12-22-hero-army-factory-spec.md#agreed-change-production-rewards-26-dec-2026).

### Fog of war

An AI player gets the same team view as a person. It sees what its team sees, and has to scout or remember everything else.

- **Sight** is a radius around each of the team's Units, Champions and buildings, as in the prototype. Walls and rocks don't block it.
- **Public to both teams, as in the prototype:** the terrain, nodes, both Cores' places, Camp places, each player's talents and levels, team levels, the big monster's timer and Champion death announcements.
- **Everything else needs sight.** An enemy building seen before is remembered as last seen, with no live health and no live removal.

## Provisional: James's version, awaiting Peter

These are the numbered questions in the progress note. Build James's version, and keep the numbers in content files.

| # | Question | Build this for now |
|---|---|---|
| 1 | Talent point budget | Costs as in the prototype: 11, 12 and 11, with 14 points at most |
| 3 | Multiply other XP numbers by 5 | Yes (Claude's suggestion, not explicitly confirmed by James) |
| 4 | Fixed inputs and outputs on every factory building | Yes |
| 5 | Single talents in the tree | Yes. Underpass and Salvage crews can't be skipped on the way down |
| 6 | Units need factory goods | Not yet: gold, as in the prototype |
| 7 | Enemy AI plays the teammates' roles | No. Make it a setting, so it's easy to flip |
| 8 | Either team may build near contested nodes | Yes, within 230 pixels |

Question 2, the XP system, is settled above.

## Open

- **What `R` does with a factory building or wreckage selected.** It's both rotate or repair and the ultimate. Decide by phase 5.
- **What difficulty's income setting covers.** In the prototype it's only mining and passive gold, though the lobby says all earnings. Decide by phase 4.
- **Not yet reviewed:** repair details, talent numbers, passive gold and Healer strength, all flagged in the progress note.
- **AI balance under fog.** The prototype's AI saw the whole map, so its match results won't carry over.

## Balance: left for future passes

James decided on 26 Dec not to balance either of these yet. Don't tune for them until James asks. Numbers are from 32 AI 5v5s on the prototype.

- **Sides.** Blue won 22, against 18 when both teams used the same AI rules. The teammate-only AI rules may explain some of it. It isn't proven, and other asymmetries (who acts first, team-0-only vision) haven't been measured.
- **Crowds.** In the rewrite, pushes are worked out in Player order, so mirrored crowds drift apart. It favored neither side in tests.
- **Match length.** With XP on the kill the median was 17.1 minutes and the longest 38.5, against a 15 to 20 minute target. With gold on the kill as well, one match hadn't ended after 40.

## Next, not in the PvE rewrite

- **Team requests** (Peter, 23 Dec): see the [spec](docs/ideas/2026-12-22-hero-army-factory-spec.md#next-idea-team-requests-not-built-23-dec-2026). Peter plays James's version before it's built.
- **PvP**, hosting and security.
- **Units that need factory goods.**

## The prototype is not the spec here

`prototypes/hero-army-factory-2.html` differs from the decisions above in these ways:

- The AI sees the whole map. Only team 0 has vision at all.
- Lumber Camps and other buildings can be placed on forests. The AI's building plan depends on it: with only the rule fixed it builds no Lumber Camps, so fix its placement too.

## Known bugs: don't port these

| Bug | Where in `hero-army-factory-2.html` |
|---|---|
| Strong walls' range bonus is given by Fast works | `rangeOf` tests Engineer step index 2, should be 3 |
| Belt animation speeds up with Underpass instead of Fast works | `belt()` tests index 1, should be 2 |
| Key 3 selects the team's or the enemy's Builders | `Sim.own(s, ME, 'builder')` passes a player where a team is expected. It should list the player's own |
| `R` doesn't cast the ultimate while a factory building or wreckage is selected (see Open) | The keydown handler |
| AI never plans Second wind or Levies, and rarely gets Warden or Hunter | `LEAN` and `LEAN_TEAM` are shorter than the Branches |
| Difficulty's income multiplier reaches only mining and passive gold (see Open). Attack timing also changes with difficulty, as intended | `income`, `wave` |
| The end screen credits delivered stone and planks to the last belt's owner | `goodIn`. It also drives the "Connect it with belts" hint |
| Gifts of 1 gold escape the 20% tax | `Math.round` in the `gift` order |
| A Healer loses its post after an attack-move | `stepHealer` replaces `e.o` before reading it |
| Repair skips talent gates, so Underpass and Steelworks can be repaired without them | The `repair` order checks only the first Engineer step |
| Cancelling a teammate's repair refunds the owner for gold the repairer paid | The `scrap` order |
| Anyone can re-aim or replace a teammate's belt | The `line` and `build` orders |
| Fog leaks: the placement preview, inspected health, destroyed buildings, new wrecks, meteors | The page and `canPlace` |
| "Under attack" alerts exist only for team 0 | `hurt` |
| AI can't make steel | `STEEL_AI` is off |

## Known issues, for later

- `prototypes/hero-online.mjs` exits on a request for `//`, because `new URL` throws. A malformed lobby `set` message from the host also throws, in `Lobby.change`.
- The Truck game's server had the same crash, and another on a WebSocket message over 64 KB. The rewrite's server has neither.
- Online play and the desktop build both use the original demo, not version 2.

# Hero, Army, Factory: handoff

**Where things stand (26 Dec 2026):** phase 0 of the [roadmap](docs/roadmap.md), the cleanup, is done and waiting for James's review. Phase 1 hasn't started. Keep this file current after each phase.

The game as designed is described by the [progress note of 23 Dec](docs/ideas/2026-12-23-james-progress-for-peter.md) on top of the [spec](docs/ideas/2026-12-22-hero-army-factory-spec.md). This file records what has changed since, and wins where they differ.

## Decided

| Decision | Who | Has Peter seen it? |
|---|---|---|
| Park the Truck game and build Hero, Army, Factory | Peter and James, 22 Dec | Yes |
| The earner keeps half of mining and kill XP | Peter proposed 24 Dec, James agreed 26 Dec | Their proposal |
| All XP from fighting comes on the kill, never for hits, as in MOBAs | James, 26 Dec | No. It replaces their "damage XP stays personal" |
| That split is the general rule for XP, including destroying buildings | James, 26 Dec | No |
| Production pays when it finishes, never on delivery. Items have no owner | James, 26 Dec | No |
| AI obeys fog of war. Difficulty comes from income and timing | James, 26 Dec | No |
| A Lumber Camp goes next to a forest, never on it | James, 26 Dec | The rule is in the 23 Dec note |
| No other building goes on a forest. Belts, Splitters and Underpasses may | Claude's default, accepted by James 26 Dec | No |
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

A kill pays 1.8 times the victim's value, and hits pay no XP. If nobody on a team lands the kill (a monster does, or the owner removes the building first), no XP is paid.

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

- **Hit gold can still be farmed.** XP is fixed (26 Dec), but hits still pay gold, again each time the target is healed or repaired. Proposed, not decided: pay that gold on the kill too. Decide by phase 3.
- **Removing a building denies its kill.** An owner can remove a building just before it falls, for half its price back, and the attacker gets no XP or kill gold. Proposed, not decided: no removing a building hit in the last few seconds. Decide by phase 3.
- **What `R` does with a factory building or wreckage selected.** It's both rotate or repair and the ultimate. Decide by phase 5.
- **What difficulty's income setting covers.** In the prototype it's only mining and passive gold, though the lobby says all earnings. Decide by phase 4.
- **Stone and planks at the phase 4 playtest.** The factory is phase 5, so that playtest runs on the starting stock. Either accept that or bring part of phase 5 forward. Decide before phase 4.
- **Not yet reviewed:** repair details, talent numbers, passive gold and Healer strength, all flagged in the progress note.
- **AI balance under fog.** The prototype's AI saw the whole map, so its match results won't carry over.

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
| Blue wins more AI 5v5s | Possibly the teammate-only AI rules. Not proven |

## Known issues, for later

- `prototypes/hero-online.mjs` exits on a request for `//`, because `new URL` throws. A malformed lobby `set` message from the host also throws, in `Lobby.change`.
- The Truck game's server, which phase 1 ports from, does the same, and also exits on a WebSocket message over 64 KB, because its sockets have no `error` handler. Don't port either.
- Online play and the desktop build both use the original demo, not version 2.

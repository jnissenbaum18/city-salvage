# Hero, Army, Factory: handoff

## Start here (session of 26 Dec 2026 ended)

**Phases 0, 1 and 2 are built. Phase 3 hasn't started, and waits for James to say so.** Keep this section current at the end of every session.

1. **Start from `main`,** or a newer `phase-*` branch if there is one. Phases 0 to 2 were merged into it on 26 Dec, and Peter's reply is only there.
2. **Install and check:** `npm ci`, `npm run check`, `npm run scenarios` (147, about 45 seconds). Needs Node 22.18 or later.
3. **Ask James the questions in [Ask James first](#ask-james-first)** before building phase 3.
4. **Getting work to and from James's repo:** follow [docs/james-git-sync.md](docs/james-git-sync.md). Don't invent another way.
5. **What Peter was told:** [progress for Peter, 26 Dec](docs/ideas/2026-12-26-james-progress-for-peter.md).
6. **Peter has replied. Tell James first:** [Peter's reply, 26 Dec](docs/ideas/2026-12-26-peter-reply-to-james.md). Peter agrees with A to E, and asks for two-computer play in phase 4.

### Done

| Phase | Branch | What exists | Reviewed by James? |
|---|---|---|---|
| 0. Cleanup | `hero-army-factory-refactory` (off main, with Peter's prototype branch merged in) | Truck game removed and kept in three tags. New docs. James's prototype has the 26 Dec rules: the split, pay on kill, pay on production, the removal lock | Went on to phase 1 |
| 1. Skeleton | `phase-1-skeleton`, on top of it | Server, lobby, fair seeded maps, movement, fog of war, reconnecting, a Menu with edge scrolling | Yes, with changes, all made |
| 2. Combat | `phase-2-combat`, on top of that | Five structural fixes, then attacks, abilities, Grunts, Towers, monsters, respawns, Siege time, win, lose and draw | **Not yet** |

All three were merged into `main` on 26 Dec (PRs 20, 21 and 22). James pushes and opens the PRs, so check the remote branches in what you were sent.

### Still to do

| Phase | What | Blocked on |
|---|---|---|
| **3. Economy and basic refining (next)** | See the checklist below | Questions 1 to 4 and 7 below |
| 4. Basic AI | An opponent that plays from a View. **First playable PvE, then a playtest with Peter** | Difficulty (Open). **Two-computer hosting, which isn't on the roadmap before "Later"** |
| 5. Advanced factory | Splitters, Underpasses, Fletcher, Archer Towers, Steelworks, wreckage, repair | What `R` does (Open) |
| 6. Full content | Seven army Units, every talent, gear and Forge, big monster, contested nodes | Talent budget (Peter) |
| 7. Full PvE | AI roles, teammates, difficulty, UI polish | Question 7 (Peter) |
| Then. Smoothing | The bug list below, then balance | |
| Later | PvP, team requests, hosting, security | |

### Phase 3 checklist

Branch `phase-3-economy` from `main`. The [roadmap](docs/roadmap.md) has the exit test.

- [ ] Gold: starting, passive, Gold Mines (owner in full, half to each teammate), gifts with their 20% tax (not the rounding bug).
- [ ] XP, levels and team levels. One split function for XP and kill gold, paid in `die()` in `src/sim/systems/combat.ts`.
- [ ] Talent system, with the talents whose effects exist by then. E and R then come from talents.
- [ ] Placement: build area, fog-safe preview, the forest rule for players, the contested-node rule.
- [ ] Builders, construction, Barracks and training, rally points, Houses and population, Walls.
- [ ] `X` removal, with the 10-second lock after a hit, including replacing.
- [ ] Basic refining: Quarry, Lumber Camp, Masonry, Sawmill, Belts, Ports, Storage, production rewards. Items have no owner.
- [ ] Scenarios for each rule and every XP source so far. Extend the PvP guard to gold, items, building progress and training.
- [ ] Client: build and army menus, placement, talent tree, top bar.
- [ ] One browser pass, then host it for James and stop for review.

### Ask James first

| # | Question | Needed by | Claude's suggestion |
|---|---|---|---|
| 1 | **Production can still be farmed** by destroying what it makes. With storage full, removing the output belt each time took a Quarry from 30 to 1,420 XP in 5 minutes, and a Masonry from 5 to 205 gold. Claude had told James this couldn't happen | Phase 3 | A building doesn't start a cycle while the Team's storage for what its line makes is full |
| 2 | **Paying on production pays chains twice or more.** A plank made into arrows pays 3.2 gold where it paid 1.6, and a steel pays 4.8 where it paid 1.6. Claude didn't point this out when recommending the rule | Phase 3 to know, phase 5 to build | Decide whether that's wanted. If not, pay only at the first refinery |
| 3 | Should Gold Mine gold use the one split, or keep owner in full and half to each teammate? | Phase 3 | Keep it until balance |
| 4 | Confirm [Claude's readings](#claudes-readings-not-confirmed-by-james) | Phase 3 | |
| 5 | How do James and Peter playtest phase 4 from two computers? The server is local only and the host script wasn't ported | Phase 4 | Port `tools/host.ts` from `truck-game-final` in phase 4. **Peter asks for this too** |
| 6 | **Answered:** Peter replied on 26 Dec and agrees with A to E, including the change to their XP proposal ([reply](docs/ideas/2026-12-26-peter-reply-to-james.md)) | | |
| 7 | **Peter's new rule, 27 Dec:** every upgrade changes how the thing looks, enough to make clear what the upgrade was. Upgraded buildings keep their footprint and get a more intricate outside, as between ages in Age of Empires 2 but less extreme. The more something costs, the more impressive it looks. Does James agree? ([spec](docs/ideas/2026-12-22-hero-army-factory-spec.md#proposed-rule-every-upgrade-shows-27-dec-2026)) | Phase 3 | Yes. Give each upgrade its look when it's built, with simple shapes until there's real art |

### Claude's readings, not confirmed by James

These are in the code or rules, and James didn't address them one by one.

- A kill is worth what hits and kill paid together before (1.8 times the value in XP, 0.42 in gold), so pay wasn't cut.
- Refineries give gold and no XP. "XP is rewarded when produced" was read as being about timing.
- A Core's kill is divided evenly. The big monster's bonus goes to everyone in full. Fletcher XP stays personal (as in James's 23 Dec note).
- No building but Belts, Splitters and Underpasses goes on a forest.
- Difficulty comes from income and timing.
- The removal lock also covers replacing a belt with a Splitter or Underpass.
- The client is Canvas 2D (in the plan James approved). GitHub issue #10, on the engine, may still be open.
- Phase 2's simultaneous hits, tie rules and the Combat test.
- No mouse capture, and the 120 ms wait before edge scrolling.

### How James works

- **James decides the rules.** Offer a recommendation, label anything assumed, and never record a default as James's decision.
- **Keep testing light** until the refactor is finished: type-check, scenarios, one browser pass. No long reviews, stress runs or mutation runs. List small bugs for smoothing.
- **Don't balance** until asked.
- **Host it to review, don't send a bundle at each step.** In the workspace run `npm run build`, then `PORT=8091 node src/server/main.ts` in the background, and open `http://localhost:8091/both` in the desktop browser. Don't send input to the screen James is using: test on another display or headless.
- **Bundle only when asked,** or at the end of a session. Never push.
- **Commands for James are pasted into zsh on a Mac:** short lines, no `#` comments, one block a step.
- **Stop at the end of each phase** for James's review, and say plainly what wasn't tested.

### Not verified

- macOS, Windows, Safari, Firefox, and play between two computers.
- A normal match (not the Combat test) played to a win.
- The last camera fix (no empty space past the map's edge), by hand or browser test.
- In phase 2's browser tests: clicking an enemy on the main map, zoom, middle-drag, Siege time.
- GitHub issues and wayfinder maps: none could be read in the session. #2, #4, #10, #12 and #18 are mentioned in the old notes and may be out of date.
- The checks run on the prototype's rule changes (payout, XP, gold, lock) were throwaway scripts and aren't in the repo. Phase 3's scenarios replace them.

---

The game as designed is described by the [progress note of 23 Dec](docs/ideas/2026-12-23-james-progress-for-peter.md) on top of the [spec](docs/ideas/2026-12-22-hero-army-factory-spec.md). This file records what has changed since, and wins where they differ.

## What phase 1 built

- **Where to read:** `src/sim/match.ts` (the rules' interface), `src/sim/view.ts` (what a Player may know), `src/server/server.ts` (rooms and reconnecting), `scenarios/` (the rules as names).
- **Placeholders until their phase:** AI seats and the Champion of someone who left only defend themselves (phase 4).
- **Not ported yet:** the host script (`npm run host`), which waits for hosting to be planned.
- **James, 26 Dec:** edge scrolling is an option in the Menu, off by default. Someone who drops out has 60 seconds to come back before losing host (and in the lobby their seat and name). Late arrivals waiting for the next match, as in the spec, stays for now.
- **Claude's choices, for James to check:** the mouse isn't captured, so two Teams fit on one screen. Edge scrolling waits 120 ms at an edge, so crossing to the other half doesn't scroll. Closing a tab and opening the same link again is the same person coming back. The server only listens on this computer unless told otherwise. A building is seen when any tile of it is.

## What phase 2 built

- **In:** attacks, attack-move and attack Orders, the six base abilities, the starting Grunts, Towers, monsters and Camps that come back, Champions healing and respawning, Siege time, winning, losing and a draw.
- **Where to read:** `src/sim/match.ts` (the order of a tick), `src/sim/systems/behavior.ts` (what a body does), `src/sim/systems/combat.ts` (hits), `src/sim/content/kinds.ts` (the numbers).
- **Waiting for phase 3:** XP, gold, levels, team levels and talents. `die()` in `combat.ts` is where a kill will pay. E and R are talents, so a normal match has only Q and W. Nothing can be built, so a normal match has no Towers.
- **The Combat test** is a Host's option in the Lobby, off by default: 30 more Grunts and a Tower a Team, all four abilities, and Cores at a quarter health. It's for playtesting before economy and AI, and isn't balance.

### How combat differs from the prototype, on purpose

| Prototype | Rewrite | Why |
|---|---|---|
| Whoever is listed first strikes first | Hits land together. Two can kill each other, and two Cores at once is a draw | Neither Team is favored (bug 1 below is an exception) |
| Blue's ties go one way for both Teams | Ties are broken as each Team faces, positions snap to a fine symmetrical grid, and pushes don't depend on list order | A mirrored battle stays mirrored to the last bit |
| Equal last hits on a monster go to Blue | The Teams take turns (between teammates, bug 10 below) | The last hit now gets the kill's half |
| Cooldowns of 0.8, 0.9 and 1 second take a tick longer, from float rounding | They take what they say | It was a bug. Those fights end up to 4% sooner |
| Paths know every building | A Team paths round the buildings it knows | A walk can't give away what's in the fog |
| Shots from the fog show their source | Only where they land | Fog of war |
| Left-drag on the map (rewrite, phase 1) scrolled | It selects, as in the prototype. Middle-drag, arrows, the minimap and edge scrolling scroll | Selecting needs it |

## Decided

| Decision | Who | Has Peter seen it? |
|---|---|---|
| Park the Truck game and build Hero, Army, Factory | Peter and James, 22 Dec | Yes |
| The earner keeps half of mining and kill XP | Peter proposed 24 Dec, James agreed 26 Dec | Their proposal |
| All XP and gold from fighting comes on the kill, never for hits, as in MOBAs | James, 26 Dec | Yes, agreed 26 Dec. It replaces their "damage XP stays personal" |
| Kill gold is split exactly like XP | James, 26 Dec | Yes, agreed 26 Dec |
| That split is the general rule for XP, including destroying buildings | James, 26 Dec | Yes, agreed 26 Dec |
| A building hit in the last 10 seconds can't be removed with `X`, or replaced by a Splitter or Underpass, so kills can't be denied | James, 26 Dec. Replacing is Claude's addition: the same exploit by another key | No |
| Production pays when it finishes, never on delivery. Items have no owner | James, 26 Dec | No |
| AI obeys fog of war | James, 26 Dec | No |
| Difficulty comes from income and timing | Claude's default, not confirmed | No |
| A Lumber Camp goes next to a forest, never on it | James, 26 Dec | The rule is in the 23 Dec note |
| No other building goes on a forest. Belts, Splitters and Underpasses may | Claude's default, not confirmed | No |
| Basic refining is built in phase 3, so the phase 4 playtest can test the Engineer | James, 26 Dec | No |
| PvE first, on a design that allows PvP without a rewrite | James, 26 Dec | Yes, agreed 26 Dec |
| Remove the Truck game from the tree and keep it in tags | James, 26 Dec | Yes, agreed 26 Dec |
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

Anything earned from making something is awarded when it's finished, through the building that made it. Belts and deliveries earn nothing. **It can still be farmed, and pays chains more than once: questions 1 and 2 in [Ask James first](#ask-james-first).** An item is only a type and a place. The numbers are in the [spec](docs/ideas/2026-12-22-hero-army-factory-spec.md#agreed-change-production-rewards-26-dec-2026).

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
- **Match length.** With XP on the kill the median was 17.1 minutes and the longest 38.5, against a 15 to 20 minute target. With gold on the kill as well, one match hadn't ended after 40.

## For the smoothing pass, after the refactor

James decided on 26 Dec not to fix every bug during the refactor, and to smooth it afterwards. So (Claude's way of doing that) test each phase lightly with type-check, scenarios and one browser pass, fix what stops it being playtested, and list the rest here. Don't fix these until the smoothing pass, unless one gets in the way.

From the review of phase 2, each reproduced by the reviewer and none fixed:

| # | Bug | Where |
|---|---|---|
| 1 | A Dash and a Slam in the same tick depend on Player order, so one Team can be favored | `abilities.ts`, `match.ts` |
| 2 | Many overlapping group Orders in one tick can take 90 to 220 ms of a 33 ms tick | `orders.ts`, `movement.ts` |
| 3 | Play again drops anyone who is reconnecting at that moment, despite the 60 seconds | `end()` in `server.ts` |
| 4 | Units resuming different moves in the same tick share one path search, and can take a long detour | `shared` keys in `behavior.ts` |
| 5 | A Champion under attack can silence "Core under attack" | `soundAlarm` in `combat.ts` |
| 6 | A teammate's Champion under attack is announced as yours | `hud.ts` |
| 7 | A monster's maximum health shows when its Camp was cleared, through fog | `monsters.ts` |
| 8 | "No enemy in sight" counts only Champions | `showPanels` in `main.ts` |
| 9 | Dash doesn't cancel a move, as it does in the prototype | `abilities.ts` |
| 10 | Between teammates, the first listed wins a tied last hit | `landHits` in `combat.ts` |
| 11 | Right-click on the minimap doesn't cancel aiming, or attack the Core | `controls.ts` |
| 12 | A visible Core's shots can look like shots from the fog | `witnessed` in `view.ts` |
| 13 | Small: spawn overlaps in the Combat test, health shown as 131/130, War cry's radius 8 pixels wide, an ability on cooldown still asks where, unaimed casts turn the Champion to the map's corner, Esc doesn't clear selection, no control groups, Space does nothing while down | Various |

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

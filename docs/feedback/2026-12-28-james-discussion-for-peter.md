# Hero, Army, Factory: discussion for Peter (James, 28 Dec 2026)

> **Newer: [the evening update](2026-12-28-evening-update-for-peter.md).** Answer the questions there, and use its "Try it". Siege time is gone, and Units need factory goods now.

*Written by Claude for James. It follows the [27 Dec update](2026-12-27-james-update-for-peter.md), and is newer where they differ.*

## The short version

- **The rebuild you were waiting for is built:** all seven phases and basic multiplayer. It's in one branch, `playtest-fixes`, for one PR.
- **James playtested on 27 and 28 Dec.** The interface is now much more compact, and James likes it a lot better.
- **Three bugs are fixed:** AI that played differently as Blue and Red, a refund trick, and ways one client could stall the server.
- **One new rule:** removing a building never gives back more than half of what was last paid for it.
- **It isn't balanced or code-reviewed by people,** and nobody has played a scored match.

**What we need from you:** [play it](#try-it), then [answer the questions](#questions-for-you).

## Questions for you

Reply under the table, or in a new file in this folder.

| | Question | What's built now |
|---|---|---|
| **A** | **Is no gold for making items OK?** James decided it on 27 Dec and flagged it for you | Items pay XP only. On the prototype it took about a fifth of the Engineer's income in AI 5v5s, and nothing was added to make up for it |
| **B** | **Is the new refund rule OK?** James agreed it on 28 Dec | See [below](#new-rule-refunds-on-removal) |
| 1 | How should the talent point budget work? | The Branches cost 11, 12 and 11, with 14 points at most |
| 3 | Multiply the other XP numbers by 5? | Yes. Claude suggested it and James hasn't confirmed it |
| 4 | Fixed inputs and outputs on every factory building? | Yes |
| 5 | Single talents in the tree, or always a choice of two? | Single talents |
| 6 | Should Units need factory goods, and which? | Not yet: they cost gold |
| 7 | Should enemy AI play the teammates' roles? | A lobby setting, off by default |
| 8 | May either Team build near the contested nodes? | Yes, within 230 pixels |

1 to 8 are your open questions from [23 Dec](../ideas/2026-12-23-james-progress-for-peter.md#decisions-for-peter) (2 is settled).

### Peter's answers

*Not answered yet.*

## New rule: refunds on removal

A finished building still gives half back when it's removed, but never more than half of what was **last paid** for it. A repair counts as a payment.

| Case, for a Barracks at 110 gold | Before | Now |
|---|--:|--:|
| Built and removed | 55 | 55 |
| Destroyed, repaired for 55, then removed | 55 | **27.5** |
| Destroyed, repaired for 15 by a teammate with the talents, then removed by its owner | 55 | **7.5** |

- The last row is the trick it stops: 15 gold turned Wreckage into 55.
- The middle row is the side effect: a repaired building is worth less to remove.
- An unfinished site still gives everything back to whoever paid.
- Clearing Wreckage with Salvage crews is unchanged, at a quarter of the price.

## What changed since the 27 Dec update

### From James's playtest

| Problem | Change |
|---|---|
| The Build menu covered where you wanted to build | It closes when you choose a building |
| The interface was intrusive | One thin bar at the top and one at the bottom, with the rest shown on demand. At James's window size the map is about 87% of the screen, and 93% while placing |

### Bugs fixed

| Bug | Cause | Result |
|---|---|---|
| **Blue and Red AI played differently** | Its Archer Towers faced east for both Teams, so Red's took arrows from the enemy's side. It also picked which Wreckage to repair first by random id | Eight mirrored AI matches, 1v1 to 5v5 without the big monster, now stay identical for 25 minutes |
| **Repair then remove** | The refund ignored what the repair cost | The rule above |
| **One client could freeze every match on the server** | Belt lines with gaps, overlapping group moves, and unlimited messages | The three attacks no longer stall it in tests with armies of up to 200. [What's left](../../HANDOFF.md#known-gaps) |

Three small changes come with the last fix. Normal play shouldn't notice them, and they're Claude's choices, which James hasn't confirmed:

- A line is laid one tile at a time, as dragging already does, and at most 4 lines a tick.
- If a Unit gets several moves in one tick, it follows the last.
- A connection can send 240 messages at once, then 120 a second.

**A correction:** Claude had put lopsided AI results (one side won 15 of 16 5v5s) down to the bots' random choices. That was wrong or incomplete, given the first bug. The batch hasn't been rerun, so don't trust AI win rates yet.

## What's in the rebuild

| Area | Built |
|---|---|
| Match | 1 to 5 a Team, a new mirrored map each match, fog enforced by the server, Siege time at 12:00, win, lose or draw |
| Hero | Champion, six abilities, Levels to 14, Gear to level 4 |
| Army | Seven combat Units plus Builders, Barracks, Rally points, control groups |
| Engineer | 17 buildings, Belts, Splitters, Underpasses, stone, planks, arrows, steel, repair |
| Progression | 35 talents, your XP split, Team levels, gold gifts, and your rule that every upgrade shows (simple shapes until there's real art) |
| Monsters | Camps, and the big monster with Trophies and a buff |
| AI | Opponents and teammates that obey fog, three difficulties, and takeover for someone who drops out |
| Multiplayer | Together against AI or against each other, rejoining, pause, hosting by link |

The rules James decided on 27 Dec (XP for every item, free tiles, items and removal, what `R` does) are explained in [that update](2026-12-27-james-update-for-peter.md). All of them are in the rebuild. Where that note says "not yet" in the prototype column, it means the prototype only.

## Claude's calls that James hasn't confirmed

Say so if any of these feel wrong when you play:

- AI takes over 10 seconds after someone drops out, and spends their talent points only after 60.
- Difficulty changes Gold Mine and passive income and attack timing, and only for a Team with no people.
- Anyone can pause. Speed changes only with one person playing.
- Repair is a button or a right-click with the Champion. Hand in and pick up are right-clicks.
- A link for a Team opens a seat on it.
- Every upgrade's look is Claude's design.

The full list is in the [handoff](../../HANDOFF.md#claudes-calls-while-finishing-the-rebuild-not-confirmed-by-james), with [Claude's readings of the 27 Dec rules](../../HANDOFF.md#claudes-readings-of-27-dec-not-confirmed-by-james) above it.

## Known problems

- **Not balanced.** James's call was playable first.
- **Never tried:** two real computers, a real tunnel, macOS, Windows or Safari. Multiplayer was tested with two browsers on one machine.
- **AI** never builds Walls or Underpasses, ignores contested rock and forest, and rarely reaches steel.
- **No security.** Anyone with a link can join either Team.
- **Three small side biases for people, which James chose to leave for now:** placing starts facing east for both Teams (backwards for Red), a Belt line's last piece breaks ties eastward, and spilled items land from the top left.
- **Missing from the prototype's version:** the end screen's Team totals and Orders by Branch, and screen shake.
- The rest of the small bugs are in the [smoothing list](../../HANDOFF.md#for-the-smoothing-pass-after-the-refactor).

## Try it

**Easiest:** James runs `npm run host` and sends you a link. You need nothing but a browser.

To run it yourself, once James has pushed (Node 22.18 or later):

```sh
git fetch origin
git switch playtest-fixes
git pull --ff-only
npm ci
npm run host
```

If the PR has merged, use `main` instead of `playtest-fixes`. Press F1 in a match for how to play.

While you play, please:

1. Play once with James against AI and once against each other.
2. Score each on the [scorecard](../scorecard.md), before discussing it.
3. Watch whether the Engineer feels short of gold (question A).
4. Write down the best moment, the dullest, and anything confusing.

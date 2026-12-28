# Hero, Army, Factory: progress update for Peter (James, 26 Dec 2026)

*Written by Claude for James, after a session on the rules and the rewrite. It picks up from the [23 Dec update](2026-12-23-james-progress-for-peter.md) and your two spec additions of 23 and 24 Dec. [HANDOFF.md](../../HANDOFF.md) has the full detail.*

> **Newer: [the 27 Dec update](../feedback/2026-12-27-james-update-for-peter.md).**

## The short version

- **James agreed to your XP split:** the earner keeps half, and the other half is shared.
- **James then took it further, which changes part of your proposal.** There is no damage XP any more. All XP and gold from fighting comes on the kill, and both use your split. **This needs your OK.**
- **The rewrite has started.** It's a new server-run TypeScript game, built in phases from James's prototype. Phases 0 to 2 of 7 are built: you can move, fight under real fog of war, and win or lose.
- **It isn't the whole game yet.** There's no economy, building, talents or AI. The first real PvE game is phase 4, and the plan is that you and James playtest it before phase 5.
- **The Truck game is out of the tree on the new branches,** and kept in git tags. `main` changes only when the PRs merge.
- **Nobody has playtested the new rules with two people.**

## What needs your decision

> **Answered, 26 Dec 2026:** Peter agrees with A to E. See [Peter's reply](2026-12-26-peter-reply-to-james.md). The questions from 23 Dec are still open.

### New since 23 Dec

| # | Question | Why it's yours too |
|---|---|---|
| A | **OK to drop damage XP?** | Your proposal said "XP for damage stays personal". James dropped it because hitting something, letting it heal and hitting it again earned unlimited XP (697 from one Beast in 10 minutes without killing it), and because MOBAs pay on the kill |
| B | **OK to split kill gold like XP?** | Kill gold was the killer's alone. In 32 AI 5v5s, average fighting gold at 10 minutes went from 719 to 1,168 for Engineers and from 2,095 to 1,857 for Heroes |
| C | **OK that the split covers destroying buildings?** | That XP was personal |
| D | **OK to remove the Truck game from `main`?** | You both agreed to park it. Removing it from the tree is a step further, though all of it stays in tags |
| E | **OK with the rewrite's direction?** Server-run, fog the server enforces, Canvas 2D in the browser, PvE first and built so PvP needs no rewrite | It touches tickets you two share: #2 (PvP), #4 (who does what) and #10 (engine). They weren't readable in this session, so please check them |

### Still open from the 23 Dec update

Until you answer, the rewrite builds James's version and keeps the numbers easy to change. The numbers are the ones in that update.

| # | Question | Built for now |
|---|---|---|
| 1 | Talent point budget | 11, 12 and 11 points a branch, 14 at most |
| 3 | Multiply other XP numbers by 5? | Yes |
| 4 | Fixed inputs and outputs on every factory building? | Yes |
| 5 | Single talents in the tree? | Yes. Underpass and Salvage crews then can't be skipped on the way to deeper Engineer talents |
| 6 | Units need factory goods? | Not yet: gold only |
| 7 | Enemy AI plays the teammates' roles? | No, but it will be a setting |
| 8 | Either team may build near contested nodes? | Yes, within 230 pixels |

Question 2, the XP system, became your proposal plus A to C above.

## Rule changes

All are built in [`hero-army-factory-2.html`](../../prototypes/hero-army-factory-2.html), except where it says rewrite. Your original prototype and its online server are unchanged.

| Rule | Before | Now |
|---|---|---|
| XP from mining and kills | Split evenly | **Your split** |
| XP from hits | Personal | **None. It all comes on the kill**, worth what hits and kill paid together |
| Gold from fighting | Paid on hits and the kill, to whoever did it | **Only on the kill, by your split** |
| A kill by the Core | Credited to the team's first player | Divided evenly |
| Refinery gold | Paid on delivery, to the last belt's owner | **Paid to the refinery's owner when it finishes.** Moving items never pays, and items never record an owner |
| Removing a building (`X`) | Any time, which denied the kill | **Not for 10 seconds after it's hit.** Replacing a belt is locked the same way |
| AI and fog (rewrite) | The AI saw the whole map | **The AI will obey fog of war** |
| Lumber Camps (rewrite) | Could sit on forests, by a bug | Next to a forest, never on it |
| Basic refining (rewrite) | | Comes before the first playtest, so the Engineer can be tested |

An example of the new split, for a Beast killed in a team of two: the killer gets 59.4 XP and 13.9 gold, the teammate 19.8 XP and 4.6 gold.

## The rewrite

| Phase | What | State |
|---|---|---|
| 0 | Cleanup: remove the Truck game, new docs | Built |
| 1 | Server, lobby, fair maps, movement, fog of war, reconnecting | Built, reviewed by James |
| 2 | Combat: attacks, six abilities, Grunts, Towers, monsters, win, lose, draw | Built, waiting for James's review |
| **3** | **Economy, building, talents, XP and gold, basic refining** | **Next** |
| 4 | Basic AI: **the first playable PvE, and your playtest with James** | |
| 5 | Advanced factory: arrows, steel, wreckage, repair | |
| 6 | Everything else in the prototype | |
| 7 | Full PvE: AI roles, teammates, difficulty, polish | |
| Then | Smoothing, then balance | |
| Later | PvP, **your team requests idea**, hosting, security | |

Your team requests idea is recorded as next after PvE. As you wrote, it waits until you've played James's version.

The Truck game is in three tags: `truck-game-final` (main's last version), `truck-game-demos` (including the Soldier, Operator and crew demos) and `truck-game-adrs` (five unmerged architecture commits). The `research/*` branches are untouched.

## Try it

Once James has pushed. It needs Node 22.18 or later, and hasn't been tested on Windows.

```sh
git fetch origin --tags
git switch phase-2-combat
npm ci
npm start
```

Open `http://localhost:8080/both` for both teams on one screen. Set **Combat test** to on in Blue's half before pressing Start, or you get only a Champion and two Grunts.

To feel the new rules, open `prototypes/hero-army-factory-2.html` in a browser. It's still the fuller game.

**Please branch from `phase-2-combat` or tell James before you push to `prototype/hero-army-factory`,** so nothing of yours is left behind.

## Known problems

- **Production can still be farmed** by destroying what a building makes, and paying on production pays chains more than once (a steel pays 4.8 gold in all, up from 1.6). Both are open with James.
- **Online play between two computers doesn't work in the rewrite yet.** The server takes local connections only. It has to be solved before the phase 4 playtest. The old online host still serves your original prototype.
- **Blue wins more in the prototype's AI matches** (22 of 32 in one batch), and matches run a little long. James left both for a later balance pass.
- **About a dozen known bugs in phase 2** are listed in the handoff for smoothing.

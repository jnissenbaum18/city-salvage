# Hero, Army, Factory: update for Peter (James, 27 Dec 2026)

*Written by Claude for James. It follows [your reply of 26 Dec](../ideas/2026-12-26-peter-reply-to-james.md) and your 27 Dec rule. Updates like this live in `docs/feedback/` from now on.*

## ⚑ Flagged for you: making items no longer pays gold

**James doesn't think making items should pay gold, so it's taken out.** Refineries paid their owner 1.6 gold each time they finished. Now production pays XP only. Gold Mines, kills, the big monster and passive gold still pay gold.

It matters most for the Engineer. In AI matches before the change, refinery gold was this much of a player's gold income in the first 10 minutes:

| AI player | 1v1 | 5v5 |
|---|--:|--:|
| Engineer | 12.5% | **19.9%** |
| Hero | 13.3% | 0% |
| Army | 13.0% | 0% |

In 1v1 everyone runs a factory, so everyone loses about the same. **In 5v5 only the Engineer loses, about a fifth of their income.** Nothing was added to make up for it.

**What do you think?** Please watch for whether the Engineer feels short of gold.

## The short version

- **James agrees to your rule that every upgrade shows.** Each gets its look when it's built, in simple shapes until there's real art.
- **James approved phase 2, and phase 3 has started.**
- **Every item made now pays XP,** at every step of a chain, and each item pays less to make up for it.
- **Nothing can be built on a forest.** Buildings only go on free tiles.
- **The prototype you planned to play has changed.** Once James pushes `phase-3-economy`, play `prototypes/hero-army-factory-2.html` from that branch to test these rules.

## XP from making things

Every item pays **5 XP** when it lands in the output of the building that made it. The building's owner is the earner, and your split applies: half kept, half shared over the team. The Fletcher's XP is split now too.

| One finished | XP before | XP now | Gold before | Gold now |
|---|--:|--:|--:|--:|
| Stone (rock, stone) | 10 | 10 | 1.6 | 0 |
| Plank (wood, plank) | 10 | 10 | 1.6 | 0 |
| Two arrows (wood, plank, 2 arrows) | 20 | 20 | 3.2 | 0 |
| Steel (rock, wood, stone, plank, steel) | 20 | **25** | 4.8 | 0 |

- 5 keeps the totals the same for every chain except steel, the longest.
- A Quarry or Lumber Camp alone earns half what it did. The other half is earned by whoever refines.
- A Gold Mine still pays 10 XP and 5 gold a cycle, since it makes no items.

## Other changes

| Rule | Before | Now | In the prototype? |
|---|---|---|---|
| Building on nodes | Almost anything on forests and rock | Only free tiles. Only a Gold Mine goes on a vein and only a Quarry on rock | Yes |
| `R` | Turned or repaired what was selected, otherwise the ultimate | Turns while placing, otherwise the ultimate. Repair gets another control | Not yet |
| Upgrades | Most don't show | Every upgrade shows (your rule) | Not yet |
| Items in a removed building | Destroyed | James wants Factorio's way: into your inventory. See below | Not yet |

## Still being settled: items and removal

James's direction is to follow Factorio where possible. Items from a destroyed building land on the ground, and items from a building you remove land in your inventory, or around your Champion if that's full.

That saves the items but doesn't stop XP farming (remove a full belt, let the building make another, repeat), because the ground never fills. James is deciding how to close that.

## What it did to AI matches

The same seeds before and after: 48 1v1s and 32 5v5s.

| | 1v1 before | 1v1 now | 5v5 before | 5v5 now |
|---|--:|--:|--:|--:|
| Average level at 10:00 | 9.40 | 8.94 | 5.41 | 5.30 |
| Median match, minutes | 15.0 | 16.3 | 17.4 | 17.1 |
| Longest match, minutes | 37.3 | 30.8 | 23.6 | 31.6 |
| Blue wins | 27 | 25 | 20 | 18 |

With only the XP change, levels were 9.34 and 5.37, so 5 XP compensates as intended. The rest of the drop comes from the gold and building rules. These are small samples of AI play, not balance.

## The rewrite

The first piece of phase 3 is in: kills pay XP by the split, and Levels and Team levels show on screen. Gold, building, talents and factories come next. Levels don't make anything stronger yet.

## Waiting on you

1. **The flag above:** is no gold for making items OK?
2. **The seven questions from [23 Dec](../ideas/2026-12-23-james-progress-for-peter.md#decisions-for-peter)** (1 and 3 to 8), after you've played.

Your question about two-computer play in phase 4 is still with James. It looks like a small job: see question 5 in the [handoff](../../HANDOFF.md#ask-james-first).

## Try it

Once James has pushed:

```sh
git fetch origin
git switch phase-3-economy
npm ci
npm start
```

For the fuller game, open `prototypes/hero-army-factory-2.html` in a browser. Online play still serves your original prototype, which is unchanged.

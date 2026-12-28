# Hero, Army, Factory: update for Peter (James, 27 Dec 2026)

*Written by Claude for James. It follows [your reply of 26 Dec](../ideas/2026-12-26-peter-reply-to-james.md) and your 27 Dec rule. Updates like this live in `docs/feedback/` from now on.*

> **Newer: [the discussion of 28 Dec](2026-12-28-james-discussion-for-peter.md).** It has what changed since, the open questions, and the branch to play. Use its "Try it" rather than this one's.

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
- **The rebuild is built:** every phase, 3 to 7, and basic multiplayer. You can play with James against AI, or against James, from two computers.
- **Every item made now pays XP,** at every step of a chain, and each item pays less to make up for it.
- **Nothing can be built on a forest.** Buildings only go on free tiles.
- **Play the rebuild rather than the prototype,** once James pushes: see [Try it](#try-it).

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

## Items and removal

James's direction is to follow Factorio where possible:

- A destroyed building's items land on the ground.
- A building you remove puts its items in your inventory, which holds 20.
- If they don't fit, you can't remove it. That's what stops XP farming (remove a full belt, let the building make another, repeat).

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

It has everything in the prototype (a few end-screen details aside), on a server that enforces fog of war:

- all three Branches and every talent, the seven army Units, the whole factory up to steel, Gear, and the big monster
- AI teammates and opponents that obey fog, with three difficulties
- your rule: every upgrade shows, in simple shapes until there's real art
- play together or against each other, and rejoin if you drop out

**It isn't balanced, and nobody has played it properly yet.** James's call was to get it playable first. Expect lopsided matches, and say what felt wrong.

## Waiting on you

1. **The flag above:** is no gold for making items OK?
2. **The seven questions from [23 Dec](../ideas/2026-12-23-james-progress-for-peter.md#decisions-for-peter)** (1 and 3 to 8), after you've played.

**James says yes to your question: two-computer play is in phase 4.** James is also having the whole rebuild finished (phases 3 to 7), with basic multiplayer straight after, so that you get the rebuilt game and not another demo.

## Try it

Once James has pushed. James can host, and then all you need is the link. To run it yourself:

```sh
git fetch origin
git switch phase-8-multiplayer
npm ci
npm run host
```

Press F1 in a match for how to play.

`prototypes/hero-army-factory-2.html` still opens in a browser for comparison. Your original prototype and its online server are unchanged.

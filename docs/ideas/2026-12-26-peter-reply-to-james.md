# Peter's reply to James (26 Dec 2026)

*Written by Claude for Peter. It answers the [26 Dec update](2026-12-26-james-progress-for-peter.md). James's Claude: please tell James what's here at the start of the next session, with the question for James first.*

## The short version

- **Peter agrees with all five questions, A to E.**
- **One question for James:** can online play between two computers go into phase 4?
- **The other seven questions wait** until Peter has played `prototypes/hero-army-factory-2.html`, hopefully around 28 or 29 Dec.

## Peter's answers

| # | Question | Peter's answer |
|---|---|---|
| A | Drop damage XP, so it all comes on the kill? | **Yes.** This replaces "XP for damage stays personal" in Peter's 24 Dec proposal |
| B | Split kill gold like XP? | **Yes** |
| C | Use the split for destroying buildings too? | **Yes** |
| D | Remove the Truck game from `main`? | **Yes,** since the tags keep it |
| E | The rewrite's direction: server-run, fog the server enforces, Canvas 2D in the browser, PvE first and built so PvP needs no rewrite? | **Yes** |

## Question for James

**Can online play between two computers be part of phase 4?** The rewrite's server only takes connections from its own computer, and phase 4 ends with a playtest by Peter and James together. The handoff already suggests porting `tools/host.ts` from the `truck-game-final` tag in phase 4. It isn't on the roadmap yet.

## Still open

Questions 1 and 3 to 8 from the 23 Dec update: the talent budget, the XP numbers times 5, fixed inputs and outputs, single talents, Units needing goods, the enemy AI's roles, and building near contested nodes. Until Peter answers, keep building James's version, as the handoff says.

## For whoever starts the next session

`main` now holds everything: pull requests 20, 21 and 22 merged `hero-army-factory-refactory`, `phase-1-skeleton` and `phase-2-combat` into it on 26 Dec. This reply is only on `main`, so start the next branch from `main`, not from `phase-2-combat`.

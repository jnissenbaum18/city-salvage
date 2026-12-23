# Playtest scorecard

**Updated 23 Dec 2026 for the hero, army and factory game. Tentative until Peter and James agree.** It's a yardstick for deciding what to build next, and a proposed answer to GitHub issue #18 (what minimal design process should we use?). The version for the Truck game is in the git history.

## The goal in one sentence (draft)

> Three ways to be powerful, one base to share, and you win by combining them better than the other team.

## Score each line after a playtest

1 = not at all, 3 = sometimes, 5 = all match. Leave a line blank if the test couldn't show it.

| | Question | A 5 looks like | Score |
|---|---|---|---|
| **Threat** | Did the enemy force me to change my plan? | I saw what they were building and had to answer it, with calm in between | |
| **Choices** | Did I pick between good options? | I had to think about most upgrades, and no obvious best one | |
| **Growth** | Did I feel much stronger by the end? | I could do things late in the match that I couldn't do early | |
| **Clarity** | Did I know what to do, and why? | I never had to ask what something was for | |
| **Load** (new) | Could I keep up with everything? | Switching between champion, army and base felt good, not like too much | |
| **Teamwork** | Did the branches need each other? | Each branch gave the team something the others wanted, and we noticed | |
| **Replay** | Would I play again, and differently? | I already want to try another plan | |

Also write down the best moment, the dullest moment, and anything confusing.

## Predictions to check

Claude's ratings of the design on paper, from 23 Dec. **Nobody had played it yet.** If a playtest disagrees, the playtest is right.

| | Before the changes | Why | What was added for it |
|---|---|---|---|
| **Threat** | Strong | A rival team that grows, and a big monster both sides want | You see the enemy's upgrades, and each has something that beats it |
| **Choices** | Medium | Picking a branch was a choice, but the steps inside it weren't | Every step is a choice between two |
| **Growth** | Strong | Three branches, personal and team levels, bigger armies | |
| **Clarity** | Medium | The goal is clear, but there are three games to learn at once | Tips on what beats the enemy |
| **Load** | At risk | One person runs all three parts, and the changes add more to think about | Buttons you can't use yet are hidden |
| **Teamwork** | Medium, at risk | Everyone can do a bit of everything | Forge, trophies and looting. One player can't really test this |
| **Replay** | Weak to medium | The same map, and probably one best plan | A different map every match, and 8 ways through each branch's first 3 steps |

## How we use it

1. Play, then score every line before discussing it.
2. Pick the lowest score.
3. Make one or two changes aimed at that line.
4. Play again. Keep the change if the score goes up and nothing else drops much.

**Test for a new idea:** which line does it raise? If none, it waits.

## Log

| Date | Demo | Threat | Choices | Growth | Clarity | Load | Teamwork | Replay | Next change |
|---|---|---|---|---|---|---|---|---|---|
| 21 Dec | Operator (Truck game), Normal | weak | weak | weak | weak | not scored | not tested | weak | Earlier, growing raids; building upgrades; goal checklist |
| | Hero, army, factory, version 2 | | | | | | | | |

The 21 Dec row is Claude's reading of Peter's notes, not scores Peter gave.

## Three decisions to make first

| Decision | Suggested starting point | Agreed |
|---|---|---|
| What is the goal in one sentence? | The draft above | |
| What pushes back against the players? | A rival team that builds, levels up and attacks like you do | 22 Dec (Peter): a team run by the computer first, real teams later |
| What is the first full version? | One map size, one champion, three branches, teams of players against the computer | 22 Dec (Peter): the first demo is one player with a small version of all three branches ([spec](ideas/2026-12-22-hero-army-factory-spec.md)). The first full version is still open |

## Where the questions come from

- **Threat, Choices and Clarity:** Raph Koster, [Game design is simple, actually](https://www.raphkoster.com/2025/11/03/game-design-is-simple-actually/). Our short version: fun comes from getting better at problems you can't fully predict.
- **Load:** the "flow" idea in Jesse Schell's *The Art of Game Design*: neither boring nor overwhelming (from memory, not checked against the book). Added because Peter asked how to make the game less overwhelming.
- **Growth and Teamwork:** Peter's goals of a power fantasy and of merging different playstyles ([design session notes](ideas/2026-12-21-peter-design-session.md)).
- **Replay:** the replayability research of 21 and 22 Dec. Variety has to change your decisions, not only where things are placed. The evidence is thin, so treat this as a working guess.
- **The one-sentence goal:** Schell's "essential experience" (also from memory).

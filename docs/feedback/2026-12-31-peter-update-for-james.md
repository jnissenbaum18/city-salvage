# Peter's changes of 31 Dec, for James to approve

**The Hero and Army now have a bigger world to fight over, and a match has a beginning, a middle and an end.** All of it needs your OK. Your Towers, the factory, prices and income are unchanged.

> **It's all in `main` to try.** Neither of us has played the newest parts (3, 4 and 10) in a real match yet, so expect rough edges.

## How to play it

1. `git switch main`, `git pull --ff-only`, `npm ci`, `npm start`, then open http://localhost:8080.
2. In the Lobby press **3v3 Roles**, pick your Role, then **Wild land** or **Open land**, and start. Computer players fill the other seats.
3. To jump ahead: Esc, Menu, Dev mode. Under Match there are buttons for the little boss and the monster lord.

## Two versions to compare

Both are in the Lobby under **3v3 Roles**, next to each other:

| | Open land | Wild land |
|---|---|---|
| Map | Yesterday's, 136 by 85 tiles | New, 240 by 150 tiles |
| Rivers and mountains | None | Yes, with two or three crossings on each side |
| Monsters | Camps come back, a wave every 4 minutes, a big monster every 3 | The new plan below |
| Roles, heroes, recall, signals | Same in both | Same in both |

## What needs your yes

| # | Change | Where | State |
|---|---|---|---|
| 1 | **Rivers and mountains.** Mountains also block sight, so armies can hide behind them | Wild | Built |
| 2 | **Guarded crossings.** A Brute and two Beasts shut each one. Beaten once, it's open for good, for both Teams | Wild | Built |
| 3 | **Cleared Camps stay cleared.** Your flag goes up and you see the area. The other Team can take it by standing there for 5 seconds. The Hero can recall to a crossing you own: press B, then click its flag. Camps further out are tougher and pay more XP | Wild | Built |
| 4 | **The monster lord.** He owns the land and sends small groups of minions at both bases every 30 seconds. A little boss comes at 8:00, then he comes himself and the minions stop. Beating him gives your Team 3 minutes of much stronger attacks (1.4 times the damage, 2 times against buildings) | Wild | Built |
| 5 | **The Hero is a demigod:** a raid boss to an army, a real fight for another Hero, and scared of big Camps early on | Both | Built |
| 6 | **The Bulwark is a tank** that wins by outlasting. The Captain does more damage | Both | Built |
| 7 | **Recall.** The Hero stands still for 5 seconds and is home. Free, then a 30 second wait | Both | Built |
| 8 | **Signals.** Hold Alt and drag: Attack here, On my way, Careful. The Army player can send everyone with one click, and AI armies answer | Both | Built |
| 9 | **AI armies fight the other Team** instead of dying to Camps | Both | Built |
| 10 | **Monsters are 3D models now,** the Thornbeasts. In a fight the claw goes up and the eyes turn orange just before the next hit | Both | Built |

## How a match on wild land should go

1. **Early, against monsters.** The Hero fights minions and nearby Camps, the Army and Engineer build up.
2. **Middle, a mix.** Crossings open, the armies meet, and the little boss is worth fighting over.
3. **Late, against each other.** The minions stop, the monster lord arrives, and whoever beats him pushes for the win.

## What it means for the Engineer

- **Your work isn't touched,** but the minions will test your Towers more often than today's waves. If that feels wrong, we change the minions, not the Towers.
- **More land means longer Belts.** Richer iron, coal and gold lie beyond the rivers.
- **Bridges, mini-Cores and building at a captured Camp** would fit here. We've left those for you.

## Still open

- Minions break gold mines and other buildings on their way, and AI Engineers rebuild them in the same place.
- On the matches measured so far, no AI army had built a siege engine by minute 14, and both Cores were still at 100%. Bases don't fall early enough yet.
- None of this is balanced. It's for finding out which version is more fun.
- The twelve questions in [the list for you](https://github.com/jnissenbaum18/city-salvage/issues/82) still stand. The first four are best settled before we play.

---
*Written by Claude at Peter's request, 31 Dec 2026.*

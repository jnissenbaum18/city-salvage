# Smaller scope: top-down co-op (Peter and James, 22 Dec 2026)

> **Parked, 26 Dec 2026: this is about the Truck game.** Kept as a record; don't build from it. The files it mentions are in the `truck-game-*` git tags. See [HANDOFF.md](../../HANDOFF.md) for the current game.

Decided by Peter and James on their call, as reported by Peter. This is the scope **for now**. Everything it sets aside is parked below, not dropped.

## Decided

- **One view.** Everyone plays top-down, in the Operator's RTS view. No first person or third person.
- **One Operator.** One player is the RTS player and runs the Cab, as discussed before.
- **The other players each play a role,** such as Soldier, Miner or Engineer, in that same top-down view.
- **Co-op against the computer only.** The main enemy is the Stranded.
- **The feel:** Deep Rock Galactic meets a zombie rush game, but fun, not dark or depressing.

## Direction, still being worked out

- The Stranded might build things too, instead of only rushing at you with their bodies.

## Order of work

1. Update the Operator demo to this scope.
2. Peter plays it and gives feedback, and we repeat until it feels good. First goals: the Operator feels really smooth, the combat makes sense, and the game is challenging.
3. Push it so James can play.
4. A couple of weeks of tuning the feel.
5. Then the look and details of the characters.

## Parked, to come back to

| Parked | Where it's written down |
|---|---|
| First person for the Ground Players | `prototypes/soldier-only.html`, source in `prototypes/soldier-src/` |
| Third person for some Suits, and "the Suit decides your view" | [Design session](2026-12-21-peter-design-session.md), "Third-person view for some roles" |
| Teams against teams, forced contact, "defeat the enemy" as a mode | [Design session](2026-12-21-peter-design-session.md), "Peter's answers", and GitHub issues #2 and #12 |
| Joining the Operator demo and the first-person demo into one match | No longer needed at this scope |
| Driving the Truck from behind (Drive Mode) and other first-person details | [Glossary](https://github.com/jnissenbaum18/city-salvage/blob/truck-game-final/GLOSSARY.md), which still describes the original, larger game |
| Board-game mechanics to borrow | [Mechanics list](2026-12-22-board-game-mechanics.md) |

Not parked: the Operator as a support player, the Cab rules, Suits as roles, bases that pack up and move, Drop-offs, and the [playtest scorecard](../scorecard.md).

## Peter's answers on the next demo (22 Dec)

> **On hold.** Peter and James are discussing [another direction](2026-12-22-hero-army-factory.md). Nothing below has been built.

1. This version is Operator only. The computer plays the other roles.
2. Add a computer-played Engineer. Open: what the Miner does once the Engineer builds the field camps.
3. The Stranded gather Wreckage and build outposts that grow and send the raids. Destroying an outpost stops its raids.
4. Drop the Crawlers. Keep the rare drop-pod machines and the bosses.
5. The goal is still to build and launch the Rocket, with one huge final attack from the outposts that are left. Losing the Truck still means Defeat.
6. The Operator stays a support player, with a Unit cap of about 20 to 25.
7. A match takes 15 to 20 minutes. Normal should often beat you at first.
8. The Stranded are funny scavengers who drop their loot and run away when beaten.

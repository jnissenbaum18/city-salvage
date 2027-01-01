# Notes from a design chat with a friend (14 Dec 2026)

> **Parked, 26 Dec 2026: this is about the Truck game.** Kept as a record; don't build from it. The files it mentions are in the `truck-game-*` git tags. See [HANDOFF.md](../../HANDOFF.md) for the current game.

Status: **ideas, not decisions.** Nothing here overrides [HANDOFF.md](https://github.com/jnissenbaum18/city-salvage/blob/truck-game-final/HANDOFF.md) until it is settled. Several notes clash with decisions already made; the table below says which. Each clash is a question for the wayfinder map, not something to build yet.

In the notes, "FPS player" means a Ground Player and "RTS player" means the Operator (see [GLOSSARY.md](https://github.com/jnissenbaum18/city-salvage/blob/truck-game-final/GLOSSARY.md)).

## The notes as written

- NPCs running around that you can kill to get some points, but not all the points?
- The Operator can change during the course of the game.
  - Can nobody be the Operator? Then what happens? It would need some kind of AI to control it, but inferior to a player doing it.
- Tech trees.
- Ground Players can gather resources, bring them back to the base, and mine manually.
- A Ground Player could take a branch that isn't combat: resource gathering, like a support player.
- Space suits for this: combat suits, gathering suits, and so on.
- Suits can be upgraded, so Ground Players get stronger over time.
- Ground Players can craft better weapons, more ammo and better ammo on the Truck.
- It would be super cool if the game were balanced well enough that an RTS player could go 1-v-1 with a non-RTS player and it would feel fair and competitive.
- Factions with minor differences, not major ones (more like Age of Empires II than StarCraft). Needs more thought; don't decide now.
- **The main differentiator is RTS + FPS. Don't add a bunch of other stuff; make that part shine.**

## How each note sits against what's decided

| Note | Fits / clashes | What it touches in HANDOFF.md |
|---|---|---|
| Kill NPCs for points, but not all the points | **New.** There is no score; Salvage is the only currency. "Points" needs a meaning: Salvage drops from enemies? A score? | Enemies (pass 5, not designed yet); Salvage |
| Operator can change during the game | **Already so.** Any player can take the Cab; leaving is instant. | Truck and Operator |
| Nobody as Operator → weaker AI Operator | **Clashes.** Today the Truck never moves with an empty Cab, and Queues and Units carry on with their last orders. An AI Operator is new. | Truck and Operator; Match ("a single player acting only as Operator must be able to win") |
| Tech trees | **Fits.** Already planned for pass 4; the three Research entries are placeholders. | Research |
| Ground Players gather and mine manually | **Clashes.** Only Robots can break down Wreckage. Ground Players can already carry Salvage and loot, but not mine. | Salvage, Fabrication and Research |
| Non-combat support branch for Ground Players | **New.** Ground Players have no classes or roles today. | Ground Players; Gear |
| Space suits (combat, gathering…) | **New, but close.** Armor is Gear with Upgrade Slots. A suit could be armor with a role. | Gear; Upgrades |
| Upgrade suits so Ground Players grow stronger | **Fits** armor Upgrades, if suits are armor. | Gear; Upgrades |
| Ground Players craft weapons and ammo on the Truck | **Clashes.** Only the Operator uses the Fabricator; Ground Players make Build Requests. | Truck and Operator; Fabrication |
| 1-v-1 RTS player vs non-RTS player, fair and competitive | **Biggest clash.** The game is co-op against AI enemies; nobody plays against anyone. This reads as PvP, team vs team, or one player's Operator against another's Ground Player. | Match (co-op, 1–5 players vs AI) |
| Factions with minor differences | **New.** Only meaningful with teams facing each other, or as a loadout choice in co-op. Deferred by the notes themselves. | Match |
| RTS + FPS is the differentiator; don't add more | **Fits** the core idea ("the Truck and its Scanner are the core idea"). Use it as a filter on every other note. | The idea |

## The question that decides the rest

**Is City Salvage still co-op against AI, or does it become (also) player-versus-player?** The 1-v-1 note, factions, and possibly "points" all point to PvP. Ground Player mining, suits and crafting fit either way. Settle this first.

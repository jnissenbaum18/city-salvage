# How strategy games answer a right-click

**What other games show and do when you give an Order, what feels weird about ours, and five answers to try.** Researched and written by Claude for Peter, 30 Dec 2026, for [ticket 65](https://github.com/jnissenbaum18/city-salvage/issues/65). Peter picks one, and the others are deleted.

## In short

1. **Every game answers at once, before the Unit does.** The mark is there to say "heard you", not to show where the Unit is.
2. **The mark is short, small and lies on the ground.** A click on something lights up the thing, and not the ground.
3. **The pointer says what a click will do before you press.** This does more than the mark to tell an attack from a walk.
4. **Lines and flags are for queued Orders,** or only while a key is held. Shown all the time they clutter.
5. **Players complain about silence, not about plainness:** a click that shows nothing gets clicked again.

## What each game does

Confirmed means a source below says it, or its code does. Where I only remember it, the table says so.

| Game | The mark on the ground | Pointer and target | Holding the button, lines and queues |
|---|---|---|---|
| **League of Legends** | From memory: small arrowheads close in on the point, green for a walk. One video's cover picture shows a small red mark of arrowheads | A bright arrow with a dot under it that turns red over an enemy. Riot changed it because the old one [was lost against the ground](https://comicbook.com/gaming/news/league-of-legends-new-cursor) | No line. Holding to steer: from memory |
| **Dota 2** | From memory: green arrowheads, red for an attack | Allies glow green and enemies red under the pointer, by a [Liquipedia page](https://liquipedia.net/dota2/Game_Settings) I saw only as a search extract | A setting repeats the click while the button's held, every quarter of a second by a search extract. [Players like it](https://steamcommunity.com/app/570/discussions/0/365172408529734251) for saving clicks |
| **Heroes of the Storm** | A small animation, which [a laggy server repeats over and over](https://us.forums.blizzard.com/en/heroes/t/auto-repeat-right-mouse-click/37904), a player says | Not found | Holding keeps your hero walking, by the same thread |
| **StarCraft II** | Not confirmed | Right-click on an enemy attacks, and [a miss is a walk](https://news.blizzard.com/en-us/article/4552956/game-guide-basic-unit-controls) | [Shift queues targets](https://news.blizzard.com/en-us/article/4552957/game-guide-unit-control), and they're fought in order |
| **Warcraft III** | An answer that a player calls [much like Age of Mythology's, without a sound](https://forums.ageofempires.com/t/feedback-when-moving-units-via-minimap/221054) | From memory: a target's ring blinks | Shift queues, from memory |
| **Age of Empires II** | Something shows, since its absence is [reported as a bug](https://forums.ageofempires.com/t/when-i-have-units-selected-and-i-right-click-a-destination-nothing-happens-and-there-is-no-visual-indicator-that-i-gave-a-command/252187). What it looks like isn't confirmed | Not confirmed | A flag at every queued point, but [none for a single Order](https://forums.ageofempires.com/t/waypoints-not-shown-when-there-is-only-one-action/119625), which one player finds inconsistent |
| **Age of Empires IV** | Not confirmed. A help page on flags exists, but wouldn't load | Not confirmed | An Order on the minimap [had no sound and no mark there](https://forums.ageofempires.com/t/feedback-when-moving-units-via-minimap/221054), so a player couldn't tell if it was heard |
| **Command & Conquer,** as rebuilt in [OpenRA](https://github.com/OpenRA/OpenRA) | A short flash, [80 ms a picture](https://github.com/OpenRA/OpenRA/blob/bleed/mods/cnc/sequences/misc.yaml) | The target itself [flashes white twice](https://github.com/OpenRA/OpenRA/blob/bleed/OpenRA.Mods.Common/Traits/World/OrderEffects.cs). A [pointer for each thing](https://github.com/OpenRA/OpenRA/blob/bleed/mods/ra/cursors.yaml) you can do, and one for what you can't | A line from each Unit to where it goes, [for 2.4 seconds](https://github.com/OpenRA/OpenRA/blob/bleed/OpenRA.Mods.Common/Traits/Render/DrawLineToTarget.cs). It can be always, only on a key, or off |
| **Company of Heroes 2** | From memory: a dot where each soldier will stand, colored by its cover | A yellow arrow over what can be climbed | [Holding and dragging turns the way they'll face](https://www.feralinteractive.com/en/manual/companyofheroes2/1.2.3/steam/). Shift queues |
| **0 A.D.** (free, open code) | A marker that's [gone after half a second](https://github.com/0ad/0ad/blob/master/binaries/data/mods/public/simulation/templates/special/target_marker.xml) | [A pointer for each action](https://github.com/0ad/0ad/blob/master/binaries/data/mods/public/gui/session/unit_actions.js): attack, repair, gather, guard, and "no" | For a drawn line, several markers along it |

### How fast

- **Under a quarter of a second, nobody noticed the wait** in Age of Empires' own tests, and a steady wait was better than a shorter one that varied: [its programmers' article](https://www.gamedeveloper.com/programming/1500-archers-on-a-28-8-network-programming-in-age-of-empires-and-beyond).
- **A mark in the browser needs no server,** so it can answer at once while the Unit waits for the rules. That is my reasoning, not a source's.

## What feels weird about ours

1. **Two marks for one click.** A white ring shrinks where you clicked, and a second ring, green and smaller, pops up when the server answers. It stays until your Champion arrives.
2. **It looks like something else.** Rings already mean selected, Champion, slowed, hurried and shielded. This is one more.
3. **It ends where it's most visible.** It shrinks at an even speed, never fades, and vanishes at 450 ms.
4. **On an enemy it's in the wrong place.** It's drawn on the ground under the pointer. Click a Giant's face, and the ring is behind the Giant.
5. **Belts and buildings cover it,** so on a factory floor there's often no answer at all.
6. **The pointer never changes,** so you find out after the click whether it was an attack.
7. **A click that does nothing looks like one that worked:** Builders sent at an enemy, or your Champion while it's down. A click on a rock is marked on the rock, and your Champion stops beside it.
8. **Nothing sounds, and the minimap shows nothing.**
9. **Nothing moves for a moment.** Measured over 24 clicks, with the server on the same laptop, from the press to the first movement on screen:

| | Quickest | Typical | Slowest |
|---|---|---|---|
| First movement at all | 25 ms | 63 ms | 165 ms |
| 3 pixels, where you'd see it | 76 ms | 120 ms | 182 ms |

   The rules run 30 times a second, but the screen hears only 10 times, so the wait changes with every click. A friend's connection adds its own delay on top.

10. **Holding the button does nothing for your Champion,** where a League or Dota player expects it to follow. With several Units, holding for 130 ms and moving 24 pixels draws a line instead. A quick flick of the mouse after a click can do that by accident. I left it alone.

## Five answers to try

**In the Menu, by name.** Arrows is what everyone starts with (Peter, 30 Dec), and all five stay for playtesters to try. Or add `?orders=3` to the address. The browser remembers it. The shrinking ring there was before is gone.

| | Idea | Walk | Attack | Building or item | Group | Pointer | Sound | Holding, with one Unit |
|---|---|---|---|---|---|---|---|---|
| **1. Arrows** | Nearest to League and Dota | Four arrowheads close in | Red, on the diagonals, and the enemy lights up | Gold, round the building | The same, wider | Sword, hammer | A tick | Follows, a new mark four times a second |
| **2. Quiet** | Nearly invisible | A speck. Your Unit's own ring glints | The enemy lights up, with a thin ring | Thin corners | Every ring glints | Crosshair, hammer | None | Follows, with no marks |
| **3. Thread** | Command & Conquer's lines, but brief | A line runs out from your Unit and is drawn in after it. A small diamond stays until it arrives | Dashed, ending in a cross | Ends in a square | A line from each | Small sword, hammer | A short rise | The line bends with the pointer |
| **4. Footprint** | Company of Heroes: the place, not the click | A disc your Unit's own size, there until it arrives | Spikes round the enemy | The building's own shape | The area they'll fill | Ring, crosshair, hammer | A low thud | The disc moves about, and letting go sends |
| **5. Brackets** | You know before you press | Corners snap shut | On its point, already open when you point at an enemy | Square, already open when you point | The same, wider | Always a plain arrow | A click like a latch | Follows, corners under the pointer |

**The same in all five:**

- The mark is drawn in the first frame after the press: 6 ms later in a typical click, and 15 at most, over 16 clicks.
- **Whoever you sent turns and leans that way at once,** for a quarter of a second. They don't move: where they are stays the server's to say.
- A mark on an enemy stays with it as it walks.
- An attack always has another shape than a walk, and never only another color.
- **A click that does nothing gets a small gray cross** and a low sound, and the pointer says so before.
- A click on a rock gets that cross on the rock, and the mark beside it, where your Champion really stops. On ground your Team has never seen, nothing is given away.
- The minimap shows a small mark for 0.7 seconds.

## Which I'd pick

**1, Arrows.** A League player has nothing to learn, it's gone in under half a second, and it's the clearest of the five in a crowd. The enemy lighting up does most of the work of telling an attack from a walk.

**If it's still too much, 2.** It has the same lean and the same light on the enemy, with almost nothing on the ground.

- **3** shows best who is going where, but forty lines at once are a lot.
- **4** is the best for a large army, and heavy for a hero clicking three times a second.
- **5** says most before the press, but it draws on every enemy you pass over.

**A mix is easy:** 1 for a Champion and 4's area for a group, for example.

## What would need a change to the rules

Described only, and not built.

- **Queued Orders with Shift.** The server keeps one task for each Unit. It would need a list, and a flag for each point while Shift is held.
- **Where each of a group will stand, on a plain move.** Only the server works that out, so 4 shows the whole area. For an attack-move and a drawn line the browser has the same rule already. Moving it to `src/sim/shared/` would do it.
- **A quicker first step.** Sending 20 updates a second instead of 10 should take about 25 ms off the typical wait, by reckoning and not measured, for about twice the traffic.

## What I couldn't confirm

- **How the marks in League, Dota 2, StarCraft II, Warcraft III and Age of Empires look.** Makers' pages and wikis don't describe them. I saw stills in an image search, and no video. Watch a minute of each before leaning on that column.
- **Which sounds they play** on an Order.
- **Several pages refused to load:** the Liquipedia settings page, Age of Empires' help page on flags, and a report of Riot's attack-move circle.

# How MOBA, RTS and factory games lay out their screens

**What good match screens have in common, and three styles for our three Roles.** Researched and written by Claude for Peter, 29 Dec 2026, for [ticket 53](https://github.com/jnissenbaum18/city-salvage/issues/53). Nothing here is decided: Peter picks from the pictures.

## What we should take from it

1. **Put what you use in a fight at the bottom middle, and what you plan with round the minimap.** That is how Riot split League of Legends in 2015.
2. **Give the map the room.** Dota 2 shrank its bars for this in 2016. Age of Empires IV players complain that its panels take a third of the screen.
3. **The Army needs every queue in view at once,** without selecting buildings. Command & Conquer 3 did it with production tabs. Players ask for the same in Age of Empires IV.
4. **Say when something is idle or stuck,** at the edge of the screen and on the thing itself. StarCraft II has an idle worker button, and Factorio puts a warning icon on the machine.
5. **Show the key on every button.** Buttons teach new players, and keys serve the ones who know them.
6. **The Engineer needs a fixed bar of buildings, with rates one step away.** Factorio's bar is always there. Its production figures open in a window, which hides them from new players, so ours are always shown.

## What each game does

| Game | Always on screen | Only when needed | Why, or what people say |
|---|---|---|---|
| **League of Legends**, 2015 | Abilities, items and buffs at the bottom middle. Scores, time and team by the minimap | Scoreboard on Tab, detailed stats on C | Riot grouped things by when players use them. Opinion was divided, and the scores moved back to the top right [1, 2] |
| **Dota 2**, 7.00 | A smaller top bar and hero panel, and the shop button | Teammates' health and mana on Alt. Other Units open at the side, so you keep control of your hero | More of the ground in view [3] |
| **StarCraft II** | Idle worker button above the minimap, and a panel of commands with their keys | Health bars, on Alt | Numbered groups are quicker than the mouse [4]. One critic says managing a base leans too hard on that same skill [5] |
| **Command & Conquer 3** | Sidebar: minimap, money, production tabs and what's selected. Common orders along the bottom | Special powers, as you earn them | You can run all production without numbered groups [6] |
| **Age of Empires IV** | Resources, minimap, and one queue for every building | | Players want the panels smaller, and a clearer sign of idle villagers [7, 8] |
| **Factorio** | A bar of 10 slots a row at the bottom, which you fill yourself. Alerts beside it | Production figures, on P | Players remember the slots they set [9]. Warnings stay on the machine until it's fixed [10] |

## What each Role has to see

| Everyone | Hero | Army | Engineer |
|---|---|---|---|
| Clock, next wave, big monster | Health, level, XP | Each kind of Unit: how many, how hurt, its key | Every building, its price and what it needs |
| Your gold | Four abilities, their keys and waits | Every place that trains, and what's idle | What's made and used each minute |
| Minimap | Items and the shop | What each Unit costs, and what's missing | Builders, and who's idle |
| Teammates, and what they're asking for | Talent waiting to be chosen | Population | The picked building's recipe, fuel, and why it stopped |
| What needs you now | Who you're fighting | Attack, Rally, Stop | Remove, Repair, Turn |

## The three styles

The same match, at the same moment, in all nine: a real 3v3 played by AI on the bigger map, with some Units placed by hand. Pictures of Units, buildings and goods are the game's own.

### A: Console

Everything sits in one panel along the bottom, in the same place for all three Roles, as in StarCraft. You always know where to look. It takes about a quarter of the screen.

![A, Hero](role-interfaces/A-hero.jpg)
![A, Army](role-interfaces/A-army.jpg)
![A, Engineer](role-interfaces/A-engineer.jpg)

### B: Floating

Small cards round the edge, and details open beside what you click, after Dota 2 and League of Legends. It shows the most map, but there are more places to look, and cards can cover what's behind them.

![B, Hero](role-interfaces/B-hero.jpg)
![B, Army](role-interfaces/B-army.jpg)
![B, Engineer](role-interfaces/B-engineer.jpg)

### C: Sidebar

One column on the right does the managing, and quick keys sit under the map, as in Command & Conquer. Every queue and building is in view at once. It takes about a fifth of the width, and the Hero needs it least.

![C, Hero](role-interfaces/C-hero.jpg)
![C, Army](role-interfaces/C-army.jpg)
![C, Engineer](role-interfaces/C-engineer.jpg)

**Claude's pick: B,** with C's Training list for the Army. The map comes first, as James asked on 28 Dec, and B has the least to shrink in a small window.

## What isn't settled

- **James's 1030x458 window hasn't been drawn.** These are 1600x900. A's console and C's sidebar would have to fold up there.
- **Made up for the pictures:** Hero items other than the sword and armor, their prices, messages between teammates, rates each minute, a Repair button and some keys.
- **Towers are shown with the Engineer.** Who builds them is still being decided in [ticket 42](https://github.com/jnissenbaum18/city-salvage/issues/42).
- **Colors and lettering are only there to tell the styles apart.** The theme is James's to decide, in [ticket 43](https://github.com/jnissenbaum18/city-salvage/issues/43).

## Sources

1. [Riot's developers on the 2015 HUD, collected by Surrender at 20](https://surrenderat20.net/2015/06/red-post-collection-hud-update-to-pbe.html?m=0)
2. [Ten Ton Hammer on patch 5.15](https://www.tentonhammer.com/news/revamped-hud-will-be-heading-to-ranked-games-in-5-15-patch)
3. [Valve on the Dota 2 7.00 HUD](https://www.dota2.com/700/hud/?l=english)
4. [Blizzard's StarCraft II guide to control groups](https://news.blizzard.com/en-us/article/4552955/game-guide-special-control)
5. [Josh Bycer, The Three Layers of Control in Strategy Games](https://www.gamedeveloper.com/design/the-three-layers-of-control-in-strategy-games-), and his [UI dos and don'ts](https://www.gamedeveloper.com/design/ui-strategy-game-design-dos-and-don-ts), for points 4 and 5 at the top
6. [Worthplaying on Command & Conquer 3's interface](https://worthplaying.com/article/2006/10/17/news/37076-command-conquer-tiberium-wars-user-interface-details-screens/), a promotional piece
7. [Age of Empires IV wish list, 2022](https://forums.ageofempires.com/t/qol-improvements-i-expect-for-age-of-empires-4-first-anniversary-and-beyond/204010), one player's opinion
8. [What should Age of Empires IV improve?](https://forums.ageofempires.com/t/what-should-age-of-empires-iv-improve/233172?page=28), read only as search extracts
9. [Factorio's new quickbar](https://www.factorio.com/blog/post/fff-278), with the [quickbar](https://wiki.factorio.com/Quickbar) and [production statistics](https://wiki.factorio.com/Production_statistics) wiki pages
10. [Factorio wiki: alerts](https://wiki.factorio.com/Alerts)

Pages on Stormgate, the Command & Conquer remaster and a designer's review of Dota 2 wouldn't load, so nothing here rests on them. No game was played for this.

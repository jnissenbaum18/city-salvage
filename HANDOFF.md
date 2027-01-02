# Hero, Army, Factory: handoff

## Start here

**Everything finished by 1 Jan is in `main`.** That's the first five parts of the 3v3 demo, listed under [Done](#done): the Hero's items, Relics, army upgrades, formations, a map that starts black, solid terrain, dev mode and Invite friends. Peter approved the merges, on 31 Dec before playing the newest part, so that James could playtest it that evening. None of it is code-reviewed by people, balanced, or played in a scored match. Keep this section current at the end of every session.

**On the branch `simpler-factory`, not merged:** James's simpler factory of 1 Jan, all three steps. [What it built](#what-the-simpler-factory-built). Peter is asked to review it in a pull request: see [the note for him](docs/feedback/2027-01-02-simpler-factory-for-peter.md).

1. **Start from `main`.** The newest thing in it is wild land, the host's pick in the Lobby for 3v3 Roles: rivers and mountains, guarded crossings, Camps a Team owns, the monster lord and the Thornbeasts. **All of it waits for James's OK:** [what to look at](docs/feedback/2026-12-31-peter-update-for-james.md). With it came Heroes as demigods, recall, signals, Relics in chests, AI teammates that answer requests, and ten sound effects. The fourth part before it brought the Army player's abilities on Q, W, E and R (ticket 66), finds on the map (ticket 38), and 20 Levels with both talents of a row for 3v3 Roles. Peter has played it. The Captain is drawn from a 3D model. **Music is on hold until Peter restarts it** ([ticket 83](https://github.com/jnissenbaum18/city-salvage/issues/83)). **Towers are James's to decide** ([ticket 42](https://github.com/jnissenbaum18/city-salvage/issues/42)) and work as in today's game. **Still open:** a whole match over the internet through Invite friends.
2. **Install and check:** `npm ci`, `npm run check`, `npm run scenarios` (1062, about five to twenty minutes). Needs Node 22.18 or later.
3. **Play:** `npm start`, then http://localhost:8080. **To play with someone else,** press Invite friends in the Lobby for a link that works over the internet, or use `npm run host` on the same network. **To set up any situation:** Esc, Menu, Dev mode. Everyone in the match can use it.
4. **Next: the 3v3 demo, one Role each.** Peter and James played together over the internet on 29 Dec, had a great time, and agreed on this. **Read [the plan](docs/feedback/2026-12-29-3v3-demo-plan.md), then take a ticket from [the milestone](https://github.com/jnissenbaum18/city-salvage/milestone/1)** that's assigned to the person you work for and isn't blocked. Don't balance: James said again on 28 Dec that it isn't worth it at this stage.
5. **Ask James what's open in [Ask James first](#ask-james-first).**
6. **Getting work to and from James's repo:** follow [docs/james-git-sync.md](docs/james-git-sync.md). Don't invent another way.
7. **What was built last, and every question for Peter:** [the evening update, 28 Dec](docs/feedback/2026-12-28-evening-update-for-peter.md). **The big one is what a team does without an Engineer.** **Peter's first playtest, set out for a discussion with James, is in [the note of 29 Dec](docs/feedback/2026-12-29-peter-playtest-to-discuss.md)**: what came of it is in its last table and in the 3v3 plan. Look in `docs/feedback/` for replies. Who decided what is in [siege and Walls](docs/feedback/2026-12-28-siege-and-walls.md) and [heroes and chains](docs/feedback/2026-12-28-heroes-and-chains.md).

### Done

| Phase | Branch | What exists | Reviewed by James? |
|---|---|---|---|
| 0. Cleanup | `hero-army-factory-refactory` (off main, with Peter's prototype branch merged in) | Truck game removed and kept in three tags. New docs. James's prototype has the 26 Dec rules: the split, pay on kill, pay on production, the removal lock | Went on to phase 1 |
| 1. Skeleton | `phase-1-skeleton`, on top of it | Server, lobby, fair seeded maps, movement, fog of war, reconnecting, a Menu with edge scrolling | Yes, with changes, all made |
| 2. Combat | `phase-2-combat`, on top of that | Five structural fixes, then attacks, abilities, Grunts, Towers, monsters, respawns, Siege time, win, lose and draw | Approved, 27 Dec |
| 3. Economy and basic refining | `phase-3-economy` | Gold, XP and Levels, every talent whose effect exists, placement, Builders, training, Belts and basic refining, inventories, upgrade looks, the panels | **Not yet:** review waived until the rebuild is done |
| 4. Basic AI | `phase-4-ai` | Computer players that play from a View, difficulty, takeover for someone who drops out, `npm run host` | **Not yet:** review waived |
| 5. Advanced factory | `phase-5-factory` | Splitters, Underpasses, arrows, Archer Towers, steel, Wreckage and repair, and AI that runs arrow and steel lines | **Not yet:** review waived |
| 6. Full content | `phase-6-content` | Seven army Units, every talent, Gear and the Forge, the big monster and Trophies, looting | **Not yet:** review waived. Talent budget still waits for Peter |
| 7. Full PvE | `phase-7-pve` | AI teammates' roles (a Lobby setting gives them to opponents too), pause, speed, sound, alarms on the minimap | **Not yet:** review waived. No balance runs or scored playtest, so the prototype isn't retired |
| 8. Basic multiplayer | `phase-8-multiplayer` | Together against AI and against each other over a network, rejoining by reload or reopening, slow connections catch up | **Not yet:** review waived |
| Playtest fixes | `playtest-fixes` | The Build menu closes on choosing, the compact interface, and three bug fixes | Interface approved. The three fixes were asked for, not yet played |
| Heroes and chains | `heroes-and-chains` | Five heroes, iron, coal and nine new buildings, AI that uses both, and bugs 4, 13 and 16, with 14 improved | **Not yet** |
| Breaking bases | the same | No Siege time, Trebuchets, the big monster's bonus against buildings, Walls you carry, logs as fuel, the game map | Asked for, and played against AI. The details aren't confirmed |
| A better look | the same | Light, shadows and textured ground, faster than before, and Simple graphics in the Menu | James chose it after seeing a try |
| Camps and inventories | the same | Up to 18 Camps that come back in 40 seconds, and buildings you see inside and drag items in and out of | The dragging works for James. Camps not commented on |
| 3v3 demo, first part | `train-at-core`, `monster-waves`, `bigger-map`, `talent-tree` (PRs 46, 47, 51, 57) | The Core trains one of each Unit at a time, waves attack both bases from 4:00, 3v3 and up is played on 120 by 75 tiles, and the talent page is a tree with a label on every talent | **Not yet.** Peter played it and approved the merge, 29 Dec |
| 3v3 demo, second part | `dev-in-game`, one PR in place of 45 and 67 to 72 | Ten items for the Hero in three tiers, with 4 places. Relics from strong Camps and one weak one. Three upgrades for each kind of Unit, beside training. Formations, number keys for each kind, and a start of 6 Grunts and 4 Archers. A black map until it's explored. Solid Nodes: iron and coal as pits, the rest as mounds. Dev mode in every match. Invite friends. Five right-click options, with Arrows as the default. Click or point at anything for details, a Remove button, a forged cursor, and a limit on zooming out | **Not yet.** Peter tried parts of it and approved the merge, 30 Dec |
| Bigger maps, and the Shop as Peter chose it | `dev-in-game` | Maps of 96 by 60 tiles, and 136 by 85 from 3v3 up (240 by 150 since `rivers-and-mountains`), with the nearest Nodes further out. The Shop has names on three shelves, and beside them what a piece does, goes into and is made of. A piece is only sold to whoever holds its parts | **Not yet** |
| Resources to find | `find-resources` | Only one gold vein and one forest are known at the start. Computer Teams look for the rest, and build a Storage toward what's out of reach. They lay a long line in parts as they walk along it, or they never saw both ends at once | **Not yet** |
| Finds | `map-finds` | Crates of goods and boosts about the map, and a big one near the middle. [What it built](#what-finds-built) | **Not yet** |
| Team requests | `dev-in-game` | Asking teammates for goods, gold or defense with Alt-click or a button, and answering On it or Can't. [What it built](#what-team-requests-built) | **Not yet** |
| The Captain as a 3D model | `captain-model` | The Captain is drawn from pictures of a Blender model: standing, walking and swinging a sword in 8 directions, with the cape in the Player's color. **On hold after this one, Peter, 30 Dec.** [How it's made, and what we learned](docs/character-models.md) | **Not yet.** Peter saw it and approved the merge, 30 Dec |
| Rivers and mountains | `rivers-and-mountains` | From 3v3 up a map is 240 by 150 tiles, with rivers and mountains nobody crosses and a few crossings between the bases. [What it built](#what-rivers-and-mountains-built) | **Not yet.** Peter hasn't played it |
| Guarded crossings | `guarded-crossings` | On the bigger map Thorns shut every crossing until its guards are beaten, and computer armies fight the other Team instead of Camps. [What it built](#what-guarded-crossings-built) | **Not yet** |
| Owned Camps | `owned-camps` | On the bigger map with Roles, a cleared Camp stays cleared and has a flag that shows its Team the ground round it, and that the other Team can take. [What it built](#what-owned-camps-built) | **Not yet** |
| Monster lord | `monster-lord` | In 3v3 Roles on the bigger map: minions out of a hidden Lair on each side, a little boss, then the monster lord himself. [What it built](#what-the-monster-lord-built) | **Not yet** |
| Spoils of war | `spoils-of-war` | An army's kills and razed buildings give goods and gold, in place of the talent Looters. [What it built](#what-spoils-of-war-built) | **Not yet.** Peter asked for the merge before playing it, 1 Jan |

### What the simpler factory built

On `simpler-factory`, from `main` of 1 Jan. James decided the changes on 1 Jan, and the details marked so in [the note for Peter](docs/feedback/2027-01-02-simpler-factory-for-peter.md) are Claude's.

- **Mini-Core** (`miniCore` in `kinds.ts`): Storage and the Barracks in one. It trains `inTurn`, at `training.atMiniCore` of the Core's speed. Everyone who trains may use every one of their Team's (`trainsAt`). Its own Rally point is its owner's to set, or the Army player's with Roles (`rallierAt`).
- **Coming back:** the `comeBack` Order sets `player.home`. `respawnAt` stays the tick for the Core, and a Mini-Core adds `champion.respawn.atMiniCore` (`systems/champions.ts`). The other Team is told the Core's tick and nothing after it, or it would show who comes back elsewhere. The buttons are in `client/homes.ts`.
- **Collector, Refiner and Fabricator** in place of 15 buildings (`RECIPES` in `kinds.ts`, by what comes out). A building has `set`, which its owner changes with the `set` Order (`setTo` in `systems/building.ts`). What the new Recipe has no use for goes in the Backpack, and it can't switch if that doesn't fit. Talents lock Recipes (`whyNotMake`) and not buildings.
- **Nothing is built on a Node any more.** A Collector stands within `factory.reach` tiles of one, and `collectorsFor` says how many of a Team's it has work for (`shared/placement.ts`). Placed without saying what, it takes the nearest.
- **What a machine is set to is seen with it,** by both Teams, and remembered as last seen. It looks the part, with a picture on its front.
- **The Engineer's tree** has eight rows: odd ones open what can be made, in the order it's needed, and even ones make the Engineer better at it (`talents.ts`). One of each row is 10 points, all of it 17. Each Recipe and building names its own talent in `needs`. With Roles the first row is free (`FREE_WITH_ROLES`).
- **The Army's abilities come a row earlier with Roles** (`ARMY_STEPS`): W before Giants, E before Outriders and Shieldbearers. So each new Unit opens after the Engineer can first make what it costs, and a scenario checks that.
- **The Archer Tower is a Ballista Tower** (`ballistaTower`), and arrows are bolts (`bolt`). Archers are as they were.
- **Without Roles,** whichever computer player runs its Team's factory trains a Builder when its Team has none, as the first row brings none any more (`build.buildersWithout`).
- **Computer players** build a Mini-Core toward what's out of reach, as they did Storage, and more beside the Core once they have gold to spare. They train at the Core first. Computer Heroes always come back at the Core.

### What rivers and mountains built

[Ticket 52](https://github.com/jnissenbaum18/city-salvage/issues/52), 31 Dec, on `rivers-and-mountains`. Peter's reason: crossing the map was too quick, and on open ground an army just walks round yours. Up to 2v2 the map is as it was. The numbers are `BIG_MAP` in `content/map.ts`, how they're made is `map/relief.ts`, and the scenarios are `scenarios/rivers.ts`.

- **240 by 150 tiles,** 1.76 times as long each way as the 136 by 85 before it. From Core to Core a Grunt walks about 89 seconds and a Captain 64, from 42 and 30.
- **Each Team has a line across the whole map between its home and the middle:** a river, and on two maps in three a mountain range for one end of it. It's open at two or three crossings, 6 or 7 tiles wide. So going from base to base takes one of your own and one of theirs, and closing any one crossing never closes the way.
- **More ranges stand by themselves,** 2 or 3 between the lines and 1 or 2 at home on each side, with open ground all round.
- **Nobody walks, jumps or is pushed across either,** and nothing is built on them. A jump or a push stops at the edge (`clearFlight` in `systems/geometry.ts`), though it still goes over rocks and Nodes. Shots and abilities go over both, as they do over rocks.
- **Mountains hide what's behind them** (Peter, 31 Dec: so armies can hide there and surprise you). Sight stops at one, for both Teams and for a Camp's monsters, and the mountain itself is seen right through. Rivers, rocks and forests hide nothing. So nobody shoots over a mountain unless a teammate sees the other side. It's `shared/sight.ts`, asked only by `explore` and a monster's `notice`. What a Team knows of its home as a match begins isn't cut off by one.
- **Resources:** a little of every kind on the home side. The larger Nodes lie beyond the river, up to twice the size, and one contested gold vein on each side is just past a crossing.
- **38 to 44 Camps,** about 1.4 times as many as before on three times the ground, and 52 to 58 Nodes. Finds are 4 on each side at the start and 14 at most (`FINDS.onBigMaps`).
- **A Team learns them tile by tile,** like Nodes (`Land`, ADR 0010). Where the crossings are is known only while a map is made (`surveyMap`): it isn't on the GameMap, so it can't be sent.
- **On the server they're runs one tile high** (`GameMap.mountains` and `rivers`). Ask `surveyOf(map).barrier` what's on a tile.
- **The browser paints the ground in pieces** (`client/ground.ts`), only those lately on screen. In one picture it would take 300 MB. Mountains and rivers are `client/relief.ts`.
- **The rules got quicker for it,** mostly searching for paths. In a match of six computer players a tick takes about 1.5 times as long as on the old map.
- **Computer players attack with more at once when the Cores are far apart** (`AI.army.longWay`), up to 1.45 times. Whoever follows an attack now comes a minute or more behind it, and without this three of them couldn't break the base of one.
- **Claude's choices, for Peter to check:** every number above, that jumps stop at them, and that a Core's own side has mountains too.
- **Left for later, as agreed:** bridges, bushes, hills with bonuses, caves, and mini-Cores. Computer players walk through the crossings but don't hold them.

### What guarded crossings built

Peter, 31 Dec, on `guarded-crossings`: the Hero clears the weaker Camps near home alone, and the strong ones further out shut the way to the middle, so a match goes from monsters to both to the other Team. Only on maps with rivers and mountains. The numbers are `TUNING.gates`, the guards `GATE_GUARDS` in `content/camps.ts`, and the scenarios `scenarios/gates.ts` and `scenarios/ai-gates.ts`.

- **Thorns lie across every crossing** while its guards live. No Player's body walks, jumps or is thrown over them, and nothing is built on them. Shots, sight and all monsters go through, so the guards come out on whichever side they're attacked from, and either Team can beat them from either side.
- **A Brute and two Beasts guard each one,** with 1.25 times a Camp's health. That doesn't grow, though their damage does. They notice from 240 away (a Camp 105), chase further, wake together, and heal when left. Alone, every hero loses to them at Level 4 and wins at 6 and 7 with the items it has by then.
- **When the last falls, the crossing is open for good, for both Teams.** Until then whoever fell comes back once the place has been quiet for 30 seconds. That's Claude's addition, or they could be whittled down one at a time.
- **A Team learns by sight alone** that a crossing is shut, and that it's open (`View.thorns`, the tiles where it last saw some). Nobody is told. Whoever was on the way past goes on once their Team sees it open.
- **Only Beast Camps lie on a Team's own side.** Every Brute Camp is beyond a crossing.
- **On these maps the first big monster comes at 8:00 (with Roles that's now [the little boss](#what-the-monster-lord-built)) and the first big crate at 9:00.** Later ones follow as before.
- **Where it is:** `gatewaysOf` in `map/generate.ts` finds the crossings, `World.gates` holds those still shut, and `tickGates` in `systems/monsters.ts` opens them. `world.wilds` is the ground for monsters: the same without Thorns.
- **Computer players:** a Hero opens a crossing alone from Level 6 and keeps away before (`AI.gates`). An army opens one from 5:00 if it's strong enough.
- **A computer Army player with Roles** (`AI.strictArmy`) leaves Camps to the Hero. One Grunt looks around, and the rest build up at home. It sends its army a leg at a time round Camps it knows of (`ai/route.ts`), past them without fighting, holds the middle while it can't reach the other base, and turns on their army when it sees one no stronger than its own. It waits behind its Tower for waves, and saves up for Giants and siege engines.

### What owned Camps built

Peter, 31 Dec, on `owned-camps`: clearing your part of the map should make it yours, and then drive you into the enemy. Only with Roles **and** on a map with crossings (`World.ownCamps`). Any other match keeps Camps that come back. The numbers are `OWN_CAMPS` and `FLAGS` in `content/camps.ts`, the rules `systems/flags.ts`, and the scenarios `scenarios/flags.ts`.

- **A cleared Camp stays cleared,** and the Team that landed the last kill has its flag there. If both did in the same tick it's chance.
- **A flag shows its Team the ground round it** (380, no further than a mountain), and does nothing else: no gold, buff or Units.
- **Taking one** is 5 seconds within 110 of it, by a Champion or an army Unit. Builders don't count. While the owner has somebody there too it waits, and it starts over once the taker leaves. The owner is told when it starts, at most every 15 seconds, and when it's lost.
- **A crossing's guards leave a big flag.** The crossing stays open whoever has it.
- **Recall to a crossing:** B starts for the Core as before. Clicking one of your crossing flags within those 5 seconds, on the map or the minimap, goes there instead, in the same time. Being taken stops it.
- **Further out is tougher and pays more** (`campTimes` in `shared/camps.ts`), from 45 to 100 tiles from the nearer Core: health up to 1.25 times, damage 1.15, and XP from 1.6 times to 3. Crossing guards pay more too, and are no tougher. Gold is as it was. The Camps nearest home are always two Beasts.
- **A Team knows whose a flag is** as it last saw it, and always its own (`View.flags`, null where Camps come back).
- **Computer players** (`ai/camps.ts`): a Hero clears Camps with nobody's flag, needs two more Levels for the furthest, and takes enemy flags it passes when it sees nobody there. An army takes those on its way, and no longer stops to gather within reach of a Camp (`AI.route.rest`): cleared Camps open ways that go closer by the others.

### What Spoils of war built

Peter, 1 Jan, on `spoils-of-war`, in place of the Army's talent Looters: an Army player whose Engineer makes nothing can still get what better Units need, by fighting. Numbers are `TUNING.spoils`, rules `systems/spoils.ts` and `rewards.ts`, scenarios `scenarios/spoils.ts`. **First guesses, not played by anyone yet.** Peter asked for it in `main` on 1 Jan before playing it: they like the idea, and would rather balance around it than do without.

- **Gold:** half as much again from its Units' kills, as Looters gave, and a quarter of the gold cost of a building they destroy, by the one split.
- **Camps:** one its Units helped clear gives 1 weapons, 1 armor plates and 1 siege parts near home, and 2 of each far out or at a crossing. Whoever lands the last hit, and the Hero loses nothing. Each Camp pays once a match.
- **Buildings that made goods** give 3 of what they made, besides the stone and planks every army gets.
- **Computer armies** take it from 6:00 if their Team has fewer than three machines and none for those goods, and then clear Camps with what's at home (`AI.strictArmy.spoils`).
- **`node tools/bad-player.ts [matches] [minutes] [workers]`** plays 3v3s with one bad player in each Role, and says what the other two still got done.

### What the monster lord built

Peter, 31 Dec, on `monster-lord`: the big monster owns this land, and two armies crash landed in it in the middle of their war. He sends minions at both, then his little boss, and finally comes himself. **Only with Roles, and only on a map with crossings.** `World.lord` is null in every other match, and those keep their waves and big monster. The numbers are `LORD` in `content/lord.ts`, and the scenarios `scenarios/lord.ts`, with two in `leaks.ts`.

- **A Lair on each half of the map:** out of the way on a Team's own side of its line, and it has to be found. It's learned by sight like the rest of the ground, stays known, and can't be attacked or built on. `map/lord-places.ts` puts it there, after everything else on the map.
- **It's a den seven tiles across** (Peter picked it from concept pictures, 31 Dec): dark stone with a toothed mouth and great horns, in dead ground. Nothing is built on those tiles, as it would be hidden. It's no wall: anyone walks through, and it can be seen through while somebody is behind it. `client/lair-marks.ts` draws it.
- **Computer Heroes often miss the early minions:** in the first four minutes they fight them on only about three maps of eight, wherever the Lairs are. For the smoothing pass.
- **Four minions come out of each every 30 seconds from 1:00,** and walk at that side's Core as a wave does. No more come while 16 are on their way. Anyone is paid for them by the one split.
- **The bigger wave comes out of the same Lair,** at the times it always did. Until a Team has found its Lair, the warning is at its own Core and says nothing about where from.
- **The little boss comes at 8:00,** once. Beating it gives today's bonus against buildings, and 35% of the big monster's gold and XP.
- **The monster lord is the big monster** (`world.bigMonster`), at another spot and by another clock: 5 minutes after the little boss falls, or at 18:00, when the little boss leaves unpaid if it still lives. From then on no minion or wave sets out. Beating him gives the Team 3 minutes of 1.4 times the damage, and twice against buildings. He's back 6 minutes after he falls, at the same spot, and stronger.
- **Both spots lie between the rivers,** about as far for both Teams to walk to, out of sight of the crossings and at least 20 tiles from the middle, where the strong Relic and big crates still land. Both Teams are told where a minute ahead (`View.lord.spots`), and when is always on the clock at the top.
- **Dev mode:** Little boss and Monster lord under Match, and both under Add. In the Late match setup the minions and waves are over already.
- **Computer players:** a Hero fights the minions on its side until Level 6, and after that only the ones near it. Armies and Heroes go for whichever boss is here once they're strong enough (`bossHere` in `shared/lord.ts`).
- **Measured in 3v3 matches between computer players:** a Hero at work was Level 4 or 5 at 8:00, 6 at 10:00 and 8 or 9 at 14:00, with its Core at 99 to 100%. Killing every minion by 8:00 pays a Hero 2,880 XP, and Level 6 takes 4,700. With an idle Hero its Team lost its first buildings between 4:00 and 6:00, and the Core was whole at 14:00.
- **Known:** minions break gold mines and other buildings on their way, and AI Engineers build them again in the same place. The little boss fell late in AI matches, between 12:48 and 16:42. Nobody has played any of it yet.

### What strict Roles built

Ticket 26, 30 Dec, on `strict-roles`, then 27 and 28 on `no-champion`, which starts from it. The Lobby has "3v3 Roles" beside today's game, which is still the one it opens with and plays as before.

- **One table says whose job each Order is:** `RULES` in `src/sim/shared/roles.ts`. The server refuses the rest before anything happens (`applyOrder`), and the browser and AI ask the same functions. `scenarios/roles.ts` has every Order type, and doesn't compile without a new one.
- **`role` is on the Player, and public in the View.** It's null in today's game. Test it through `shared/roles.ts` (`mayDo`, `trains`, `leadsUnits`, `trainsAt`), so that null stays "anyone does anything".
- **One army:** the Army player has all the starting Units and all the room, trains at every Barracks the Engineer builds, and their training talents work there. Builders need no room.
- **Towers are as in today's game:** all three, and they can be loaded by hand. Only the Engineer builds them. Ticket 26 had taken the plain Tower out and let only Belts load the others. Peter took that back on 30 Dec, because Towers are James's: he'd like them fed only by Belts, and James decides ([ticket 42](https://github.com/jnissenbaum18/city-salvage/issues/42)).
- **AI takes over a Role after a minute away** (`AI.takeover.afterWithRole`). In today's game it already did, after 10 seconds.
- **Only the Hero has a Champion** (ticket 27). `Player.champion` and `view.you.champion` are null for the others: ask `hasChampion(role)`. Army and Engineer begin with the screen on their Core, where Space and F go too, and the Army with all its Units picked: 1 picks them again, and 2 to 9 each kind.
- **They earn XP as before.** Kills, items and mining are split over the Team wherever anyone is (`systems/rewards.ts`): no rule pays only Champions near a kill. The big monster's Trophy still needs a Champion near, which with Roles is the Hero.
- **Builders are the Engineer's hands** (ticket 28, `systems/hands.ts`). Two at the start (`TUNING.start.builders`), and more at the Core with no talent. They build, repair, carry, pick up, and make and set down Walls. The Backpack is still the player's, and whichever Builder is there reaches into it. The Builders picked do a job, or else the nearest free one. A new building waits when none is free. An errand by hand takes the nearest off its building.
- **With Roles a Builder stays where it's sent,** and goes back there after a job. Without, it still walks home to the Core. With Roles only one goes to each site, so that the others stay free, unless several are picked.
- **With no Builders alive or in training, the next one is free** (`trainingPrice`).
- **What says "your Champion" to an Engineer names their Builders:** `inWordsOf` in `shared/roles.ts`. Forward base is round any of them.
- **AI:** an Engineer sends a Builder to see where it will build and what's near home (`src/ai/builders.ts`). It doesn't flee, or guard its Builders.
- **Known, for tickets 32 and 40:** an AI Hero with four pieces of Gear and an AI Engineer with a finished factory pile up gold they've no use for, and don't give it away. AI answers Requests for gold and defense since 30 Dec, but not yet for goods, which is the Engineer's (ticket 32). Nobody can ask for a building, such as a House: Requests are for gold, goods and defense.

### What the Army's abilities built

[Ticket 66](https://github.com/jnissenbaum18/city-salvage/issues/66), 30 Dec, on `army-abilities`. Seven abilities for the Army player on Q, W, E and R, only in a 3v3 with Roles. Today's game and its talents are unchanged.

- **All numbers are in `content/army-abilities.ts`,** and dev mode finds them there. Who takes part, and what's missing, is worked out in `shared/army-abilities.ts` for the server, the browser and AI alike.
- **`systems/army-abilities.ts` does the rest.** What's done to a Unit is on `body.under`, a tick for each ability. A Volley or Breakthrough on its way is in `world.strikes`. Everyone hit is decided before anyone is hurt, stunned or moved.
- **The View** sends a strike with the zones: a Volley's circle once its middle is in sight, and only the stretch of a strip that is. `Seen.under` says what's done to a Unit in sight. Nothing else is told, not even that something was used.
- **`stepsOf` takes the Role,** because the Army's tree has three more Steps with it.
- **The row of four is in `client/army-abilities.ts`,** in the style of the Hero's. Peter wants to see its design before it's final.
- **Claude's choices, which Peter played and kept, 30 Dec:** Stand fast lasts 5 seconds. Shields skyward gains 2% for each Shieldbearer, up to 10, and Patch up 3% for each Healer, up to 12. A Volley's circle is 130 pixels and gains 5 damage for each Archer past 8. Volley and Breakthrough do a tenth to buildings. A Breakthrough is 330 by 110 pixels, by those within 170 of each other. A Mark works at any distance on an enemy in sight, monsters included.
- **With Roles there are 20 Levels, a talent point for each, and you may have both Talents of a row** (Peter, 30 Dec), but only one of a pair that puts an ability on W, E or R. A row still opens once you have one of the row above. Today's game is as it was: 14 points, one of each row.
  - Level 20 takes the XP that 14 takes in today's game (`xp.levelWithRoles`). It counts as 14 does there (`shared/levels.ts`): Claude's choice. A Hero is stronger besides ([the demigod](#what-the-demigod-built)).
  - `mayHaveBoth` in `shared/talents.ts` says which rows are a choice of one.
  - All that can be had costs 27 for Army, 18 for Engineer and 16 for every hero, so an Engineer or a Hero ends with points to spare until their trees grow.
  - AI goes down its tree first, then buys what it left.
- **AI** uses each in one plain situation (`src/ai/army-abilities.ts`), and steps out of a Volley it sees. Since 30 Dec against monsters as well.

### AI teammates that answer (ticket 40, 30 Dec, on `ai-teammates`)

- `src/ai/requests.ts`. **Gold:** half of what it has at most, once for each request, and it says it can't do the rest. **Defense:** an AI Hero or Army says it's on it, goes there, and stays until the request ends. It says no with an army under 4 population, a hurt Champion, a real attack on its own Core elsewhere, or after 2 minutes of trying.
- `answers` in `shared/requests.ts` says who would answer, for the server and the browser. Asking for goods with only computer teammates says that they help with gold and defense.
- **Claude's choices:** all the numbers, in `AI.requests`.

### What team requests built

[Ticket 76](https://github.com/jnissenbaum18/city-salvage/issues/76), 30 Dec, on `team-requests`. Alt-click what you're short of, or press the gold button on it, and teammates see who needs what at the left edge. Alt-click the ground, a building, a Belt or the minimap to ask for defense there.

- **The rules are `systems/requests.ts`,** the numbers `TUNING.requests`, and who may answer `helpersOf` in `shared/requests.ts`. With Roles it's whoever's job it is: goods from the Engineer, defense from the Hero and Army, gold from anyone. Without, it's every other person on the Team.
- **A Request is never free text.** What it's for is named (`Purpose`), so nobody can put words on a teammate's screen.
- **What the numbers mean:** what's in Team storage counts once, for everyone asking for that good. Two people who want the same building want one.
- **What makes a good, and what's still to be built,** are read from the recipes in `content/kinds.ts`.
- **To ask from another panel:** `controls.askFor(need, count, purpose)` for one thing, `controls.askForAll(price, purpose)` for everything a price is short of, or `askButton` in `client/requests.ts` for the button.
- **Claude's calls, for Peter to check:** gold can be asked for too. Defense is met once whoever is on it has had a Champion or army Unit there for 10 seconds with no enemy in sight. A Player has three Requests at once at most.
- **Not built:** computer teammates don't answer, so with only those there's no button.

### What signals built

31 Dec, on `signals`. Hold Alt, press on the map or the minimap and drag: a ring with three pictures opens where you pressed, and letting go on one tells your Team. The middle, down or Esc is nothing. All Roles have it, and so does the game without Roles.

- **The rules are `systems/signals.ts`,** and the numbers `TUNING.signals` and `TUNING.requests.attacked`. A signal is only ever a place, never what's there.
- **Attack here is also a Request** whose `need` is `attack`, asked of whoever may defend. With nobody to ask it's only a mark. It's over once whoever is on it has been there 4 seconds with nothing in sight to fight or break. A Camp's monsters count, Belts and Walls don't.
- **AI (`src/ai/requests.ts`):** an Army comes with everything, and with siege engines if a building is there. It adds up its own army, whoever asks and whoever is on it, against what its Team knows to be there. It says it can't when that's too little, when its base is under attack, or while it's on something else. Defense comes before an attack. An AI Hero does the same, and an Engineer isn't asked.
- **The ring is `client/signal-ring.ts`,** and the marks `client/signal-marks.ts`. Alt-click now asks on letting go, for what was under it at the press.
- **Claude's calls, for Peter to check:** each Player has one signal of each kind at a time, and the next takes its place. Signals and Requests share one limit: 4 in a row, then one every 4 seconds. An attack isn't one of your three Requests at once. AI never sends signals.

### What chests for Relics built

Peter's change of 30 Dec, on `relic-chests`. The numbers are in `content/relics.ts`, the rules in `systems/relics.ts` and the look in `client/chest-shape.ts`.

- **Both kinds lie in a chest.** A right-click sends the Champion there (the `open` Order), and it opens it for 3 seconds. Standing on it does nothing.
- **Losing health to anything, a stun, a push, an ability or any other Order to the Champion cancels it,** and it has to be right-clicked again. `disturbedAt` on a Body is the last tick one of the first four did that.
- **One Champion at a time, of either Team.** Whoever comes later waits beside it, is told who's opening it, and begins if they're cancelled. When two begin in the same tick, teammates go by `wins()` and the Teams by chance.
- **A weak one goes to every Hero on the Team,** those who are down too, and each can sell theirs. For whoever has no free place it's kept (`kept` on a Player) until there is one.
- **The strong one** is carried and dropped as before, and lies in a chest again when it's dropped.
- **Claude's calls, for Peter to check:** damage a barrier takes doesn't cancel. Slowing doesn't either, nor being bumped by someone walking past, as long as it isn't far. While opening, a Champion doesn't attack. The strong one still needs a free place, as it's carried in one. Buying a talent or training Units cancels nothing.

### What the sound effects built

Peter picked ten, 31 Dec, on `picked-sounds`: "some of these are not perfect or ideal, but they'll work for a first pass".

- **Ten are files** in `src/client/sounds/`, made in code by `art/sounds/make_effects.py`, which also makes the versions Peter didn't pick. The small ones (a cast, a refusal, a request, the big monster) are still made in the browser.
- **What's heard when** is `client/heard.ts`, over two Views. How loud each is, and how soon it may play again, is `FILES` in `client/sound.ts`.
- **Claude's calls, for Peter to check:** building, training, gold and Levels are heard for your own only. Gold is heard from 8 at once, so mines are silent and kills aren't. Fights, explosions and chests are heard only on screen. Monsters hitting up close sound like swords, and Towers and the Core like arrows. A Champion under attack keeps the old small alarm, as "base under attack" would be wrong.

### Peter's playtest of 31 Dec

On `playtest-31-dec`. Peter played the Army, then the Hero. Fixed:

- **Monsters see a fight through.** One gave up once whoever it chased was 360 pixels from its spot, so Archers stepping back made it turn round 80 times and more in 40 seconds. While it's being hit or has someone in reach it now goes `leashFighting` far, and past that it goes all the way home. It hits whoever stands in its way.
- **Nobody shoves an enemy who stands still** (`blockedBy` in `systems/movement.ts`), monsters, Units and Champions alike. They go round or fight. Only abilities push.
- **Shooters stand well behind the front row:** `behind` in `content/formations.ts`, 45 to 85 pixels between edges, where it was 8 to 34.
- **The Captain hits up close:** a reach of 62, as the Bulwark's, for 125. Health 740 for 620, or the first wave kills it. James was asked about this in [ticket 82](https://github.com/jnissenbaum18/city-salvage/issues/82), number 4.
- **One ring round your own Champion,** a number on the plus for talent points, and buttons in the Lobby that light up under the pointer.
- **The ten sounds are about three times as loud.** Peter hadn't noticed them.
- **The Team level is beside the clock.** A click opens every level, what it gives, how far the next one is, and what earns it (`client/team-level.ts`).
- **One press buys a whole item:** the parts that are missing are bought along with it, and need no place of their own. The Shop shows all that's left to pay. A double click or a right-click on an item buys it too.

Peter also said: Alt-click requests feel good, collecting Relics and crates is rewarding, bases feel better with resources spread out, and the bigger map is all right for now but probably still too small. **Agreed and built:** [the Hero as a demigod](#what-the-demigod-built). **Wanted, not worked out yet:** talent trees that differ more between heroes. Towers feel strong enough that the Hero isn't needed for defense: that's James's.

### What the demigod built

Agreed by Peter, 31 Dec, on `demigod-heroes`: with Roles the Hero is a raid boss to an army and a real fight for another Hero, and is scared of the big Camps early on. **Not played by anyone yet.** Without Roles, only Duelist and Team level 5 are new.

- **Every number is in `TUNING.withRoles`** (`content/tuning.ts`), so dev mode finds them. `shared/strength.ts` applies them for the server and the browser. Who counts is `role === 'hero'`, never one hero.
- **Alone against Grunts and Archers, half each, with a plain player that uses every ability and never steps back.** Late is Level 20, all talents and three top items, against Units of Team level 4 with Elite and all three upgrades. Against Team level 4 alone it beats 25 to 46.

| Hero | Health and damage, times | Level 1 | Late | Mirror duel at Level 1, every ability landing (none) |
|---|---|---|---|---|
| Captain | 1.5, 1.3 | 9 | 28 | 15 s (24) |
| Bulwark | 2, 1.3 | 9 | 25 | 89 s (62, as nobody uses Brace) |
| Longshot | 1.65, 1.7 | 8 | 22 | 15 s (18) |
| Mender | 1.6, 1.5 | 7 | 19 | 14 s (28) |
| Tinker | 1.6, 1.4, and its turrets 1.2, 1.5 | 7 | 16 | 18 s (21) |

- **The Bulwark is a tank** (Peter, 31 Dec): it has no extra damage against Heroes (`toHeroes` 1 and 1, from 2.4 and 2.6), so it does 29 a second to a Captain's 47 and wins by outlasting. Between plain players at Level 1 it beats a Captain with 14% of its health left after 31 seconds (64% after 12 before), and loses by a hair if nobody uses abilities. It still beats a Longshot, Mender or Tinker that stands still, in 20 to 45 seconds. A really good Bulwark must not match a really good Captain's damage. A taunt that works on Heroes, and abilities that use the terrain, are for later.
- **15% faster** (`speed`).
- **Each Level adds less than in today's game** (`eachLevel`: 4% health and 3% damage, for 8 and 7), and **abilities and bursts are shared out over a crowd** (`crowd`: past 3 army Units hit at once, all together lose no more than 3 would). Without these a late Hero beat 60 and more, as it did before any of this: one Meteor emptied the field.
- **Hero against Hero** has its own share for each hero, `toHeroes`, for attacks and abilities. Late, a Hero that lands everything kills a Longshot in 5 to 8 seconds.
- **The extra damage doesn't count against buildings,** so bases still fall to siege engines.
- **Camps** (`camps`): a Beast has 2 times the health and 5 times the damage, a Brute 2.8 and 4. Only a Camp's (`tough` on a Body), so waves are as they were. They grow half as fast (`campsGrowOver`), or a Hero never catches up with them: an AI Hero is around Level 7 after 12 minutes and 10 after 18. Alone at Level 1 a Hero clears two Beasts with about 60 to 70% of its health left, and a Brute Camp kills it. At Level 7 the Captain, Bulwark and Tinker clear one alone, and from about 10 every hero does. With the starting army it does from the first minute. That army without its Hero loses to a Brute Camp. They pay what they did.
- **Duelist** is in Sharpshooter's place, in every game: 20% faster attacks and 25% more damage to Champions (`growth.duelist`).
- **Team level 5** at 31,000 XP a Player, with a wider base to build in.
- **AI** (`AI.demigod`): it counts a Hero as 8 to 25 Units by its Level and health, walks out of a fight it would lose, rests before the next one, and leaves each kind of Camp alone until its Hero can take it. Its army leaves them all to the Hero.

### What finds built

[Ticket 38](https://github.com/jnissenbaum18/city-salvage/issues/38), on `map-finds`. Every number is in `content/finds.ts`.

- **Crates of 15 goods** for Team storage: planks or iron, and steel or weapons from 10 minutes on. One pair in six is a **boost** instead: a third of its health back and 25% faster for 20 seconds. No gold and no XP.
- A Champion stands still on one for a second (`systems/grabbing.ts`). Peter, 30 Dec: it stays this quick, and only Relics are in chests that take 3 seconds to open. With Roles that's only the Hero.
- **Where:** three on each side at the start and one more on each every 3 minutes, unannounced, until ten lie there. On the bigger map it's four, and fourteen. The two of a pair are the same way from either Core and hold the same, where neither Team sees as they come.
- **The big one,** 45 goods, lands near the middle every 6 minutes. Both Teams are told where 30 seconds before. It's 12 tiles from the exact middle, where the big monster stands, as far from either Core, and on the other side each time. One nobody took is gone when the next lands.
- **Full storage:** what fits goes in and the rest stays in the crate. If nothing fits, it can't be taken.
- **Built on,** it moves to the nearest open ground.
- **Not chosen by Peter yet:** how they look (`client/find-marks.ts`).

### What the new look built

James asked for it on 28 Dec after seeing a try: better looking, not high fidelity. Same Canvas 2D, same shapes, no art files. Since 30 Dec the Captain is the exception, and since 31 Dec the neutral monsters: [pictures of 3D models](docs/character-models.md).

- **Light from the upper left, everywhere.** `client/paint.ts` shades the few shapes everything is made of. `client/land.ts` paints the ground once a match, in about a quarter of a second.
- **Paint once, use again:** `client/stamps.ts`. A key has to say everything that changes how a picture looks. What moves on a building is a `Mover` in `building-shapes.ts`, drawn live on top, so keep those to a few small stamps.
- **The ground and fog are one picture** (`client/backdrop.ts`), painted again only when the fog changes, the zoom does, or the view goes past its edge.
- **Simple graphics** (James, 28 Dec) is in the Menu, off by default and remembered by the browser: the look before this one, through the same stamps and backdrop. Shapes ask `isSimple()` as they're painted, and `client/land-simple.ts` is the old ground. A new shape has to look right both ways. It's hardly faster a frame, but a match starts about a quarter of a second sooner.
- **It's faster than before,** by a busy base drawn with no graphics card, in ms a frame, typical and slow. Before: 11.6 and 12.8 at 1030x458, 24.1 and 25.9 at 1920x1080. After: 6.9 and 7.4, and 10.1 and 11.1. Scrolling fast with the fog changing, at 1920x1080: 22 and 27.7 before, 9.5 and 20.9 after. Not measured on a Mac.
- **Where more could come from, if it's needed:** painting only the part of the fog that changed (the slow frames are that), then a graphics-card engine.
- **A box too small cuts a picture off.** Every kind was checked plain and with every talent. Look again when a shape grows.

### What the inventories built

James, 28 Dec: click a building to see what's in it, in the lower right, and drag things in, with the inventory as a grid of pictures and numbers, as in Factorio.

- **`client/bags.ts`** has both grids and the dragging. A press is remembered there, since the panels are rebuilt ten times a second. `contentsOf` says what a building has places for.
- **The `trade` Order** (`systems/inventory.ts`) moves so many of one thing in or out. Within 100 pixels it's done at once and the Champion carries on. From further it walks there first.
- **James decided, 28 Dec:** anyone on the Team puts things into and takes them out of any of its buildings, whoever owns it, as in Factorio. Taking down a teammate's building still isn't allowed.
- **A message that isn't understood is dropped without a word.** James dragged items for a while on an older server that didn't know the `trade` Order, and nothing said so. Each server now keeps the page it started with (`server/main.ts`), so a rebuild needs a restart to show.
- **Tested in a headless browser:** coal and ore by hand into a Smelter and iron out of it, a teammate's Coal Pit emptied by a second person, halves, shift-click, and a Wall dragged onto the ground.
- **Claude's calls, for James to check:** the inventory still holds 20 in all, so taking things out can't farm XP (there's a scenario).

### What siege and Walls built

- **Walls:** a building with an `item` (`content/kinds.ts`) is made by `make` (`systems/inventory.ts`), set down and taken up by `systems/building.ts`, and placed round its Champion, or an Engineer's Builders with Roles (`shared/placement.ts`). `scenarios/carried.ts`. Another carried thing is mostly a line of data.
- **Taking things in hand:** `takeInHand` in `client/controls.ts`, and `client/item-shapes.ts`.
- **Fuel:** `FUELS` in `content/items.ts`. Any input of a machine that burns takes either.
- **Trebuchets are an Army talent** (James, 28 Dec), a choice against Levies. That Step is sixth now and Mass training or Raiders last, which is Claude's order. AI always picks them there, and builds a Siege Works only if someone on its Team can use the parts. `only: 'buildings'` is what keeps it from aiming at Units.
- **Siege time is gone,** with its three effects. Older notes and the prototypes still describe it.
- **AI at war** (`src/ai/war.ts`): siege engines stay home until a base is attacked, set the pace, and go home when their escort falls. Armies go round the big monster, which used to kill most of them, and a failed hunt makes the AI wary. It puts its Smelter further out so that its iron can be tapped, and builds a Siege Works and sometimes its Gearworks. It builds fewer Weaponsmiths and Shellworks than before, and never Walls.
- **Stuck matches are balance, for later** (James, 28 Dec). 6 of 32 AI matches didn't end in 45 minutes, and then 6 of 16 3v3s once Trebuchets became a talent. In the scenario, 1 of 4 AI 3v3s ended in 30 minutes, so it only checks that one can. Walking into the big monster used to be the main cause, and too few Trebuchets is now.
- **The game map:** `npm run game-map` makes `docs/game-map/<date>.html` from the game's own files. The words are in `tools/game-map/page.ts`: read them again after a rule changes.

### What heroes and chains built

- **Heroes:** `src/sim/content/heroes.ts` (who they are), `content/abilities.ts` (what they do), `content/talents.ts` (their Branches), `src/sim/systems/abilities.ts`, `systems/turrets.ts`, `src/client/hero-shapes.ts`, `scenarios/heroes.ts`. A new ability is usually only data: it's made of parts such as `harm`, `push` and `barrier`. The Captain's kind is still called `champion` in code.
- **Fair by design:** everything that moves its own Champion happens first, then every ability on the ground is worked out from the same places, and pushes are added up before anyone moves.
- **Traps** (`trigger`) are never sent to the other Team. The PvP guard checks it.
- **Chains:** `content/items.ts`, `content/kinds.ts` (recipes, and `burns` for coal), `systems/factory.ts`, `scenarios/chains.ts`. Its scenarios check every recipe, so a new one is covered as it's added.
- **AI:** `src/ai/heroes.ts` uses abilities by what they're for (`use`), not by name. It runs iron, and often shells, weapons or steel, and crosses its own lines with Underpasses. It rarely builds an Armorer.
- **Side biases found by mirrored AI matches and fixed:** two bodies on exactly the same point went apart eastward, and the AI's half tiles rounded one way. 18 mirrored matches with different heroes then stayed identical for 22 minutes (without the big monster).
- **Bug 14,** the late ticks: the AI's route searches repeated work and did it all in one look. The worst tick in the same 1v1s went from 364 ms to about 50. In a batch of ten 3v3s, with every core busy, four still had one of 107 to 143 ms.
- **Tested in a browser (headless Chromium, Linux):** picking a hero, every menu at 1030x458, a Tinker's four abilities, and an ore and coal line to iron by mouse and keys. The other heroes' abilities have scenarios, and haven't been played by hand.

### Changes of 27 and 28 Dec

`main` was at `68cba01` when this began. `git log 68cba01..playtest-fixes` has all of it.

| Commits | What | Where |
|---|---|---|
| `38c75c3` | The prototype: every item pays XP, none pays gold, free tiles only | `prototypes/hero-army-factory-2.html` |
| `289d383`, `44f17ea` | James's decisions of 27 Dec, and the feedback folder | docs |
| `6854f5c`, `3b25a0b`, `23d1a15` | Phase 3. `3b25a0b` is the one commit that doesn't type-check by itself: `23d1a15` completes it | `src/sim`, `src/client` |
| `77bc3c4` | Phase 4: AI, difficulty, hosting | `src/ai`, `tools/host.ts` |
| `de8b249` | Phase 5: the advanced factory | `src/sim/systems/factory.ts` |
| `04e5a44` | Phase 6: full content | `src/sim/content` |
| `39b8daa` | Phase 7: roles, pause, speed, sound | `src/ai/war.ts`, `src/client` |
| `92c988f` | Basic multiplayer | `src/server`, `src/client/identity.ts` |
| `cfd3340` | The Build menu closes once a building is chosen | `src/client/controls.ts` |
| `a59ea62` | The compact interface | `src/client`, mostly `index.html` and `hud.ts` |
| `4034c09` | Both Teams' AI plays alike | `src/ai` |
| `33e3823` | The refund cap: a building remembers what was last `paid` | `world.ts`, `systems/building.ts` |
| `642476a` | The three ways one connection could stall the server | `orders.ts`, `match.ts`, `server.ts`, `TUNING.limits` |
| After it | Docs: the measured limits, this handoff, Peter's discussion note, one-PR git steps | docs |

The first three were merged into `main` on 26 Dec (PRs 20, 21 and 22). James pushes and opens the PRs, so check the remote branches in what you were sent.

### Still to do

| What | Notes |
|---|---|
| **Review and a real playtest** | Two real computers, and a real tunnel, haven't been tried |
| Smoothing | [The list below](#for-the-smoothing-pass-after-the-refactor) |
| Balance | Waits for James. See [Balance](#balance-left-for-future-passes) |
| Retire the prototype | After a scored playtest says the rewrite is at least as good |
| Later | PvP polish, permanent hosting, security |

### Known gaps

In what's built:

- **The Captain's talents, Level and Gear don't show on the map,** since it became a picture. They still work, and Simple graphics still shows them. See [what's missing](docs/character-models.md#whats-missing).
- AI never builds Walls or moves items by hand, often lacks the gears its siege parts need, and doesn't use contested rock or forest.
- AI reaches steel and armor plates only if it gets five Steps into the Engineer Branch.
- The end screen leaves out the prototype's Team totals (monsters, looting) and its share of Orders by Branch. There's no screen shake.
- There's no security: anyone with a link can join either Team. The three known ways one connection could stall the server are closed. Tested 28 Dec in an otherwise quiet match: with 200 Units the worst took 30 ms a tick at p99, of the 33. At 300 Units constant group moves reach 38 ms, several hostile Players together would add up, and nothing limits how many connections or rooms someone opens.
- **Small side biases, which James said no to fixing on 28 Dec, ending the session. Don't fix them unless James asks:** placing starts facing east for both Teams' people, a line's last Belt breaks a tie east first, and mixed items spill from the top left.

### What phase 3 built

- **Where to read:** `src/sim/shared/` (what the server and browser both work out: placement, Ports, routes, prices, looks, and what a Player knows), `src/sim/systems/` (`economy`, `building`, `factory`, `inventory`, `stats`, `rewards`), `scenarios/{economy,building,factory}.ts`.
- **Exit test, played in a browser by mouse and keys:** talent, Gold Mine, Quarry to Masonry to Core by dragged Belts, Barracks, Grunts, and a cut Belt stopping the stone.
- **Talents marked `soon`** wait for the phase that builds what they give.
- **Fixed from the bug list on the way:** 1 (Dashes go first), 6, 7 (monsters' health is a percentage), 8 and 12.

### What phase 4 built

- **Where to read:** `src/ai/` (`computers` is the way in, then `base`, `lines`, `war`), `src/server/matches.ts`, `tools/host.ts`, `scenarios/ai.ts`.
- **AI gets a View and sends Orders.** A scenario fails if it imports anything more, and another if what it can't see changes an Order.
- **Fairness fixes in the rules, found by mirrored AI matches:** formations no longer follow id order, and a View rounds pixels evenly for both Teams.
- **Two AI side biases, fixed 28 Dec:** single buildings always faced east, and the first Wreckage to repair went by random id. Anything the AI picks "first" from a View must be ordered as its Team faces (`asFaced`, `atlas.dirs`). A short mirror doesn't show these: the first took 4 to 10 minutes to matter and the second 17 to 18.
- **`npm run host`** serves the network and prints links, with a tunnel if `cloudflared` is installed. A link for a Team opens a seat on it.
- **James, 27 Dec: get it playable, don't balance.** Don't spend testing time on AI batches until he asks.

### What phases 5 to 8 built

- **Advanced factory:** `src/sim/systems/factory.ts`, `scenarios/works.ts`.
- **Full content:** `src/sim/content/kinds.ts` and `talents.ts`, `scenarios/content.ts`.
- **Teammates' roles:** `src/ai/war.ts`. AI beside people always plays them. The Lobby can give them to opponents.
- **Multiplayer, tested 27 Dec:** Chromium and Firefox on one machine, over its network address through `npm run host`. A match each way finished, with a reload, a closed and reopened tab, and Play again. It also ran through an HTTPS proxy, standing in for a tunnel.
- **Load, a late 5v5 with ten Views:** 2 ms a tick at the median and 11 at p99 (33 is the budget), and about 6 KB/s a person compressed.

### Ask James first

| # | Question | Needed by | Claude's suggestion |
|---|---|---|---|
| 13 | Confirm the rest of [Claude's calls on siege and Walls](docs/feedback/2026-12-28-siege-and-walls.md#claudes-calls-for-james-to-check), and the Trebuchet's place in the Army Branch | The playtest | Keep |
| 15 | Confirm that the [inventory holds 20 in all](#what-the-inventories-built), now that things are hauled by hand | The playtest | Keep |
| 14 | How far to take the graphics next. The first step is built ([what it built](#what-the-new-look-built)). Next could be movement and effects (walking, attacks, sparks), and sharper drawing on dense screens | Art | Movement and effects. A graphics-card engine only if big fights get slow |
| 16 | Should the Captain only hit up close, now that it swings a sword? The basic attack reaches 125 and the sword about 62, so it hits from further away than it looks. Peter wants real sword fighting | The playtest | Yes, 62, the same as the Bulwark |
| 17 | Are picture files all right? You chose shapes with no art files on 28 Dec. Heroes made in Blender need them | More heroes | Yes, for heroes |
| 8 | Confirm [Claude's readings of 27 Dec](#claudes-readings-of-27-dec-not-confirmed-by-james) | Phase 3's placement and factory | Keep them |
| 9 | Difficulty from income and timing, now built: income is mines and passive gold only, as in the prototype | The playtest | Keep |
| 10 | Confirm [Claude's calls while finishing the rebuild](#claudes-calls-while-finishing-the-rebuild-not-confirmed-by-james) | The review | Keep them |

Answered on 28 Dec: 11 (own kits and Branches) and 12 (two of one hero, and Steelworks' place), with coal used twice in steel and shells: "the rest is good for now". Answered on 27 Dec: 1 (a full inventory blocks removal, 20 items), 5 (yes to two-computer play in phase 4), 2 (every step pays XP, and none pays gold), 3 (Gold Mines stay as they are), 4 (the earlier readings are fine, except forests and Fletcher XP), 7 (every upgrade shows). Answered on 26 Dec: 6.

### Question 1: removal and farming

**Decided by James, 27 Dec.** A destroyed building's items, belts included, land on the ground. A removed building's items go into the remover's inventory, which holds 20. **If they don't fit, it can't be removed.** Empty things always can. So that this holds, an inventory survives its Champion's death and there's no drop key.

It replaced "spill around the Champion when full", which farmed without limit. Tested on a copy of the prototype, XP after 5 and 15 minutes:

| What the player does | James's rule | Full inventory blocks removal |
|---|--:|--:|
| Remove a Quarry's output belt each time | 710, then 2,140 | 120, then 120 |
| The same after a Quarry and Masonry | 1,415, then 4,275 | 285, then 285 |
| Remove and rebuild the Quarry | 710, then 2,140 | 105, then 105 |
| An honest line with room in storage | 1,415, then 4,275 | 1,415, then 4,275 |
| An honest line with storage full | 115, then 115 | 115, then 115 |

### Claude's readings of 27 Dec, not confirmed by James

- **Arrows pay an item each,** so a Fletcher's cycle pays 10.
- **A Gold Mine still gives 10 XP a cycle:** it makes no items, so it wasn't part of the reduction.
- **"Reduce the numbers to compensate" meant item XP.** Kills and level costs are unchanged.
- **Free tiles rule out every node,** so Belts don't cross rock patches or gold veins either.
- **Replacing your own Belt with a Splitter or Underpass is still allowed,** though its tile isn't free, because James kept the lock on replacing.
- **Building needs sight of every tile.** It's what keeps placement from giving away the fog: the preview and the server then always agree.
- **Monsters' splash spares buildings,** or it would be a way to empty your own Belts for XP.
- **An inventory holds 20 items in all,** of any kinds, and right-click hands them in or picks them up.
- **Turning a placed building has no key,** since `R` only turns while placing.

### Claude's calls while finishing the rebuild, not confirmed by James

- **A short drop-out costs nothing:** AI plays for someone after 10 seconds away, and spends their talent points only after 60.
- **A link for a Team opens a seat on it.**
- **Repair is a button or a right-click** with the Champion or with picked Builders, in every mode (Peter, 30 Dec: it did nothing with a Builder outside Roles), and like building it needs sight of the place.
- **Hand in and pick up are right-clicks,** with the Champion.
- **AI beside people always earns what they do.** Difficulty applies to a Team with no people.
- **Anyone playing can pause. Speed changes only with one person playing.**
- **An exact tie for the big monster's attention is chance,** since it stands in the very middle.
- **Upgrade looks are simple shapes,** and every one is Claude's design.
- **Limits against a hostile browser (28 Dec, numbers in `TUNING.limits`):** a line goes one tile at a time, 4 lines a tick from a Player, and 240 messages at once from a connection, then 120 a second. Of overlapping moves in one tick, a Unit follows the last.
- **The refund cap covers removal only.** Clearing Wreckage with Salvage crews still gives a quarter of the price. Nobody can repair first to raise that.

### The interface (James's playtest, 28 Dec)

**The match screen of 30 Dec replaced this layout:** panels sit at the edges and follow your Role. Still true: the map comes first, and panels are judged at 1030x458.

James found it intrusive and left the how to Claude. **The map comes first: judge any new panel at 1030x458,** which is what James played at.

- One 30 pixel bar at the top and one 34 pixel dock at the bottom. Neither wraps: on narrow screens the least needed parts drop out.
- Anything else shows only when it's wanted: Teams behind its button, one hint line, the selection card only for what isn't simply your Champion, End match in the Menu.
- Choosing a building closes the Build menu, and placing or removing hides everything but the top bar.
- At 1030x458 the map is about 87% of the screen, 74% with Build open and 93% while placing.

### How James works

- **James decides the rules.** Offer a recommendation, label anything assumed, and never record a default as James's decision.
- **Keep testing light** until the refactor is finished: type-check, scenarios, one browser pass. No long reviews, stress runs or mutation runs. List small bugs for smoothing.
- **Don't balance** until asked.
- **Host it to review, don't send a bundle at each step.** In the workspace run `npm run build`, then `PORT=8091 node src/server/main.ts` in the background (rooms are in memory, so never restart it under a match: host a fix on another port, open it for James, and say that only the new port has it. Don't leave old ones running: on 28 Dec James kept playing on one), and open `http://localhost:8091/both` in the desktop browser. Don't send input to the screen James is using: test on another display or headless.
- **Bundle only when asked,** or at the end of a session. Never push.
- **Commands for James are pasted into zsh on a Mac:** short lines, no `#` comments, one block a step.
- **Phases normally stop for James's review.** For phases 3 to 7 James waived that on 27 Dec. Still say plainly what wasn't tested.

### Not verified

- macOS, Windows, Safari, two real computers, and a real `cloudflared` tunnel.
- A normal match won by a person. One was played to a loss in a browser, and AI matches finish.
- The last camera fix (no empty space past the map's edge), by hand or browser test.
- In phase 2's browser tests: clicking an enemy on the main map, zoom, middle-drag, Siege time.
- GitHub issues and wayfinder maps: none could be read in the session. #2, #4, #10, #12 and #18 are mentioned in the old notes and may be out of date.
- The checks run on the prototype's rule changes (payout, XP, gold, lock, and on 27 Dec free tiles, farming and AI batches) were throwaway scripts and aren't in the repo. Phase 3's scenarios replace them.
- Whether any of it is fun, and every upgrade's look in a real match.
- The three fixes of 28 Dec by a person. They have scenarios, and placing, dragging, training and removing were rerun in a headless browser.
- The git steps on a Mac. They were rehearsed in zsh on Linux against stand-in repos.
- 27 Dec's prototype changes by hand. It loaded and ran in headless Firefox without errors, and headless Chromium was too slow to play it here, before and after the change.
- Steel, Gear, repair and the advanced factory by mouse. Their rules have scenarios.

---

The game as designed is described by the [progress note of 23 Dec](docs/ideas/2026-12-23-james-progress-for-peter.md) on top of the [spec](docs/ideas/2026-12-22-hero-army-factory-spec.md). This file records what has changed since, and wins where they differ.

## What phase 1 built

- **Where to read:** `src/sim/match.ts` (the rules' interface), `src/sim/view.ts` (what a Player may know), `src/server/server.ts` (rooms and reconnecting), `scenarios/` (the rules as names).
- **James, 26 Dec:** edge scrolling is an option in the Menu, off by default. Someone who drops out has 60 seconds to come back before losing host (and in the lobby their seat and name). Late arrivals waiting for the next match, as in the spec, stays for now.
- **Claude's choices, for James to check:** the mouse isn't captured, so two Teams fit on one screen. Edge scrolling waits 120 ms at an edge, so crossing to the other half doesn't scroll. Closing a tab and opening the same link again is the same person coming back. The server only listens on this computer unless told otherwise. A building is seen when any tile of it is.

## What phase 2 built

- **In:** attacks, attack-move and attack Orders, the six base abilities, the starting Grunts, Towers, monsters and Camps that come back, Champions healing and respawning, Siege time, winning, losing and a draw.
- **Where to read:** `src/sim/match.ts` (the order of a tick), `src/sim/systems/behavior.ts` (what a body does), `src/sim/systems/combat.ts` (hits), `src/sim/content/kinds.ts` (the numbers).
- **The Combat test** is a Host's option in the Lobby, off by default: 30 more Grunts and a Tower a Team, all four abilities, and Cores at a quarter health. It's for playtesting before economy and AI, and isn't balance.

### How combat differs from the prototype, on purpose

| Prototype | Rewrite | Why |
|---|---|---|
| Whoever is listed first strikes first | Hits land together. Two can kill each other, and two Cores at once is a draw | Neither Team is favored (bug 1 below is an exception) |
| Blue's ties go one way for both Teams | Ties are broken as each Team faces, positions snap to a fine symmetrical grid, and pushes don't depend on list order | A mirrored battle stays mirrored to the last bit |
| Equal last hits on a monster go to Blue | The Teams take turns (between teammates, bug 10 below) | The last hit now gets the kill's half |
| Cooldowns of 0.8, 0.9 and 1 second take a tick longer, from float rounding | They take what they say | It was a bug. Those fights end up to 4% sooner |
| Paths know every building | A Team paths round the buildings it knows | A walk can't give away what's in the fog |
| Shots from the fog show their source | Only where they land | Fog of war |
| Left-drag on the map (rewrite, phase 1) scrolled | It selects, as in the prototype. Middle-drag, arrows, the minimap and edge scrolling scroll | Selecting needs it |

## Decided

"No" in the last column means Peter hasn't replied. The main ones of 27 and 28 Dec are in the notes in `docs/feedback/`.

| Decision | Who | Has Peter seen it? |
|---|---|---|
| **3v3 with strict Roles:** one Hero, one Army and one Engineer player a Team, each doing only that. Built: see [What strict Roles built](#what-strict-roles-built) | Peter and James, 29 Dec | Yes |
| Only the Hero player has a Champion. The Engineer has Builders, and trains more at the Core. Built: tickets 27 and 28 | Peter and James, 29 Dec | Yes |
| Only the Engineer builds. **They can build Towers after all,** all three, as in today's game: Towers are James's to change. Peter would like them fed only by Belts, and James decides ([ticket 42](https://github.com/jnissenbaum18/city-salvage/issues/42)). This replaces "no Towers" of 29 Dec. What else defends a base is still [open](https://github.com/jnissenbaum18/city-salvage/issues/42) | Peter, 30 Dec | Yes |
| **The 3v3 Lobby:** first come, first served, and AI plays the Roles nobody takes. Gold is each player's own. All the room is the Army's. When someone has been away a minute, AI plays their Role until they're back | Peter, 30 Dec | Yes |
| **The interface style:** dark panels fixed to the edges, icons and numbers, as few words as possible, and details in tooltips. [Pictures and why](docs/research/2026-12-29-role-interfaces.md). The match screen and the talent tree use it. With Roles you see only your own Role's panel, menus and keys | Peter, 29 Dec | Yes |
| **The talent tree:** a choice in each row like other games, a tiny label such as "+30%" or "NEW" under each, and pointing at one of a pair explains both. In 3v3 you see only your own Role's | Peter, 29 Dec | Yes |
| **The Hero's items:** only for the Hero, crafted in tiers from smaller ones, with 4 places. Sword and armor become items. A first set of 3 basic, 4 middle and 3 top items, about 10 top ones later. A top item needs a strong Relic in the Core or 20 steel, and the Shop suggests a path. Built: [ticket](https://github.com/jnissenbaum18/city-salvage/issues/36). The three top items are agreed for now. The seven others are a first draft Peter never chose. The layout is the one they picked on 30 Dec: three shelves with the best on top, and beside them the piece you clicked with what it goes into over it and what it's made of under it. A piece is bought only once its parts are held. The last basic part comes along with it when there's no place left to hold it in: without that, 4 places never had room for making a third top one, and Peter wants 4 places and three to be possible. An upgrade keeps every ability of its parts and of theirs, and the Shop spells each out by the name of the piece it came from | Peter, 30 Dec | Yes |
| **Recall:** the Hero goes back to its Core by standing still for 5 seconds. Free, and 30 seconds until the next. Later also to an outpost or a mini-Core, once there are any. Built, with these picked by Claude and not yet confirmed: the key is B, the wait starts on arriving, being hurt or doing anything else stops it without starting the wait, not while carrying the strong Relic, only with Roles, and whoever sees the Hero sees it recalling. Numbers in `tuning.ts` (`champion.recall`), rules in `systems/recall.ts`, where `recallPlaces` is the list to add outposts to | Peter, 31 Dec | Yes |
| **Relics:** only strong Camps drop them, at most 3 a match, and maybe one weak Camp has a weak one. The Hero carries it home in a free place and drops it for anyone when they die. In the Core it counts for every Hero on the Team, for good. **Both kinds lie in a chest:** a right-click opens it in 3 seconds, any damage, stun or push cancels that, and only one Hero of either Team opens it at a time. A weak one goes to every Hero on the Team. Built: [ticket](https://github.com/jnissenbaum18/city-salvage/issues/37) | Peter, 30 Dec | Yes |
| **Finds:** goods only or a short boost for the Hero, in pairs alike for both Teams, and a big one that both are told of. Built: [ticket](https://github.com/jnissenbaum18/city-salvage/issues/38) | Peter, 30 Dec | Yes |
| **The Army player** starts with 6 Grunts, 4 Archers and room for 16, with no talent for Archers. Three formations, and a key for marching in formation or not. Three upgrades for each kind of Unit, bought beside training once there's a Forge. Built: [ticket](https://github.com/jnissenbaum18/city-salvage/issues/66) | Peter, 30 Dec | Yes |
| **The Army player's abilities,** with Roles only: Rush on Q from the start, then a choice of two on W (Shields skyward or Patch up), E (Stand fast or Mark) and R (Volley or Breakthrough), as three more Steps of the tree for 1, 1 and 2 points. The Units picked do it, or the whole army, and it takes enough of the right kinds. They cost only waiting, with one wait for the whole army, so splitting it gives no second one. A Volley hurts Units, Champions and monsters, barely buildings, and never friends. **Peter's ideas for later, if needed:** abilities for each group if this feels clunky, a mana bar for the whole army if it's too strong, and an upgrade that lets some Units that aren't siege engines do more to buildings. [What it built](#what-the-armys-abilities-built) | Peter, 30 Dec | Yes |
| **The map starts black** until your Team explores it, as in Age of Empires II, and the server doesn't send what's hidden. Built, [ADR 0010](docs/adr/0010-a-team-is-told-of-the-ground-as-it-explores.md): [ticket](https://github.com/jnissenbaum18/city-salvage/issues/64) | Peter, 30 Dec | Yes |
| **Most resources have to be found.** At the start a Team knows one gold vein and one forest, 6 to 8 tiles from its Core. Its stone, iron, coal and second vein are out of the Core's sight (14 tiles, unchanged), up to 22 tiles out and somewhere else each match, the same for both Teams. A Storage from the first build area reaches each. The places are `found` in `content/map.ts` | Peter, 30 Dec | Yes |
| **Terrain is solid:** nobody walks through a Node, and there are lanes between them. Iron and coal look like pits, the rest like mounds: [ticket](https://github.com/jnissenbaum18/city-salvage/issues/73) | Peter, 30 Dec | Yes |
| **Dev mode is in every match,** for everyone in it, from the Menu | Peter, 30 Dec | Yes |
| **Right-clicking** shows Arrows by default, and all five options stay in the Menu so that testers can compare them: [ticket](https://github.com/jnissenbaum18/city-salvage/issues/65) | Peter, 30 Dec | Yes |
| **Signals:** hold Alt and drag for Attack here (up), On my way (right) or Careful (left), on the map or the minimap. Alt-click still asks for help. Teammates see a mark, an arrow when it's out of view, and hear it. Attack here is answered as a Request is, and a click on its picture sends the Army player's whole army. AI Armies and Heroes come if they're strong enough. Built: see [What signals built](#what-signals-built) | Peter, 31 Dec | Yes. Not played yet |
| **Should resources run low** to a slow trickle, instead of lasting forever? Peter wants it if James agrees. Don't build it before: [ticket](https://github.com/jnissenbaum18/city-salvage/issues/74) | Peter, 30 Dec. **James: asked** | Yes |
| **No Barracks and no Storage: a Mini-Core is both.** Units come only from the Core and Mini-Cores, and the Hero picks which of them to come back at. On `simpler-factory` | James, 1 Jan | **No. Show Peter first** |
| **The Engineer's talents open Recipes, in order, and the first row is free with Roles.** The Army's abilities come a row earlier, so that a Unit can be made when it opens. Archer Towers are Ballista Towers. On `simpler-factory` | James, 1 Jan | **No. Show Peter first** |
| **The plain Tower stays in 3v3 Roles,** as the defense for the early game, until James has worked out more of the Tower line ([ticket 42](https://github.com/jnissenbaum18/city-salvage/issues/42)). Peter remembered 29 Dec as only Towers that need ammo | James, 2 Jan | **No** |
| The Engineer can build a bridge over a river: worth adding, not built yet. That enemies can destroy it is Peter's idea ([ticket 31](https://github.com/jnissenbaum18/city-salvage/issues/31)) | James, 2 Jan | His idea |
| The Core trains one of each Unit at a time, and the Army player queues them all. ~~Barracks add more at once, and need goods brought by Belt~~ (replaced on `simpler-factory`) | Peter and James, 29 Dec | Yes |
| Park the Truck game and build Hero, Army, Factory | Peter and James, 22 Dec | Yes |
| The earner keeps half of mining and kill XP | Peter proposed 24 Dec, James agreed 26 Dec | Their proposal |
| All XP and gold from fighting comes on the kill, never for hits, as in MOBAs | James, 26 Dec | Yes, agreed 26 Dec. It replaces their "damage XP stays personal" |
| Kill gold is split exactly like XP | James, 26 Dec | Yes, agreed 26 Dec |
| That split is the general rule for XP, including destroying buildings | James, 26 Dec | Yes, agreed 26 Dec |
| A building hit in the last 10 seconds can't be removed with `X`, or replaced by a Splitter or Underpass, so kills can't be denied | James, 26 Dec. Replacing is Claude's addition: the same exploit by another key | No |
| No Siege time. A Trebuchet, 30% more to buildings for a minute from the big monster, Walls made of stone and set down from the inventory, items clicked to be placed, and logs as fuel | James, 28 Dec | No |
| Trebuchets are unlocked in the Army Branch. Matches that get stuck are balance, for later | James, 28 Dec | No |
| **A 3v3 is played on wild or open land,** the host's pick in the Lobby, so that Peter and James can compare them. Wild is the map of 240 by 150 with rivers and mountains and everything that comes with them. Open is the one of 30 Dec, 136 by 85 with nothing to go round, and today's Heroes, recall and signals (`OPEN_MAP`, `LobbyState.mapKind`). What belongs to wild land is switched on by the map having crossings, never by its size | Peter, 31 Dec | No |
| The monster lord, in 3v3 Roles on maps with rivers and mountains: minions from a hidden Lair on each side, a little boss at 8:00, then the lord, who ends the minions and gives a big bonus. The numbers are first guesses | Peter, 31 Dec | No |
| Strong guards shut every crossing on the bigger map until they're beaten, then it's open for good for both Teams. A Hero alone does it at about Level 6 or 7. The first big monster comes at 8:00 there. Nothing breakable, and no tunnels, for now | Peter, 31 Dec | No |
| **A cleared Camp stays cleared** on the bigger map with Roles, and its flag gives sight and nothing else. The other Team takes it by standing there for 5 seconds. Built: see [What owned Camps built](#what-owned-camps-built). The way to recall to a crossing and all the numbers but the 5 seconds are Claude's | Peter, 31 Dec | The rules, yes |
| More Camps that come back sooner, so there's always something to fight between attacks. The numbers are Claude's | James, 28 Dec | No |
| Buildings show what's in them, and items are dragged in and out, as in Factorio. Anyone on the Team may, whoever owns the building | James, 28 Dec | No |
| A better look on the same Canvas 2D, not high fidelity, with the old look in the Menu | James, 28 Dec | No |
| Two teammates may pick the same hero, and each hero has its own kit and Branch | Claude's default, James agreed 28 Dec | No |
| An Engineer is meant to be crucial. In the 3v3 every Team has one, so what a Team without one does only matters in today's mode | James, 28 Dec. The 3v3 is Peter and James, 29 Dec | Yes |
| Four new heroes, iron and coal chains, coal as fuel, and made goods for Units, Gear and defenses | James, 28 Dec, from Claude's proposals | No |
| Production pays when it finishes, never on delivery. Items have no owner | James, 26 Dec | No |
| Every item made pays XP at every step of a chain, by the split, Fletchers included, and less per item to compensate (5) | James, 27 Dec. The number is Claude's | No |
| Making items pays no gold | James, 27 Dec | **No: flagged for him** |
| Gold from a Collector stays owner in full, half to each teammate | James, 27 Dec | No |
| Buildings only go on free tiles, and none on a forest | James, 27 Dec | No |
| `R` turns while placing, and is otherwise the ultimate. James foresees problems and chose it to keep moving | James, 27 Dec | No |
| Every upgrade shows | Peter proposed, James agreed 27 Dec | Their proposal |
| A full inventory (20 items) blocks removing what has items in it | James, 27 Dec | No |
| Removal never gives back more than half of what was last paid for that building, a repair included | Claude proposed, James agreed 28 Dec | **No: asked, question B** |
| Two-computer play is in phase 4 | Peter asked, James agreed 27 Dec | His request |
| Finish phases 3 to 7 in one go, then basic multiplayer | James, 27 Dec | No |
| Follow Factorio's rules where possible | James, 27 Dec | No |
| The earlier readings: kill values, even Core kills, the big monster bonus in full, the lock on replacing, Canvas 2D, phase 2's combat calls, input | James, 27 Dec: "the rest is fine" | No |
| AI obeys fog of war | James, 26 Dec | No |
| Difficulty comes from income and timing | Claude's default, not confirmed | No |
| Nothing is built on a forest or any other Node: a Collector goes near it | James, 26 Dec for forests, and 1 Jan for the rest | The reach of 3 tiles is Claude's |
| One Collector, Refiner and Fabricator each, set to one thing at a time, and gold straight to the Players as before | James, 1 Jan | The prices, sizes and limits are Claude's |
| Basic refining is built in phase 3, so the phase 4 playtest can test the Engineer | James, 26 Dec | No |
| PvE first, on a design that allows PvP without a rewrite | James, 26 Dec | Yes, agreed 26 Dec |
| Remove the Truck game from the tree and keep it in tags | James, 26 Dec | Yes, agreed 26 Dec |
| Security waits while testing is only between James and Peter | James, 26 Dec | No |

### XP

Whoever earns XP keeps half, and the other half is divided evenly across the team, earner included. Keep fractions. Any new source uses this rule unless it's added here as an exception.

| Source | Who is the earner | Split |
|---|---|---|
| Each item made, at any step of a chain: 5 | The owner of the building that made it | The rule |
| A Collector's cycle on gold: 10 | The building's owner | The rule |
| Killing a monster | The Champion's player, or the owner of the Unit, Tower or Ballista Tower | The rule |
| Killing a Unit or Champion | The Champion's player, or the owner of the Unit, Tower or Ballista Tower | The rule |
| Destroying a building | The same | The rule |
| **Exception:** a kill by a team's own Core | The team, since nobody owns the Core | All of it divided evenly |
| **Exception:** big monster bonus | Every player on the team | Each gets it in full, as well as the kill XP |

A kill pays 1.8 times the victim's value in XP and 0.42 times in gold. Hits pay neither. Kill gold uses the same split as XP: the killer keeps half and the other half is divided evenly across the team, killer included, or all of it evenly for a Core kill. Spoils of war and the behind bonus raise the amount before it's split. If nobody on a team lands the kill (a monster does), nothing is paid. An owner can't get out of a kill by removing the building: every hit, from anyone, locks removal and replacement of that building for 10 seconds.

### Production rewards

- **Every item pays 5 XP as it lands in the output buffer of the building that made it,** wherever it is in a chain. The owner is the earner.
- **Making items pays no gold.** Collectors on gold make gold, not items, and pay as before.
- **Belts and deliveries earn nothing.** An item is only a type and a place.
- **Farming by removal is stopped by the inventory:** [question 1](#question-1-removal-and-farming).

Why 5: it used to be 10 a raw item, and a stone or plank is two items, so their totals stay at 10. Two arrows stay at 20. A steel goes from 20 to 25.

### Fog of war

An AI player gets the same team view as a person. It sees what its team sees, and has to scout or remember everything else.

- **Sight** is a radius around each of the team's Units, Champions and buildings, as in the prototype. Walls, rocks, mountains and rivers don't block it.
- **Public to both teams, as in the prototype:** each player's talents and levels, team levels, the big monster's timer and Champion death announcements. The ground, Nodes, Camps and the other Core are told only once a Team has explored them ([ADR 0010](docs/adr/0010-a-team-is-told-of-the-ground-as-it-explores.md)).
- **Everything else needs sight.** An enemy building seen before is remembered as last seen, with no live health and no live removal.

## Provisional: James's version, awaiting Peter

These are the numbered questions in the progress note. Build James's version, and keep the numbers in content files.

| # | Question | Build this for now |
|---|---|---|
| 1 | Talent point budget | Costs as in the prototype: 11, 12 and 11, with 14 points at most. With Roles 20, and both of a row (Peter, 30 Dec) |
| 3 | Multiply other XP numbers by 5 | Yes (Claude's suggestion, not explicitly confirmed by James) |
| 4 | Fixed inputs and outputs on every factory building | Yes |
| 5 | Single talents in the tree | Yes. Underpass and Salvage crews can't be skipped on the way down |
| 6 | Units need factory goods | **Since 28 Dec, yes** for Giants, Outriders, Shieldbearers, Catapults and Trebuchets. James chose it, and Peter hasn't answered |
| 7 | Enemy AI plays the teammates' roles | No. Make it a setting, so it's easy to flip |
| 8 | Either team may build near contested nodes | Yes, within 230 pixels |

Question 2, the XP system, is settled above.

## Open

- **How Wreckage is repaired, Claude's choice for James to check:** click it and press Repair, or right-click it with your Champion. `R` no longer does it.
- **What difficulty's income setting covers.** Built as Collectors on gold and passive gold only, and the lobby says so. James hasn't confirmed it ([question 9](#ask-james-first)).
- **Not yet reviewed:** repair details, talent numbers, passive gold and Healer strength, all flagged in the progress note.
- **AI balance under fog.** The prototype's AI saw the whole map, so its match results won't carry over.

## Balance: left for future passes

**More to hunt** (James, 28 Dec): up to 18 Camps, from 10, back after 40 seconds, from 75. The numbers are Claude's. In eight AI matches of each size, at 10:00: gold from fighting went from 1,626 to 2,815 a player in 1v1s and 1,748 to 2,568 in 3v3s, and the average level from 7.4 to 8.9 and 6.0 to 7.2. Mining barely changed, so Engineers are now further behind in gold.

**The rewrite's AI, for the balance pass:** on 27 Dec, with the seeds `npm run batch` uses, one side won most matches (5v5: Blue 15 of 16, and Red 16 of 16 with the bots' random seeds swapped). That was put down to the bots' random choices, on mirrored tests that were too short. On 28 Dec two real side biases in the AI turned up and were fixed, and eight mirrored matches (1v1 to 5v5, no big monster) then stayed identical for 25 minutes. **The batch hasn't been run since, so whether the imbalance is gone is unknown.** Not tuned, at James's word.

James decided on 26 Dec not to balance either of these yet. Don't tune for them until James asks. Numbers are from 32 AI 5v5s on the prototype.

- **Sides.** Blue won 22, against 18 when both teams used the same AI rules. The teammate-only AI rules may explain some of it. It isn't proven, and other asymmetries (who acts first, team-0-only vision) haven't been measured.
- **Match length.** With XP on the kill the median was 17.1 minutes and the longest 38.5, against a 15 to 20 minute target. With gold on the kill as well, one match hadn't ended after 40.

## For the smoothing pass, after the refactor

James decided on 26 Dec not to fix every bug during the refactor, and to smooth it afterwards. So (Claude's way of doing that) test each phase lightly with type-check, scenarios and one browser pass, fix what stops it being playtested, and list the rest here.

Of the 13 found in phase 2's review, 1, 3, 5 to 12 were fixed while finishing the rebuild, and 2 on 28 Dec. 4, 13 and 16 were fixed with heroes and chains, and 14 is much better.

| # | Bug | Where |
|---|---|---|
| 14 | Now and then one tick still takes over 100 ms in a team match. The server catches up | AI planning, or garbage collection |
| 17 | A Builder that's repairing ignores new building orders until the repair ends: up to 49 seconds in a test with the Core at half health (29 Dec) | `actBuilder` keeps its `job` until `needsWork` is false |
| 18 | On some maps, two computer players that choose alike don't build a mirrored factory: one side finds a route for its lines and the other doesn't. Map 9 with no finds, after 43 seconds. Finds bring it out on map 4 too, by giving planks sooner, and on map 5 it's the big find itself (30 Dec) | Probably the route search in `src/ai/`. The Relics and finds scenarios keep clear of it |

## Next, not in the PvE rewrite

- A Tinker's Turret in a gap one tile wide beside a building shuts it, and Units sent that way wait there (34 seconds in one AI match, 31 Dec).
- An Archer sent past a Camp with attack-move can go back and forth with its Brute for minutes: it steps up and shoots, the Brute chases, gives up, goes home and heals (seen 31 Dec, on open ground).
- In even 3v3 matches between computer players, the armies on map 3 meet halfway and hardly ever get past that. On maps 1 and 2 they march into the other base (seen 31 Dec).
- Three computer players against one never broke its base on map 4 of the 3v3 size (three on Team 1, 45 minutes, seen 31 Dec). They built nearly only Archers and Grunts, no siege engines, and attacked in parts against five Towers and a Cannon Tower. They won on the nine other maps tried, in 5 to 23 minutes. With guarded crossings the first attack comes later, and on maps 5 and 8 one defender now holds out as well, for 25 and more than 31 minutes; on maps 1, 2, 3 and 7 the three won in 11 to 23.
- **PvP polish**, permanent hosting and security. Basic multiplayer comes straight after the rebuild.

## The prototype is not the spec here

`prototypes/hero-army-factory-2.html` differs from the decisions above in these ways:

- The AI sees the whole map. Only team 0 has vision at all.
- Removing or destroying a building destroys the items in it (question 1).
- `R` still turns a selected building and repairs wreckage.
- Most upgrades don't show.

## Known bugs: don't port these

| Bug | Where in `hero-army-factory-2.html` |
|---|---|
| Strong walls' range bonus is given by Fast works | `rangeOf` tests Engineer step index 2, should be 3 |
| Belt animation speeds up with Underpass instead of Fast works | `belt()` tests index 1, should be 2 |
| Key 3 selects the team's or the enemy's Builders | `Sim.own(s, ME, 'builder')` passes a player where a team is expected. It should list the player's own |
| `R` doesn't cast the ultimate while a factory building or wreckage is selected (decided 27 Dec) | The keydown handler |
| AI never plans Second wind or Levies, and rarely gets Warden or Hunter | `LEAN` and `LEAN_TEAM` are shorter than the Branches |
| Difficulty's income multiplier reaches only mining and passive gold (see Open). Attack timing also changes with difficulty, as intended | `income`, `wave` |
| The end screen credits delivered stone and planks to the last belt's owner | `goodIn`. It also drives the "Connect it with belts" hint |
| Gifts of 1 gold escape the 20% tax | `Math.round` in the `gift` order |
| A Healer loses its post after an attack-move | `stepHealer` replaces `e.o` before reading it |
| Repair skips talent gates, so Underpass and Steelworks can be repaired without them | The `repair` order checks only the first Engineer step |
| Cancelling a teammate's repair refunds the owner for gold the repairer paid | The `scrap` order |
| Anyone can re-aim or replace a teammate's belt | The `line` and `build` orders |
| Fog leaks: the placement preview, inspected health, destroyed buildings, new wrecks, meteors | The page and `canPlace` |
| "Under attack" alerts exist only for team 0 | `hurt` |
| AI can't make steel | `STEEL_AI` is off |

## Known issues, for later

- `prototypes/hero-online.mjs` exits on a request for `//`, because `new URL` throws. A malformed lobby `set` message from the host also throws, in `Lobby.change`.
- The Truck game's server had the same crash, and another on a WebSocket message over 64 KB. The rewrite's server has neither.
- Online play and the desktop build both use the original demo, not version 2.

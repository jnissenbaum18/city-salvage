# The simpler factory, for Peter to review (2 Jan)

**The Engineer's side is now much simpler: no Barracks, three machines in place of fifteen buildings, and your mini-Cores are in.** It's all on the branch `simpler-factory`. James wants your review before it goes into `main`, because it replaces some things you two had agreed and moves the Army abilities you designed.

*Written by Claude for James.*

## How to play it

1. `git fetch`, `git switch simpler-factory`, `npm ci`, `npm start`, then open http://localhost:8080.
2. In the Lobby press **3v3 Roles** and pick the Engineer. Computer players fill the other seats.
3. Press G and click beside a gold vein for a Collector. Press N for a Refiner, then click it and pick what it makes.
4. To jump ahead: Esc, Menu, Dev mode. Talents, All gives you every talent, and Late match sets up both bases twenty minutes in.

## What James would like from you

- **Is no Barracks all right?** You both agreed on 29 Dec that they would add training and need goods by Belt. Mini-Cores do that job now, and pay from Team storage.
- **Are the Army's abilities all right one row earlier?** They're your design. Nothing else about them changed.
- **Are three machines enough?** They should be easier to learn. Is there still enough to do as the Engineer?
- **Anything under Claude's choices** that you'd do differently.

## What to know before you play

- **Neither of you has played this yet.** It has only been played by computer players and checked by scenarios.
- **Without Roles it starts slower.** The first Engineer talent brings no Builders any more, so your Champion builds alone at first. Computer players often got their stone going up to a minute later.
- **Computer players are about as good as before.** Three against one won 14 of 16 test matches, and 15 of 16 on `main`.
- **Not changed:** how strong Towers are, prices of Units, income, the maps, and everything about the Hero but where they come back.

## What changes what you agreed

| Before | On this branch | Decided by |
|---|---|---|
| Barracks add more training at once and need goods by Belt ([ticket 31](https://github.com/jnissenbaum18/city-salvage/issues/31), 29 Dec) | **No Barracks.** Units come only from the Core and from Mini-Cores | James, 1 Jan |
| Storage is its own building | **The Mini-Core replaces it.** It stores goods and lets the Team build around it, as Storage did, and trains too. It's your mini-Core idea | James, 1 Jan |
| The Hero always comes back at the Core | **The Hero picks a base to come back at,** with a button for each above its panel, before falling or while down | James, 1 Jan |
| Fifteen factory buildings, one for each thing | **Three: Collector, Refiner, Fabricator.** You click one and pick what it makes, as in Factorio | James, 1 Jan |
| Mines and Quarries stand on a patch | **A Collector stands beside it** and collects one thing at a time. Gold still goes straight to the players | James, 1 Jan |
| One Engineer talent opens nearly the whole factory | **It opens in four parts,** in the order you need them: Wood and stone, Iron and weapons, Steel and shells, Siege. Between them are talents that make you better at it | James, 1 Jan |
| Shields skyward and Patch up come after Giants, and Stand fast and Mark after Outriders and Shieldbearers ([ticket 66](https://github.com/jnissenbaum18/city-salvage/issues/66), your design) | **With Roles each comes one row earlier, before those Units.** So Giants open at Level 3 and Shieldbearers at Level 5, and by then your Engineer can make what they cost. The abilities and their prices are as you made them | James, 1 Jan |
| Archer Tower, which shoots arrows | **Ballista Tower,** same price and strength | James, 1 Jan |
| Changing what's made means another building | **Any machine can switch.** What's left inside goes in the Backpack, and it can't switch if that doesn't fit | James, 1 Jan |

## Claude's choices, not confirmed by either of you

- A Mini-Core trains one Unit at a time, at 70% of the Core's speed. It costs what Storage did (50 gold and 8 planks), with the same health, room and reach.
- It's for the whole Team: anyone who trains can train at any of them, whoever built it. With Roles that's the Army for Units and the Engineer for Builders.
- Coming back at a Mini-Core takes 5 seconds longer. If it's destroyed, the Hero comes back at the Core. The other Team can't tell which was picked.
- A Mini-Core doesn't heal the Hero, has no Shop, and can't be recalled to yet.
- **Mass training** is now two of each kind at once at the Core. **Levies** is a free Grunt from the Core every 30 seconds, where it was one from every Barracks. **Forward base** is for Towers alone.

### The three machines

- **Prices:** a Collector and a Refiner cost 75 gold, a Fabricator 100 gold and 10 planks. A Gold Mine was 100, other diggers 55 to 60, and the makers 70 to 140 with some goods. So starting on gold is cheaper than it was. A Fabricator is 3 by 3 tiles, so the cheap ones (bolts, gears, shells) take more room than they did.
- **Reach:** a Collector works up to 3 tiles from its patch. So the first rock or iron often needs no Mini-Core any more.
- **How many on one patch:** as many as would have fitted on it, for each Team. That's one on a small gold vein and two on a 4 by 3 rock.
- **A Collector that isn't told what to collect** takes the nearest thing. A Refiner or Fabricator does nothing until someone picks.
- **Only its owner sets a machine,** and the other Team sees what it makes when they see it.
- Times, amounts and fuel are as they were for every Recipe.

### The talents

| Row | Engineer | Points |
|---|---|---|
| 1 | Wood and stone: rock, logs, stone, planks, bolts, Ballista Tower, Splitter, Mini-Core | 1, **free in 3v3 Roles** |
| 2 | Big crew (3 more Builders) or Thrifty (1 more, and buildings cost 25% less) | 1 |
| 3 | Iron and weapons: iron ore, coal, iron, weapons, Forge, Underpass | 1 |
| 4 | Fast works or Deep mines | 1 |
| 5 | Steel and shells: steel, armor plates, shells, Cannon Tower | 1 |
| 6 | Strong walls, Salvage crews or Frost towers | 1 |
| 7 | Siege: gears and siege parts | 1 |
| 8 | Master builder or Forward base | 3 |

- With Roles you can have every talent of a row, as before. One of each row is 9 points, and everything 16 of your 20.
- **Strong walls, Frost towers** went from 2 points to 1, and so did what Steelworks gave. All of a row's talents do what they did.
- **Bolts** for the Ballista Tower is Claude's name, since it no longer shoots arrows.
- Without Roles the first row brings no Builder now, so your Champion builds until the second row, or until you train one. With Roles the Engineer starts with two, as before.

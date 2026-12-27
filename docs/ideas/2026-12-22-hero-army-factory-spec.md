# Spec: first demo of the hero, army and factory game

> **Update, 26 Dec 2026:** much of this describes the original demo. The [progress note of 23 Dec](2026-12-23-james-progress-for-peter.md) changes belts, talents, Units and XP, and [HANDOFF.md](../../HANDOFF.md) wins over both. The "Agreed change" sections at the end are current.

**Draft, 22 Dec 2026. A first version is built: `prototypes/hero-army-factory.html`.** What changed while building is [at the end](#changes-made-while-building). Based on the [one-page description](2026-12-22-hero-army-factory-one-page.md) and [the notes](2026-12-22-hero-army-factory.md). Lines marked **(new)** are Claude's proposals that Peter and James haven't seen. All numbers are starting points to tune.

## What the demo should tell us

1. Is each branch fun by itself: hero, army, engineer?
2. Does switching between them feel good, or like too much at once?
3. Does putting most of your points in one branch change how a match plays?

It can't test teamwork, because one person plays alone.

## The match

- One player against one computer-run team. One map, the same for both sides (one half is the other turned around).
- **Win:** destroy the enemy core. **Lose:** yours is destroyed.
- Aim for 15 to 20 minutes on Normal, and hard enough to often lose at first. Easy, Normal and Hard.
- Hard gives the computer extra income, and the menu says so. **(new)**
- The computer leans towards a random branch each match, so matches differ. **(new)**
- You only see enemies near something you own.

## Your champion

- One champion for now. Right-click to move and attack.
- **Q:** a bolt that flies toward the mouse. **W:** a slam that hurts and slows everything around you. Both only have a cooldown, no mana. **(new)**
- Heals quickly beside your core. When killed, it comes back at the core after a delay that grows during the match.
- Buy better weapons and armor at the core with gold plus stone or planks. **(new)**

## Leveling

- One personal level. XP comes from fighting and production ([production rule](#agreed-change-production-rewards-26-dec-2026)). Each level gives one point. You start with one. **(new)**
- Points go into any branch. Later upgrades cost more, so a match covers about one and a half branches.

> The table below is the first version. Since 23 Dec every step is a choice between two: see [version 2](#version-2-23-dec-2026).

| Branch | 1 point | 1 point | 2 points | 3 points |
|---|---|---|---|---|
| **Hero (new)** | More health and damage | E: dash | Stronger abilities, shorter cooldowns | R: a big area attack |
| **Army (new)** | Units cheaper and faster to train | Unlocks Giants | Stronger Units, higher population cap | Barracks train two at once |
| **Engineer (new)** | 2 builders, belts and refining | Faster belts and machines | Stronger towers and walls | More builders, cheaper buildings, self-repair |

- **Team level** goes up with the XP of all players, to a maximum of 4. Each level gives stronger Units and towers, a larger base and a higher population cap.

## Army

- **Grunt:** cheap and weak, gold only, 1 population.
- **Giant:** slow and strong, needs gold, stone and planks, 4 population.
- Units come from a Barracks. Drag to select them and right-click to command them. Or set a rally point: they go there and fight whatever is near.
- Population starts at 8. Houses and team levels raise it.

## Base and factory

- **Anyone can build (new list):** Gold Mine, Barracks, House, Tower, Wall. Your champion has to be there to build them.
- **Engineer only (new list):** builders (they build and repair on their own), Belt, Splitter, Quarry, Lumber Camp, Masonry, Sawmill, Storage.
- You build in a circle around the core. Storage containers let you build around them too, which is how you expand. **(new)**

| Resource | Path | Who owns it | Used for |
|---|---|---|---|
| Gold | Gold Mine on a gold vein, no refining or belts | You | Almost everything |
| Stone | Quarry → belt → Masonry → belt → Storage or core | The team | Towers, walls, Giants, weapons |
| Planks | Lumber Camp → belt → Sawmill → belt → Storage or core | The team | Houses, Storage, Giants, armor |

- Drag to lay belts. They link up by themselves when a drag starts or ends at a building.
- Splitters share items evenly between the belts that leave them.
- Unrefined rock and wood can't be stored. If storage is full, the belt stops. **(new)**
- Enemies can destroy belts, which stops the flow until you rebuild them.

## Monsters and pace

- Small monster camps around the map pay gold and XP, and come back after about 75 seconds.
- A big monster appears in the middle at 3:00, and again 3 minutes after it is killed. Everyone gets a 30-second warning. The reward is gold, XP, stone, planks and a short damage boost. **(new details)**
- It gets stronger each time.

## Money from fighting

- Killing an enemy pays gold, split like XP. Since 26 Dec hitting one pays nothing. The total is always less than the Unit cost, about half.
- The team that is behind earns about a third more. **(new number)**

## Controls and screen

- Right-click: move and attack. `Q` `W` `E` `R`: abilities, whatever is selected. `A`: attack-move. `1` champion, `2` army, `3` builders. `Space`: jump to your champion. `Tab`: upgrades. Every building has its own key.
- Top bar: gold, stone, planks, population, both levels, clock and big monster timer. Minimap at the bottom left. A short "what to do next" list for the first minutes.
- Plain shapes, simple sounds, no setting.

## Left out of this demo

More champions, more maps, and the real look. (Online play, teammates and giving gold were left out at first. They are now in [version 3](#version-3-teams-ai-teammates-and-a-lobby-built-23-dec-2026).)

## The computer's team

It uses the same buildings, Units, belts and costs as you. It builds from a fixed plan, fights for monsters with its champion, defends its base and attacks in waves that grow. **(new)**

## How it's built and checked

- A new file, `prototypes/hero-army-factory.html`. The Truck demo doesn't change. It also gets its own desktop app.
- The match rules run without graphics, so the computer can play both sides many times to check match length and balance.
- Checks before Peter plays: belts, splitters and refining deliver; a cut belt stops; no Unit gets stuck; each branch's upgrades work; matches end; no errors in a real browser window.

## Changes made while building

All of these are Claude's choices, made because test matches showed a problem or because the spec left a gap.

- **Siege time:** from 12:00, buildings take 60% more damage for every minute that passes (40% in the first version), and hit less hard. Without it, some computer-against-computer matches never ended.
- **Finished goods pay you:** otherwise the Engineer earned too little. This first paid on arrival at storage. Since 26 Dec it [pays on production](#agreed-change-production-rewards-26-dec-2026).
- **Population:** starts at 8. A House adds 4, a team level 3, the Army upgrade "Horde" 12.
- **Upgrade numbers:** they are on the upgrade screen (`Tab`). The maximum level is 14. Weapons and armor have 3 levels each.
- **The big monster's boost** is 20% more damage for 75 seconds.
- **Remove:** `X` takes down your own buildings and belts for half the price.

## Version 2 (23 Dec 2026)

Peter asked for the changes suggested when we compared the concept with the [scorecard](../scorecard.md). James hasn't seen them. The details are Claude's.

**1. Every upgrade step is a choice between two.** The other one is gone for that match.

| Step | Hero | Army | Engineer |
|---|---|---|---|
| 1 (1 point) | Brawler: health, hits groups. Or Sharpshooter: long range | Drill: cheaper Units. Or Looters: more gold from fighting | Big crew: 3 builders. Or Thrifty: 1 builder, buildings 25% cheaper |
| 2 (1 point) | Dash. Or War cry: nearby Units speed up | Giants. Or Archers (a new Unit) | Fast works: faster belts. Or Deep mines: more gold |
| 3 (2 points) | Earthquake: bigger Slam that stops enemies. Or Triple bolt | Horde: +12 population. Or Elite: stronger Units | Strong walls. Or Frost towers: slow enemies |
| 4 (3 points) | Meteor. Or Rage | Mass training. Or Raiders: fast, and heal between fights | Master builder. Or Forward base: build near your champion |

**2. You can see what the enemy chose, and each choice can be beaten.** Towers beat Grunts, Giants beat Towers, Archers beat Giants and champions, Grunts beat Archers. A panel shows the enemy's upgrades and a tip. The computer also picks some upgrades to answer yours.

**3. The map is different every match.** Gold veins, rock, forests, monster camps and rocks move, always the same for both sides. The spots for the first factory lines keep their shape, but may be mirrored or swapped.

**4. Each branch gives the team something.**

- **Engineer:** the Forge, a building that lets everyone buy level 2 and 3 gear.
- **Hero:** a trophy each time a big monster dies with the champion close by. The whole team hits 6% harder for the rest of the match, up to 4 trophies.
- **Army:** Units that destroy a building bring 8 stone and 8 planks to the shared store.

With one player, this only shows that the branches help each other. Whether it makes teammates need each other can't be tested yet.

**5. Locked buttons are hidden** (Peter's pick, to make the start less overwhelming). Engineer buildings appear after the first Engineer upgrade, and Giants or Archers after the second Army upgrade, with a short message naming what's new. Three more ideas wait until after a playtest: a Barracks that keeps training by itself, a pause while choosing upgrades, and a calmer start.

**Known gap:** the computer never picks Thrifty or Forward base.

**What test matches show** (computer on both sides, 10 matches): they last 9 to 20 minutes and all end. Balance isn't there yet: against another branch, Hero won 4 of 5 matches and Engineer 1 of 5. How it feels for a person is still untested.

## Version 3: teams, AI teammates and a lobby (built 23 Dec 2026)

Peter asked for zero to four AI teammates, a window before the match to wait for people or set up teammates and opponents, and a way for Peter and James to play together online. Details marked **(new)** are Claude's proposals.

**The lobby**

- Your team has five places. The first is yours. Each other place is empty, an AI teammate, or open for a person.
- You choose what an AI player leans towards: Hero, Army, Engineer or random. Random fills the branches the team is missing. **(new)**
- The enemy team is as big as yours, unless you change it. You choose the difficulty and each enemy's branch. **(new)**
- The person who opened the lobby starts the match. Open places nobody took become AI teammates. If a person leaves during a match, AI takes over for them. **(new)**

**What is yours and what is the team's**

| Yours | The team's |
|---|---|
| Gold, level, upgrades, gear, champion, Units, population | Core, base area, stone, planks, team level, trophies, the big monster's reward, what everyone can see |

- **Units:** no limit on how many of each type. Only your population and what you can pay for limit you. (Peter, 23 Dec.) That includes Builders, which you can now train, and a Barracks takes as many orders as you can pay for. Giants or Archers stays a choice for each player.
- **What you build helps the team:** a Gold Mine or a House gives you the full amount and each teammate half. Otherwise five players would fight over the same few gold veins. **(new)**
- **Giving gold:** a button beside each teammate gives 50 gold. They receive 40, because of the 20% tax.
- A teammate's builders also build for you.
- Team levels, the core and the big monster grow with the size of the team. **(new)**

**AI teammates** use the same costs and orders as you, with no extra income. They share the building work, hunt different monsters, defend the base, and join an attack when a teammate starts one, including you. **(new)**

**Playing together online**

- One computer runs a small program that serves the game and passes orders around. Everyone opens a link in Chrome or Edge.
- Every player's page plays the same match from the same orders, so little has to be sent. The pages compare notes, and warn you if they ever disagree.
- `node prototypes/hero-online.mjs` starts it. By itself it only lets this computer in, for example with two browser windows. Adding `--online` opens a temporary public link through the program `cloudflared`, which has to be installed first. Peter decides on that separately. Everyone who hosts runs `npm install` once.
- Someone who arrives during a match waits for the next one. If the host leaves, the next person becomes the host. Anyone can pause.
- People can only join your team for now. People against people comes later.

**Changes to the balance that came with teams (new)**

- Team fights stalled at first: champions wiped out armies in the middle of the map. So champion abilities do about half damage to Units, Units gain 25% health per team level (was 10%), and Brawler gives 20% health (was 30%).
- From 12:00, champions do less damage to Units every minute. In team matches they also stay down longer.

**Checks**

| Check | Result |
|---|---|
| Earlier rule tests, and new ones for teams | All pass |
| Team matches between AI players, 2 against 2 up to 5 against 5 | The last 13 all ended, after 9.5 to 24 minutes |
| Which branch wins one against one (24 matches) | Hero 11 of 16, Army 7 of 16, Engineer 6 of 16. Hero is still the strongest |
| Speed with ten players | About 58 pictures a second |
| Two and three browser windows in one match | They stay the same. When one was changed on purpose, all of them warned |
| A match of 11 minutes in the browser and outside it | Exactly the same |
| 40,000 odd or broken orders | None broke the match |

Not tested yet: two different computers, or a slow connection.

## Next idea: team requests (not built, 23 Dec 2026)

Peter wants quick ways for each player to show what they're making and for teammates to say what they need. He likes the request idea below. James hasn't seen it yet. Details marked **(new)** are Claude's proposals. Peter plays James's version before anything here is built.

**The same system for all three roles**

1. **See:** what each teammate is making or doing shows beside their name. **(new)**
2. **Ask:** Alt-click what you need. The request goes to the players who can help, not the whole team.
3. **Answer:** they click **On it** or **Can't**, and the person who asked sees it straight away. No typing.

| Player | Teammates see | Teammates ask them for | They ask for |
|---|---|---|---|
| Engineer | What's being made, how fast, and what's stuck | Stone, planks, arrows, a tower here | Protection, gold |
| Army | Units in training, army size, where it's heading | Units of a type, help at a spot | Gold, planks, Houses |
| Hero | Health, abilities ready, where they're going | Help here, kill this | "Come with me" to an enemy, a node or the big monster, Units, a tower |

**Example:** you're 15 planks short of a Giant, so you Alt-click the Giant button. The Engineer sees "Peter needs 15 planks" and clicks **On it**. The request clears when the planks arrive.

**Details (new)**

- A request shows the name and color of the person who asked, and a marker on the map if a place matters.
- It clears itself when it's met, or after about 45 seconds.
- If two players ask for the same thing, it becomes one request with both names. Each player sees at most three at a time.
- For Units, **On it** also offers to send them to the person who asked.
- AI teammates answer the same requests, so they're useful when playing alone.

**Decided against:** the Hero player setting a plan for the whole team (Peter, 23 Dec). Hero players use the same requests as everyone, and teammates choose whether to follow.

## Proposed rule: every upgrade shows (27 Dec 2026)

**Status: Peter's rule, waiting for James to agree. Not built.** Best agreed before phase 3, when building and talents arrive, so each one can be made with its look from the start. Details marked **(new)** are Claude's proposals.

**The rule (Peter)**

1. Every upgrade in the game has visual feedback.
2. The change is **big enough that it's clear what the upgrade was**. It can be an added part or a whole new design, whichever suits the upgrade, but never a small detail that's easy to miss. It should look really cool and unique.
3. **The more something costs, the more impressive it looks:** cooler, more intricate, more expensive. This covers upgrades and anything you build or train.
4. **An upgraded building keeps its shape and footprint, and its outside changes:** it looks different and more intricate. The model is Age of Empires 2, where going from the Dark Age to the Feudal Age changes how every building looks but not its footprint. Ours is less extreme: the style stays the same, because the game doesn't change ages, but the building clearly looks upgraded.

**When you see it (new)**

- **On buying it:** a short effect on whatever got better.
- **Afterwards:** the new look stays, and is easy to tell from the old one at the normal camera distance.
- **In use:** if the upgrade changes what something does, the action looks different too.

**Examples (new)**

| What | What you'd see |
|---|---|
| Champion weapons and armor | A new weapon or suit of armor at each level, the last one the most ornate |
| Abilities | A clearly different effect when upgraded |
| Army upgrades | The Units they affect gain something obvious that fits the upgrade, such as a big shield for tougher Units |
| Buildings | Same shape and footprint, with richer walls, roof and trim |
| Belts | Faster belts look different and visibly move faster |
| Core | Same footprint, grander as the team levels up |
| Cheap against expensive | A Grunt is plain and a Giant is elaborate. A Wall is plain and a Steelworks is intricate |

**Limits, so fights stay readable (new)**

- Team colors never change.
- Units and Champions keep their rough size and outline too, so an upgraded Archer still reads as an Archer.
- A small bonus with nothing of its own to change, such as a few percent more income, shows on the building or Champion it helps.
- Fog still applies: an enemy's new look shows once your team sees it. A remembered building keeps its last seen look.

## Agreed change: XP split (26 Dec 2026)

**Status: agreed, built in `hero-army-factory-2.html` on 26 Dec.** Peter proposed this on 24 Dec 2026 and James agreed on 26 Dec. XP is only partly shared, so good players get ahead and their team still benefits. The original demo doesn't use it.

**Before this change:** XP from mining and kills is split evenly across the team.

**The rule:** whoever earns the XP keeps half. The other half is split evenly across the whole team, including the person who earned it.

| XP earned | Team size | Before: earner / each teammate | Agreed: earner / each teammate |
|---|---|---|---|
| 10 (one mining cycle) | 5 | 2 / 2 | 6 / 1 |
| 44 (a monster) | 3 | 16 / 14 | About 29 / 7 |

- It covers the XP that is shared now: mining cycles and kills. ~~XP for damage stays personal, as in version 2.~~ Replaced on 26 Dec, below.
- **James, 26 Dec (Peter agreed the same day):** nothing gives XP or gold for hits, as in MOBAs. All of a target's XP comes on the kill, by this split: 1.8 times its value, which is what its hits and kill used to pay together (a Beast: 79.2). The table above shows the rule on 10 and 44 XP, and a kill now pays more than 44.
- **James, 26 Dec (Peter agreed the same day):** this is the general rule, so destroying a building is split the same way, and a new XP source uses it by default. A kill by the Core is divided evenly. The [handoff](../../HANDOFF.md#xp) has every source and exception.
- The total XP is the same, so team levels aren't affected directly. Playing alone doesn't change.
- Keep fractions of XP instead of rounding. With 10 XP in a team of 3, rounding down would leave each teammate 1 XP instead of 1.7. **(new)**

**Peter's questions, and the outcome**

1. Do you agree with partly shared XP, and is half the right amount to keep? **James agreed to the proposal: the earner keeps half.**
2. Mining pays all match long. Would this put the Engineer too far ahead? If so, mining could stay evenly split and only kills would change. **The proposal stands as written, so mining and kills both use the new split. Whether it puts the Engineer too far ahead is something to watch in playtests.**

## Agreed change: production rewards (26 Dec 2026)

**Status: decided by James, built in `hero-army-factory-2.html`. Peter hasn't seen it.** The original `hero-army-factory.html`, which online play uses, still pays on arrival.

**The rule:** anything earned from making something, gold or XP, is awarded when it's finished, through the building that made it. Moving items never earns anything.

| When this finishes a cycle | Gold | XP |
|---|---|---|
| Gold Mine | 5 to its owner, half that to each teammate | 10, by the XP split |
| Quarry, Lumber Camp | None | 10, by the XP split |
| Masonry, Sawmill, Steelworks | 1.6 to its owner | None |
| Fletcher (2 arrows a cycle) | 1.6 to its owner | 10 to its owner |
| Any belt, Splitter or Underpass, and any arrival at a Storage, Core or Archer Tower | **None** | **None** |

- Items never record who made them. The building already knows its owner.
- A backed-up building stops when its output is full, so it stops earning. **Known hole, open (26 Dec):** destroying the output keeps it earning, even with storage full.
- **Known effect, open (26 Dec):** each refinery in a chain pays, so a steel pays 4.8 gold in all where it used to pay 1.6.
- No recipe may turn an item back into one of its own ingredients, so no item can be earned on twice by going in a loop.
- The rule is about when rewards are given. It adds no new ones: refineries other than the Fletcher still give no XP, so one resource can't pay twice.

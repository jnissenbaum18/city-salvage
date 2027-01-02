# Hero, Army, Factory

A top-down team strategy game in which two teams of one to five players each share a base, grow Champions, armies and factories, and try to destroy the other team's Core.

## Language

### Players and teams

**Player**:
A person or AI with their own gold, level, talents, Units and Champion.
_Avoid_: Operator, Seat (that's the place in the Lobby)

**Team**:
One to five Players sharing a Core, base, Goods, team level and vision.
_Avoid_: Crew, side, Party

**Champion**:
A Player's single character in a match, with four abilities. It respawns at the Core. With Roles, only the Hero player has one, and it's far stronger: a match for a whole group of Units.
_Avoid_: avatar

**Hero**:
Who a Champion is: Captain, Bulwark, Longshot, Mender or Tinker. Picked in the Lobby, for the whole match. With a capital and "Branch", it's the talent tree, which each hero has its own of.
_Avoid_: class, character

**Role**:
The one part of the game a Player has in a 3v3 with strict Roles: Hero, Army or Engineer. It says which Orders they may give, and which Branch they buy from. In a match without Roles, anyone does anything. Only the Hero has a Champion. The Army has the army, and the Engineer has Builders.
_Avoid_: Class, Branch (that's a talent tree)

**Barrier**:
Damage taken before a body's own health is, for a few seconds.
_Avoid_: Shield (that's Second wind's, which takes everything)

**Trap**:
A Snare or Shock mine. The other Team is never shown it.
_Avoid_: Mine (that's a Collector on gold or iron)

**Turret**:
What a Tinker puts up: it stands where it is, takes no Orders, and wears out. A Mortar is one.
_Avoid_: Tower (that's a building)

**View**:
Everything a Player is allowed to know at one moment: what their Team knows, plus their own Orders. People and AI get the same kind.
_Avoid_: Snapshot, state

**Fog of war**:
What hides the parts of the map that nothing of the Team's can see now, the far side of a Mountain included. Ground that isn't explored is black. Explored ground is dark, with what the Team last saw there.
_Avoid_: Scanner, Mapped, Observed

**Explored**:
Ground that something of the Team's has seen at least once. It stays explored. What lies on it (Nodes, rocks, Camps) is found tile by tile, and until then the Team isn't told of it.
_Avoid_: Discovered, revealed, Mapped

**Request**:
What a Player asks their teammates for: goods or gold they're short of, defense of a place, or an attack on one (a Signal's). Only their own Team ever learns of it. Two for the same good are one. It ends when it's met, taken back, or left unanswered for 45 seconds.
_Avoid_: Ping, call, order

**Answer**:
"On it" or "Can't", from a teammate, to a Request. After "On it" the Request stays until it's met or taken back.
_Avoid_: Accept, decline, reply

**Signal**:
What a Player tells teammates about a place with one drag of the mouse: Attack here, On my way or Careful. It's marked there for a few seconds. Attack here is a Request as well, so it's answered. Only their own Team ever learns of it.
_Avoid_: Ping, marker, command

### Before a match

**Room**:
Where people with the same link gather, and where their match is played.
_Avoid_: Party, channel

**Lobby**:
A Room between matches, where the Host sets up both Teams.
_Avoid_: Match Queue

**Host**:
The person who may change seats and start or end the match. It passes on when they leave.
_Avoid_: Server, owner

**Seat**:
One of a Team's five places in the Lobby: open, AI or closed. In a 3v3 with Roles there are three, one for each Role. A Seat becomes a Player when the match starts.
_Avoid_: Slot

### Progression

**Branch**:
One of the three talent trees: Hero, Army or Engineer. A Player can mix them, except with Roles: then they have only their own. Each hero has a Hero Branch of its own.
_Avoid_: Class, role, Suit

**Step**:
One row of a Branch, holding a choice of two or three talents or a single talent. Steps are bought in order. With Roles every talent of a row can be bought, unless they are abilities for the same key.
_Avoid_: Tier, node (that's on the map)

**Talent**:
What a point buys at a Step.
_Avoid_: Research, perk

**Upgrade**:
One of three things an Army player buys for a kind of Unit, in order, beside training: hitting harder (or healing more), then more health, then something of that kind's own. It needs a Forge, works at once for every Unit of that kind they have and train, and shows as a gold diamond on each.
_Avoid_: Step, Talent, tech

**Level**:
A Player's own progress. Each level gives one point.
_Avoid_: Rank, veterancy

**Team level**:
The whole Team's progress, from all its Players' XP. There are five.
_Avoid_: Core upgrade

**Earner**:
The Player who gets the kept half of an XP reward: the owner of the building that made the item or gold, or whoever made the kill.
_Avoid_: Item owner, producer tag

**Gear**:
What makes a Champion stronger, bought and combined at the Shop. It's basic, middle or top, and each of the last two is made of two others, and still does what they did. Buying one buys the parts that are missing too. A Champion holds four pieces and keeps them when it dies. A weak Relic is a piece too, found and never bought.
_Avoid_: Item (that's what a Belt carries), loadout, weapon and armor levels

**Relic**:
What a Champion gets by opening a **chest**, which takes 3 seconds that nothing may interrupt. There are three in a match. A **weak Relic** lies in one easy Camp on each side, can be opened once that's cleared, and is then Gear for every Champion on the Team. The **strong Relic** comes to the middle when the big monster first falls. A Champion carries it to its Core, where it opens top Gear for the whole Team without the steel, and drops it, in a chest again, when it dies.
_Avoid_: Artifact, trinket, orb

**Recall**:
A Hero standing still for 5 seconds to be back beside its Core, or at a Flag on a Crossing its Team has. Being hurt or doing anything else stops it.
_Avoid_: teleport, return, town portal

**Find**:
A crate on the map that a Champion takes by standing still on it for a second. It holds goods, which go straight to Team storage, or a **boost** for that Champion alone. They come in pairs, one on each side with the same in it. The **big find** lands near the middle, and both Teams are told before.
_Avoid_: Loot, treasure, chest, power-up, Relic

**Shop**:
Where Gear is bought, combined and sold. It's at a Team's own Core, for a Champion beside it, and can be looked at from anywhere.
_Avoid_: store, market

**Trophy**:
A Team-wide damage bonus for killing the big monster with a Champion nearby.
_Avoid_: Buff (that's the short boost from the same kill)

### Army

**Unit**:
Anything a Player trains at the Core or a Mini-Core: Builders and the eight army Units. It belongs to whoever ordered it.
_Avoid_: Robot, Drone, minion

**Army Unit**:
A Grunt, Giant, Archer, Outrider, Shieldbearer, Healer, Catapult or Trebuchet. The last two are **siege engines**.
_Avoid_: Troop, bot

**Builder**:
A Unit that builds and repairs by itself for the whole Team, and can't fight. With Roles they're all the Engineer's, and do for them what a Champion does by hand: carry, pick up and set down.
_Avoid_: Worker, Engineer (that's the Branch)

**Population**:
How much army and how many Builders a Player has room for. What they've ordered and is still in a Queue counts too. With Roles, all the room is the Army player's, and Builders need none.
_Avoid_: Supply, Unit cap

**Hold**:
What an Army player tells Units so that they keep their place and fight only what comes in reach. Any other Order ends it. Only their owner sees who holds.
_Avoid_: stand ground, guard, stance

**Row**:
Where a kind of Unit stands in a group sent to fight or marching Together, from what it does: the front row (tough and fighting close), shooters, helpers (Healers), then siege engines.
_Avoid_: rank, Formation (that's how close they stand)

**Line**:
Where the front row is told to stand, drawn on the ground. They face left of the way it was drawn.
_Avoid_: formation, wall (that's a building)

**Formation**:
How close and how deep army Units stand, with what that helps and costs: Wide, Tight or Loose. Each Unit has its own, and it counts only Together, with six near each other.
_Avoid_: stance, Row (that's a kind's place in the group)

**Together, Free**:
How army Units march: Together at the slowest one's speed, keeping their Rows and their Formation, or Free, each at its own speed with no Formation.
_Avoid_: grouped, scatter

**Army ability**:
What an Army player has their Units do at once, with Roles: Rush, Shields skyward, Patch up, Stand fast, Mark, Volley or Breakthrough. It needs enough Units of the right kinds, and one wait counts for the whole army.
_Avoid_: spell, order (that's anything a Player sends)

**Stand fast**:
An Army ability: for a few seconds those Units can't move, take less up close, and stop an enemy's Rush or Breakthrough.
_Avoid_: Hold (that lasts until another Order, and makes nobody tougher)

**Volley, Breakthrough**:
The two Army abilities that warn first, with a circle or a strip on the ground: arrows in waves, or a charge that stuns.
_Avoid_: Meteor (that's a Champion's), barrage

**Rally point**:
Where a Player's new army Units go and fight what they meet. Each Player has one, which their Units from the Core go to as well, and may set another for a single Mini-Core.
_Avoid_: Waypoint

**Queue**:
The Units a Core or Mini-Core is training, and those waiting there, for the whole Team. A Mini-Core trains one after another, slower than the Core. The Core trains the first of each kind at once, and a second of a kind waits its turn.
_Avoid_: Production line

### Base and factory

**Core**:
A Team's main building. Losing it loses the match. No Player owns it, and anyone on the Team trains Units there.
_Avoid_: Truck, nexus, headquarters

**Mini-Core**:
A small Core that a Team builds further out. It trains any Unit, one at a time. It takes every good, adds room to **Team storage**, and extends where the Team may build. A Champion can come back there. Losing one doesn't lose the match.
_Avoid_: Barracks, Storage, outpost, nexus

**Base**:
A place a Champion can come back at: its Team's Core, or a finished Mini-Core. The Player chooses which.
_Avoid_: Spawn, home

**Team storage**:
The goods a Team has, all in one, whichever Core or Mini-Core they came in by. Everyone on the Team pays from it.
_Avoid_: store, stockpile

**Item**:
One piece of anything a Belt carries, on the move or in a building: rock, wood, ore, coal, or what's made of them. It has a type and a place, and never an owner.
_Avoid_: Salvage, package

**Collector**:
A building near a Node that collects one thing from it at a time: gold, rock, wood, iron ore or coal. Gold goes straight to the Players, with no items or Belts. Each Node has work for only so many of a Team's.
_Avoid_: Mine, Quarry, Extractor, digger

**Good**:
An item that a Core and Mini-Cores keep: stone, planks, iron, steel, weapons, armor plates and siege parts. A **made good** is one past planks and stone.
_Avoid_: Resource

**Refiner**:
A building that turns raw items into stone, planks, iron or steel, one of them at a time.
_Avoid_: Masonry, Sawmill, Smelter, Steelworks, refinery

**Fabricator**:
A building that makes what armies and Towers use, one Recipe at a time: bolts, weapons, shells, armor plates, gears or siege parts.
_Avoid_: Forge, factory, workshop

**Machine**:
Any Collector, Refiner or Fabricator: a building that's **set** to something by its owner. Until then it does nothing.

**Recipe**:
What a machine is set to: what goes in, what comes out and how long that takes. Those that work metal burn coal or logs as well. Each item made gives XP, and no gold.
_Avoid_: product, job

**Cycle**:
One completed piece of a building's work. Production rewards are given at the end of one.
_Avoid_: Delivery, tick

**Belt**:
A tile that moves one item along. It never earns anything.
_Avoid_: Conveyor, pipe

**Belt line**:
Every Belt, Splitter and Underpass an item on one of them could have come along or could go on to. Asking for defense of one Belt lights up all of it.
_Avoid_: Supply line, conveyor

**Splitter**:
A tile that shares items evenly between the belts leading away from it.
_Avoid_: Junction

**Underpass**:
A tile where two belt lines cross without mixing.
_Avoid_: Bridge, tunnel

**Port**:
A factory building's fixed input or output tile.
_Avoid_: Socket, slot

**Tower**:
The free-firing defense. It doesn't include the Ballista Tower: name both when a rule covers both. With Roles only the Engineer builds one.
_Avoid_: Turret

**Ballista Tower**:
A stronger defense that fires only while it holds bolts.
_Avoid_: Turret, Archer Tower

**Cannon Tower**:
The heaviest defense, which fires only while it holds shells. Its shots burst.
_Avoid_: Turret, Mortar

**Forge**:
The building that lets the whole Team buy top Gear, and Upgrades for its armies.
_Avoid_: workshop

**Backpack**:
What a Player carries: up to 20 Items, from what they removed, picked up, made or took out of a building. It outlives their Champion.
_Avoid_: Inventory (only the code still calls it that), cargo, bag

**Trade**:
A Champion, or an Engineer's Builder with Roles, moving chosen Items between the Backpack and one of its Team's buildings, whoever owns it.
_Avoid_: Gift (that's gold), loot

**Wall**:
A building that's carried as an Item: **made** of stone beside a Core or Mini-Core, **set down** near its Champion, or an Engineer's Builders with Roles, and **taken up** again.
_Avoid_: crafted, dropped

**Wreckage**:
What a destroyed building leaves, which can be repaired or cleared.
_Avoid_: Salvage, Corpse

### Map and match

**Lane**:
The open ground always left between two Nodes, rocks, a Core and the map's edge, wide enough for an army.
_Avoid_: corridor, path

**Node**:
A gold vein, rock patch, forest, iron patch or coal patch. It's solid ground: everyone walks round it, and nothing is built on it. Iron and coal are pits, gold and rock are mounds.
_Avoid_: Loot, resource point

**Mountain**:
Ground nobody crosses or builds on, in long ridges. It hides what's behind it, and shots go over it. Only the bigger map has any.
_Avoid_: Rock (that's a small patch, or a rock Node), hill

**River**:
Water nobody crosses or builds on. Shots and sight go over it. Only the bigger map has any.
_Avoid_: Lake, water

**Line**:
The river, with a mountain range at one end on some maps, that runs right across the bigger map between a Team's home and the middle. Each Team has one.
_Avoid_: Border, front

**Crossing**:
One of the two or three gaps in a Line, 6 or 7 tiles wide. Every way from one base to the other goes through one of each Team's.
_Avoid_: Bridge, ford, pass, choke point

**Thorns**:
What shuts a Crossing until its guards are beaten: a Brute and two Beasts, stronger than a Camp's. Monsters walk through Thorns and no Player does. Once gone they never come back.
_Avoid_: Gate, wall (a Wall is a building), barrier

**Contested node**:
A Node between the Teams that either may build beside.
_Avoid_: Objective

**Camp**:
A group of neutral monsters that comes back after it is cleared. With Roles its monsters are tougher than a wave's, and on a map with Crossings it stays cleared and leaves a Flag.
_Avoid_: Crash Site, Lair (minions come out of that)

**Flag**:
What stands where a Camp was cleared for good, or a Crossing's guards fell. It belongs to a Team, which sees the ground round it. The other Team takes it by standing there for 5 seconds with nobody of the owner's.
_Avoid_: Outpost, control point, tower

**Wave**:
Neutral monsters that set out for both bases at set times, the same for each Team. Unlike a Camp's, they don't guard a spot: they go for the Core and attack what's in their way.
_Avoid_: raid, creeps, attack (that's what an army makes)

**Big monster**:
The neutral monster in the middle that both Teams want. With Roles on a map with crossings it's the Monster lord, and stands elsewhere.
_Avoid_: Boss (except in code)

**Monster lord**:
The Big monster as the owner of the land, only with Roles on a map with crossings. He sends Minions and Waves at both Teams and his Little boss before he comes himself, and once he's here nobody else sets out.
_Avoid_: Final boss, king

**Little boss**:
The Monster lord's guard, who comes once before him, to a marked spot between the Lines.
_Avoid_: Mini-boss, guard (those are at a Crossing)

**Lair**:
The den that a side's Minions and Waves come out of, one on each half of the map. A Team knows where one is only once it has seen it. It can't be attacked.
_Avoid_: Camp (that has monsters who stay), nest, spawn point

**Minion**:
The weakest monster. A few set out from each Lair every half minute for that side's Core, until the Monster lord comes.
_Avoid_: creep, Grunt (that's a Unit)

**Task**:
What a body was last told to do: idle, move, attack-move, attack, Hold, or for a Champion also work, hand in, trade or pick up. Only its owner knows it.
_Avoid_: Order (that's the message that sets one)

**Combat test**:
A Lobby option for trying fights before there is an economy or AI. It isn't balance.
_Avoid_: Practice, sandbox

# Hero, Army, Factory

A top-down team strategy game in which two teams of one to five players each share a base, grow Champions, armies and factories, and try to destroy the other team's Core.

## Language

### Players and teams

**Player**:
A person or AI with their own gold, level, talents, Units and Champion.
_Avoid_: Operator, Seat (that's the place in the Lobby)

**Team**:
One to five Players sharing a Core, base, stone, planks, steel, team level and vision.
_Avoid_: Crew, side, Party

**Champion**:
A Player's single character, with four abilities. It respawns at the Core.
_Avoid_: Hero (that's the Branch), avatar

**View**:
Everything a Player is allowed to know at one moment: what their Team knows, plus their own Orders. People and AI get the same kind.
_Avoid_: Snapshot, state

**Fog of war**:
What hides the parts of the map that nothing of the Team's can see.
_Avoid_: Scanner, Mapped, Observed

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
One of a Team's five places in the Lobby: open, AI or closed. A Seat becomes a Player when the match starts.
_Avoid_: Slot

### Progression

**Branch**:
One of the three talent trees: Hero, Army or Engineer. A Player can mix them.
_Avoid_: Class, role, Suit

**Step**:
One row of a Branch, holding a choice of two talents or a single talent. Steps are bought in order.
_Avoid_: Tier, node (that's on the map)

**Talent**:
What a point buys at a Step.
_Avoid_: Research, perk

**Level**:
A Player's own progress. Each level gives one point.
_Avoid_: Rank, veterancy

**Team level**:
The whole Team's progress, from all its Players' XP.
_Avoid_: Core upgrade

**Earner**:
The Player who gets the kept half of an XP reward: the owner of the building that made the item or gold, or whoever made the kill.
_Avoid_: Item owner, producer tag

**Gear**:
A Champion's weapon and armor levels.
_Avoid_: Items, loadout

**Trophy**:
A Team-wide damage bonus for killing the big monster with a Champion nearby.
_Avoid_: Buff (that's the short boost from the same kill)

### Army

**Unit**:
Anything a Player trains at a Barracks: Builders and the seven army Units.
_Avoid_: Robot, Drone, minion

**Army Unit**:
A Grunt, Giant, Archer, Outrider, Shieldbearer, Healer or Catapult.
_Avoid_: Troop, bot

**Builder**:
A Unit that builds and repairs by itself for the whole Team, and can't fight.
_Avoid_: Worker, Engineer (that's the Branch)

**Population**:
How much army and how many Builders a Player has room for.
_Avoid_: Supply, Unit cap

**Rally point**:
Where a Player's new army Units go and fight what they meet.
_Avoid_: Waypoint

### Base and factory

**Core**:
A Team's main building. Losing it loses the match. No Player owns it.
_Avoid_: Truck, nexus, headquarters

**Storage**:
A building that takes stone, planks and steel, and extends where the Team may build.
_Avoid_: Cargo Hold, drop-off

**Item**:
One piece of rock, wood, stone, plank, arrow or steel on the move or in a building. It has a type and a place, and never an owner.
_Avoid_: Salvage, package

**Extractor**:
A Quarry or Lumber Camp: makes raw items from a node.
_Avoid_: Miner, Robot

**Gold Mine**:
A building on a gold vein that pays gold each cycle, with no items or belts.
_Avoid_: Extractor

**Refinery**:
A Masonry, Sawmill, Fletcher or Steelworks: turns items into another item. Each item it makes gives XP, and no gold.
_Avoid_: Fabricator, machine

**Cycle**:
One completed piece of a building's work. Production rewards are given at the end of one.
_Avoid_: Delivery, tick

**Belt**:
A tile that moves one item along. It never earns anything.
_Avoid_: Conveyor, pipe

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
The free-firing defense. It doesn't include the Archer Tower: name both when a rule covers both.
_Avoid_: Turret

**Archer Tower**:
A stronger defense that fires only while it holds arrows.
_Avoid_: Turret

**Forge**:
The building that lets the whole Team buy better Gear.
_Avoid_: Fabricator

**Inventory**:
What a Player carries: up to 20 Items, from what they removed or picked up. It outlives their Champion.
_Avoid_: Cargo, bag

**Wreckage**:
What a destroyed building leaves, which can be repaired or cleared.
_Avoid_: Salvage, Corpse

### Map and match

**Node**:
A gold vein, rock patch or forest.
_Avoid_: Loot, resource point

**Contested node**:
A Node near the middle that either Team may build beside.
_Avoid_: Objective

**Camp**:
A group of neutral monsters that comes back after it is cleared.
_Avoid_: Crash Site, lair

**Big monster**:
The neutral monster in the middle that both Teams want.
_Avoid_: Boss (except in code)

**Task**:
What a body was last told to do: idle, move, attack-move, attack, or for a Champion also work, hand in or pick up. Only its owner knows it.
_Avoid_: Order (that's the message that sets one)

**Combat test**:
A Lobby option for trying fights before there is an economy or AI. It isn't balance.
_Avoid_: Practice, sandbox

**Siege time**:
From 12:00, when buildings weaken every minute so that matches end.
_Avoid_: Deadline, sudden death

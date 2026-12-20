# City Salvage

A co-op game in which a team of one to five players enters an enemy-held city, gathers Salvage and Rocket Parts, and escapes by launching a Rocket built on their Truck. One player at a time, the Operator, can leave the first-person fight to command the team from the Truck's Cab.

## Language

### Players and roles

**Operator**:
The one player who commands the team from the Truck's Cab: from the passenger seat in Scanner Mode, or from the driver's seat in Drive Mode when the passenger seat is empty.
_Avoid_: Commander, Truck player, RTS player

**Driver**:
The player in the driver's seat. They are also the Operator unless someone is in the passenger seat.
_Avoid_: Pilot, chauffeur

**Cab**:
The front section of the Truck, with a driver's seat and a passenger seat. Players in the Cab can't be hurt.
_Avoid_: Cockpit, command seat

**Ground Player**:
A player not in the Cab, fighting in first person. A Ground Player in the back of the Truck can still be hurt.
_Avoid_: FPS player, soldier

**Downed**:
On the ground at zero health, unable to do anything, bleeding out until a teammate revives you or you die. Ground Players and the Stranded both go Downed.
_Avoid_: Knocked, incapacitated, DBNO

**Revive**:
To get a Downed teammate back up by staying beside them for a few seconds.
_Avoid_: Res, pick up, heal

**Corpse**:
What a dead Ground Player or Stranded leaves behind, holding their belongings until someone takes them.
_Avoid_: Body, death drop

**Field Map**:
The top-down map a Ground Player can open, showing the team's Mapped and Observed knowledge, Pings, Silhouettes and the Truck, with no command controls.
_Avoid_: Minimap, radar

**Ping**:
A marker any player places for the team, on the Field Map or Scanner, or at whatever they are looking at. One placed on something that moves follows it while it is Observed.
_Avoid_: Flare, callout

**Silhouette**:
An outline on a Ground Player's heads-up display, shown through walls, marking an entity that another friendly entity currently Observes: red for enemies, green for friendly entities.
_Avoid_: Enemy Silhouette, wallhack, enemy marker

### The Truck

**Truck**:
The team's mobile home base, on which the Rocket is built. Its destruction means Defeat.
_Avoid_: Vehicle, base

**Drive Mode**:
The Driver's mode for driving the Truck from a third-person camera behind it.
_Avoid_: Third-person mode

**Scanner Mode**:
The Operator's mode for issuing commands to Units and the Truck through the Scanner.
_Avoid_: RTS mode, command mode

**Scanner**:
The real-time, futuristic 3D radar representation of the city, showing only what the team has Mapped and currently Observes.
_Avoid_: Radar, minimap, hologram

**Module**:
A square component built into the Truck's Module Slots, such as a Fabricator, Cargo Hold or Turret Mount, with its own health. Players use a Module by walking up to it. Modules can be deconstructed and rebuilt to reconfigure the Truck.
_Avoid_: Part, attachment, room

**Module Slot**:
One cell of the Truck's three-dimensional grid of space. Each Module fills a box of Module Slots sized to it.
_Avoid_: Socket, bay

**Truck Expansion**:
An upgrade that enlarges the Truck to hold more Module Slots, during which the Truck can't move. Expansions eventually make the Truck big enough to walk inside.
_Avoid_: Truck upgrade, level-up

**Fabricator**:
The Module where Fabrication happens.
_Avoid_: 3D printer, factory

**Fabrication**:
Turning Salvage into Units, turrets, guns, Upgrades and other items at the Fabricator.
_Avoid_: Building, crafting

**Construction**:
Building and deconstructing Modules, and Truck Expansion. It happens on the Truck itself and needs no Fabricator.
_Avoid_: Fabrication, assembly

**Queue**:
One of the Operator's three ordered lists of work: Fabrication, Construction and Research. Each does one Job at a time, alongside the others.
_Avoid_: Build list, production line

**Job**:
One piece of work in a Queue, paid for when it is added and refunded if cancelled.
_Avoid_: Order, task

**Lock**:
A mark a player puts on a Job they queued, so that no later Operator can cancel it.
_Avoid_: Pin, reserve

**Cargo Hold**:
A Module that stores items, opened by walking up to it. The Large Cargo Hold is a bigger one.
_Avoid_: Chest, storage, locker

**Turret Mount**:
A Module that holds one Auto Turret or Manned Turret.
_Avoid_: Build slot, hardpoint

**Manned Turret**:
A turret on a Turret Mount that a Ground Player controls.
_Avoid_: Gunner seat, mounted gun

**Build Request**:
A Ground Player's request that the Operator start a particular Fabrication or Research.
_Avoid_: Order, vote

**Truck Inventory**:
Everything in the Built-in Hold and all working Cargo Holds together. Ground Players can take from it.
_Avoid_: Locker, stash

**Built-in Hold**:
The small store that is part of the Truck itself and lasts as long as the Truck does.
_Avoid_: Basic cargo hold, trunk

**Auto Turret**:
An automatic gun on a Turret Mount. Like a Manned Turret, it feeds itself turret ammo from the Truck Inventory.
_Avoid_: Sentry, mounted gun

**Research**:
Spending Salvage at the Truck to unlock new technology or boost the whole team. Its steps form the tech tree's three branches: Armory, Engineering and Robotics.
_Avoid_: Tech, upgrading

**Standing Order**:
What the Truck does by itself while nobody is in the Cab: Hold, Gather or Patrol. Set by the Operator.
_Avoid_: Autopilot, AI Operator, auto mode

**Resupply Pack**:
A Fabricated item that restocks a Ground Player.
_Avoid_: Ammo crate, supply drop

**Repair Kit**:
A Fabricated item a Ground Player uses up to repair the Truck or one Module.
_Avoid_: Toolkit, wrench

### Gear

**Gear**:
Guns. Each one is its own thing and keeps its Upgrades when it changes hands.
_Avoid_: Equipment, loadout

**Suit**:
The advanced space suit every Ground Player always wears. It isn't an item and is never lost, but its Upgrades stay on the Corpse when its wearer dies.
_Avoid_: Armor, exosuit, spacesuit

**Upgrade**:
A part fitted to a gun, such as a scope or silencer, or to a Suit, such as plating or servos.
_Avoid_: Attachment, mod, Module

**Upgrade Slot**:
A place on a piece of Gear that takes one Upgrade of the matching type.
_Avoid_: Module Slot, socket

### Units

**Unit**:
Any friendly machine commanded from the Truck; either a Drone or a Robot. A Crew of the Stranded has a few left over from its own Truck, which it can repair but not replace.
_Avoid_: Bot, minion

**Drone**:
A flying Unit.
_Avoid_: Scout

**Repair Drone**:
A Drone that spends Salvage to repair the Truck.
_Avoid_: Medic, mechanic

**Combat Drone**:
A Drone that fights enemies.
_Avoid_: Attack drone, gunship

**Wreckage**:
Metal objects in the city, which only Robots can break down into Salvage.
_Avoid_: Scrap, debris, metal parts

**Falling Wreckage**:
A piece of a spaceship that comes down at a random time and place during a match. It becomes Wreckage where it lands, with loot scattered around it.
_Avoid_: Meteor, supply drop, crash

**Robot**:
A ground Unit that breaks down Wreckage and carries the Salvage back to the Truck, and can also carry Rocket Parts. The team starts with five.
_Avoid_: Worker, gatherer, collector, harvester

**Hauler**:
A slower, tougher Robot that carries three times as much.
_Avoid_: Heavy Robot, truck

**Gunship**:
A heavy Combat Drone.
_Avoid_: Heavy drone, bomber

### The Stranded

**Stranded**:
The enemy: crews who landed before the team and lost their Truck. Built like Ground Players, with the same Suits and guns, all on one side.
_Avoid_: Enemy faction, raiders, bandits, NPCs

**Crew**:
One group of the Stranded, living at its Crash Site. Its members share what they see.
_Avoid_: Squad, faction, gang

**Crash Site**:
Where a Crew lost its Truck, now its camp. Fixed places on the map.
_Avoid_: Camp, base, spawn point

**Stash**:
The pile of Salvage a Crew keeps at its Crash Site, which the team can raid.
_Avoid_: Cache, hoard

**Provoked**:
A Crew that fights the team on sight, because the team came too close or hurt it. Otherwise a Crew is calm and keeps to itself.
_Avoid_: Aggro, alerted, hostile

**Sentry**:
A small turret a Stranded Engineer builds in the field.
_Avoid_: Enemy turret, Auto Turret

**Barricade**:
Cover a Stranded Engineer builds in the field. It stops bullets until it's shot down.
_Avoid_: Wall, cover

**Shout**:
Something one of the Stranded calls out, such as "reloading" or "man down", so players nearby can hear what they're doing.
_Avoid_: Callout, voice line, bark

### Knowledge of the city

**Vision Radius**:
The area around a friendly entity in which it can see, limited by sight lines so that buildings block it.
_Avoid_: Sensor range, detection range

**Observed**:
Currently inside at least one friendly entity's Vision Radius and sight lines, indoors and outdoors alike. Observed surfaces appear brighter on the Scanner than surfaces that are only Mapped. Enemies, friendly entities and interactable objects appear on the Scanner only while Observed.
_Avoid_: Visible, live

**Mapped**:
Any surface (building exterior, building interior or terrain) that a friendly entity has seen at any point. Mapped surfaces stay on the Scanner permanently, drawn darker than Observed ones.
_Avoid_: Explored, discovered

### Before the match

**Party**:
One to five players gathered through the same link.
_Avoid_: Lobby, squad, room

**Ready**:
A player's signal that they want to start. A Party enters the Match Queue when every member is Ready.
_Avoid_: Vote, accept

**Match Queue**:
Where Ready Parties wait to be combined into a team of up to five. A Party can choose to play without strangers.
_Avoid_: Queue (that means the Operator's), matchmaking lobby

### The match

**Salvage**:
The resources gathered from the city, spent on Fabrication, Research and the Rocket. It comes in two kinds: Metal Ingots and Rare Metals.
_Avoid_: Loot, scrap

**Metal Ingots**:
The common kind of Salvage.
_Avoid_: Metal, iron

**Rare Metals**:
The scarcer kind of Salvage, used to gate more advanced items.
_Avoid_: Rares, crystals

**Rocket**:
The vehicle the team builds on the Truck from Salvage and parts looted in the city, defends while it is built, and boards to escape.
_Avoid_: Shuttle, escape ship

**Launch Pad**:
A Module that, once Deployed, turns the Truck into the immobile base on which the Rocket is built.
_Avoid_: Platform, base platform

**Deploy**:
To set up the Launch Pad, converting the Truck into the Rocket's construction hub. The Truck can't move afterwards.
_Avoid_: Unpack, anchor

**Rocket Hull**:
The Rocket's shell, built on the Deployed Launch Pad.
_Avoid_: Rocket exterior, frame

**Rocket Part**:
A rare item, such as a flight computer or engine part, that must be found in the city, brought back to the Truck by a player or Robot, and installed in the Rocket Hull. It isn't Salvage.
_Avoid_: Component, artifact, quest item

**Launch Countdown**:
The three minutes between installing the last Rocket Part and the Rocket's liftoff, during which the team defends it. It is aborted if nobody is aboard when it ends.
_Avoid_: Launch timer, hold-out

**Extraction**:
The team's escape from the city: the Rocket lifts off with at least one player aboard. Players left behind die.
_Avoid_: Evac, exfil, Extraction Point, Salvage Quota

**Defeat**:
The end of the match for the whole team, caused by the Truck's destruction.
_Avoid_: Wipe, game over

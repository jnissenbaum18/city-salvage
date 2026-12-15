# The Stranded (the enemy)

The team isn't the first crew to land on this planet. The **Stranded** are crews who came down before them and lost their Truck. They have no Fabricator and no way to build a Rocket. They survive by scavenging and guarding what they have, and they want the team's Truck. All of them are on one side; they never fight each other.

They are built like players: each has a body that walks, a Suit with Upgrades, a backpack and a gun, and moves by exactly the same rules. Every tick each one decides which keys to hold, as a player would, and the game then walks, reloads and fires for it the same way it does for a player. So the Stranded board the Truck the way players do, and their guns and Suit Upgrades work the same.

## How it works today

### Crews and Crash Sites

- The map has four **Crash Sites**, each with a **Crew** living there. Each Crew has several Stranded humans, a few leftover Drones and Robots, and a **Stash**: a pile of Salvage at the Crash Site that the team can raid.
- There are three kinds of Crew (garrison, scavengers and warband), each with its own people, machines and Stash. See the numbers below.
- Smaller teams meet fewer people in each Crew, but always at least one of each role the Crew has. Each Stranded's health also scales with team size. See [team-size.md](team-size.md).

### The roles

| Role | Gun | Suit Upgrades | Fights from | Special |
|---|---|---|---|---|
| Rifleman | Assault Rifle | Light Plating | 25 m | The common one. Sidesteps now and then |
| Marksman | Sniper Rifle | Light Plating, Sensors | 120 m | Sees 150 m. Holds its post and never moves up |
| Heavy | Chaingun | Heavy Plating, Servos | 15 m | Keeps firing for 1.5 s where it last saw someone |
| Engineer | Shotgun | Light Plating | 35 m | Revives fastest, builds Sentries and Barricades, repairs the Crew's machines |

Each one moves closer if it's much further than it likes to fight from, and backs off if the team gets much closer. Below 30% health, all but the Marksman fall back towards the Crash Site, still firing.

### Keeping to themselves: calm and provoked

A Crew is **calm** until something **provokes** it. While calm, it watches the team pass and leaves it alone. A Crew is provoked when:

- any of its people or Drones sees the team within 35 m of one of them or of the Crash Site;
- anything of the team hurts anything of the Crew's (a person, a machine, a Sentry or a Barricade); or
- it sees the Truck within 25 m of its Crash Site, plus 15 m for each Truck Expansion. A big Truck is a big prize.

Once provoked, it fights the team on sight. It stays provoked for 60 seconds after it last saw the team, then calms down and everyone goes back to their posts.

### Seeing and hearing

- **Seeing.** Six times a second, each Crew looks around with all its people and flying machines. A Crew shares what it sees, as the team does: if one of them sees a player, they all know where. They see players on foot or at a turret, the team's Units, and the Truck. They don't see through walls. Players in the Cab, aboard the Rocket or Downed are not targets.
- **Hearing.** The team's gunfire carries as far as players hear it (see [weapons-and-combat.md](weapons-and-combat.md)). A calm Stranded who hears gunfire within 80 m of its Crash Site becomes suspicious and walks over to look, for up to 20 seconds. If that takes it close enough to see the team, the Crew is provoked. A provoked Crew that hears gunfire knows where the team is.
- From first seeing someone, a Stranded takes 0.6 s to fire.

### Fighting

- Each one shoots whoever the Crew is after if it can see them, or else the nearest of the team it can see.
- Their shots go further off than the gun's own spread, by a set amount for each role, and twice as much while moving. Standing still, they aim down the sights as players do.
- If they can't see anyone, they go to where the team was last seen and look around. The Marksman stays at its post.
- **Boarding the Truck.** To get at someone in the back of the Truck, they go round to its open end, line up, and walk in, just as players do. Once inside they're carried along with it.
- They can't take anything from the Truck Inventory. Nobody can, except the team.

### Being hit

- Shots hit one of the Stranded anywhere in an upright shape 2.2 m tall and 1 m across: bigger than a player (1.8 m and 0.8 m), so they're easier to hit. A placeholder until playtests say otherwise.

### Health bars

- Each of the Stranded keeps its full health (its role's, scaled for team size), so players see a bar over it: green to empty, then a dark red bar with "Downed" counting down its bleed-out. Their machines, Sentries and Barricades get bars too. Bars show only within 60 m and in your own line of sight (walls hide them; the Truck doesn't yet).

### Practice targets

- For trying guns out, the real server puts five lone Stranded around the Truck at the start of each match (`PRACTICE_TARGETS` in content/practice.ts). They belong to no Crew, so they never move or fire back, but they go Downed and die like any other. The same switch gives every player an Assault Rifle and a Rocket Launcher when they spawn (`PRACTICE_KIT`). Start the server with `PRACTICE=0` to leave both out. Scenarios have them only when they ask for them.
- Gunfire at the start still carries: every Crash Site is within hearing of where the Truck starts.

### Downed and revived

- A Stranded human at zero health goes **Downed**: on the ground, out of the fight, losing 50 health over 30 seconds. Shots and explosions take from that too, so the team can finish one off.
- A Crew member can **revive** it by standing beside it: the Engineer in 2.5 s and comes from up to 40 m away; anyone else in 6 s, and only if they're within 10 m. It gets back up with 30% of its health.
- When it dies, it leaves a **Corpse** with everything it carried. Each of its Suit Upgrades has a half chance of being on it too.
- Auto Turrets and Drones leave Downed Stranded alone; finishing them is up to the players.

### The Engineer's work

- In a fight, every 30 seconds, it builds a **Sentry** (up to two per Crew) or else a **Barricade**, 2 m towards the team. A Sentry takes 5 s and a Barricade 3 s.
- A **Sentry** fires at the nearest of the team it can see, while its Crew is provoked, until its 300 rounds run out.
- A **Barricade** stops bullets until it's shot down. It doesn't block walking.
- While the Crew is calm, the Engineer repairs the Crew's machines, Sentries and Barricades within 30 m.

### The Crew's machines

Drones and Robots left over from their Truck. They're the same as the team's (same health, speed and guns), but Research doesn't improve them, and a Crew can repair them but **never build more**.

- **Robots** strip Wreckage within 90 m of the Crash Site and carry the Salvage to the Stash, so the Crews compete with the team for Wreckage.
- **Armed Drones** (Combat Drones and Gunships) go after the team while the Crew is provoked. Otherwise every Drone circles over the Crash Site.
- A **Scout Drone** is the Crew's eye in the sky. Once provoked, it flies to where the team was last seen.

### Picking things up

While calm, a Stranded picks up anything lying near the Crash Site or within 15 m of itself, if it has room in its backpack: dropped items, Corpses, and what spills out of a destroyed Cargo Hold. It never takes from its own Stash. It carries Salvage and Rocket Parts back to the Stash, where the team can take them back.

### The endgame

Building the Rocket is loud. Once the Truck is Deployed, every Crew whose Crash Site is within 100 m of it comes for the Rocket and won't stop. Crews further away don't hear it. So where the team Deploys decides how big the last fight is.

### Shouts

The Stranded shout what they're doing, so players nearby can hear them. Shouts are heard half as far as gunfire, and nobody repeats the same Shout within 4 seconds. The lines are: contact, Truck spotted, heard something, lost them, reloading, man down, reviving, building cover, falling back, and "for the Rocket". The client will turn these into voice lines (pass 6).

## Numbers

All in [stranded.ts](../../src/sim/content/stranded.ts): the roles, the Crews and every distance and time above.

| Crew | People (most important first) | Machines | Stash |
|---|---|---|---|
| Garrison | Marksman, Heavy, Engineer, Rifleman, Rifleman | Scout Drone, Robot | 120 Metal Ingots, 20 Rare Metals |
| Scavengers | Rifleman, Engineer, Rifleman | 2 Robots, Combat Drone | 80 Metal Ingots, 8 Rare Metals |
| Warband | Heavy, Rifleman, Engineer, Rifleman, Heavy | Scout Drone, Combat Drone, Gunship | 150 Metal Ingots, 30 Rare Metals |

Health: Rifleman 100, Marksman 90, Heavy 150, Engineer 90, before team size. Downed, bleeding and reviving: `downed` in [balance.ts](../../src/sim/content/balance.ts). Where the Crash Sites are: [map.ts](../../src/sim/content/map.ts).

## Not built yet

- Barricades don't block walking, only bullets.
- The Stranded don't use Resupply Packs, swap guns, or fit Upgrades they pick up.
- They don't get tougher as the match goes on (decided: not for now).
- Tuning. A provoked Crew can destroy an unattended Truck in well under a minute. Every number waits for playtests.
- Their voices, and drawing them (pass 6).

## Where it lives

- [stranded.ts (system)](../../src/sim/systems/stranded.ts): Crews, seeing and hearing, deciding, fighting, jobs, machines, Sentries, damage, Downed, Corpses and Shouts.
- [stranded.ts (content)](../../src/sim/content/stranded.ts): roles, Crews and numbers.
- [players.ts](../../src/sim/systems/players.ts): walking, which the Stranded share with players.
- [combat.ts](../../src/sim/systems/combat.ts): firing, sides, damage and what provokes a Crew.
- [units.ts](../../src/sim/systems/units.ts): getting about, hauling and firing, shared by the team's Units and the Crews' machines.

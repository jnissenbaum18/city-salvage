# Enemies: the Stranded (draft for pass 5)

> **Parked, 26 Dec 2026: this is about the Truck game.** Kept as a record; don't build from it. The files it mentions are in the `truck-game-*` git tags. See [HANDOFF.md](../../HANDOFF.md) for the current game.

**Built in pass 5.** This draft is kept for its reasoning. What was decided is in HANDOFF.md, the terms are in GLOSSARY.md (callouts became **Shouts**, since "callout" is kept away from Pings), and how it works today is in [docs/game/stranded.md](https://github.com/jnissenbaum18/city-salvage/blob/truck-game-final/docs/game/stranded.md). Where the two differ, those win.

Answers to the open questions (user, 2026-12-15): the Stranded can pick up what's on the ground (such as what a destroyed Cargo Hold spills) but can never take from the Truck Inventory; players go Downed and get revived too; players unlock the chaingun through Research; Crews don't get tougher over time for now; and the pressure system is to be tuned once the MVP runs.

## Decided so far (user, 2026-12-15)

- **One side.** All Stranded are on the same side and never fight each other. This may change later.
- **Built like players.** The Stranded are the same kind of thing as players in the simulation: a body that walks, a Suit, gear, a Corpse. They can do what players can, including **boarding the Truck**: walking into its back, like players.
- **Mostly passive.** Crews keep to themselves. They attack only when the team comes within range or attacks them first.
- **Revivable.** A Stranded human who loses all health goes **Downed** for a while, and a Crew member (mainly the Engineer) can revive them.
- **Leftover machines.** Crew Drones and Robots are what's left of their own Trucks. Crews can repair them but **can't build more**: every one destroyed is gone for good.
- **A chaingun.** The Heavy carries a belt-fed chaingun, held at the side and fired from the hip. Players can have it too.
- **Callouts.** Enemies shout what they're doing ("Reloading!", "Truck spotted!"). The sound comes later, but the events are built now.
- **The endgame is local.** Only Crews close enough to see or hear the Rocket being built come for it, not every Crew on the map.

## The idea in one paragraph

The team isn't the first crew to land on this planet. Other salvage crews came down before them and lost their Truck: wrecked on landing, destroyed by another crew, or stripped for parts. They are **Stranded**: no Truck, no Fabricator, no way to build a Rocket. They survive by scavenging and guarding what they have, and they all want the one thing that could get them home: **your Truck**. They wear the same kind of Suits as the players, carry the same guns, and still have a few Drones and Robots left from their Trucks, just without a base to build more. Mostly they keep to themselves and guard what they have.

This fits the friend notes too: "factions with minor differences" and "RTS + FPS is the differentiator". The enemies are a mirror of the team, so every gun, Suit Upgrade and Drone built for players is also enemy content. It also keeps a door open to player-versus-player later: a Stranded crew is what an AI team without a Truck looks like.

## New terms (proposed)

| Term | Meaning |
|---|---|
| **Stranded** | The enemy: crews that lost their Truck. Every enemy belongs to a Crew. |
| **Crew** | One Stranded group: a few humans plus their Drones and Robots. Crew members share what they see, like the team does. |
| **Crash Site** | Where a Crew's Truck died, now their Camp. A wreck with barricades, a Stash and Sentries. Placed at the map's enemy spawn points. |
| **Stash** | What a Crew has scavenged, kept at its Crash Site: Salvage, Rare Metals, ammo, and sometimes a Rocket Part. Worth raiding. |
| **Sentry** | A turret built by a Stranded Engineer: the Crew's version of an Auto Turret. |
| **Downed** | A Stranded human at zero health, on the ground for a while. A Crew member can revive them; otherwise they die. |
| **Provoked** | A Crew the team has attacked, or that has seen the team come too close. It fights, and may hunt (see Pressure). |

## The Crew roles

Each mirrors something the players have. Numbers are first guesses for playtesting.

### Light

- **Kit:** assault rifle, or sniper rifle (the **Marksman** variant). Light plating. Fast.
- **Rifle Light:** the most common enemy. Moves between cover, flanks while others hold the team's attention, falls back to the Crew when hurt.
- **Marksman:** holds a long sight line (down a street, across open ground) and stays there. A visible scope glint so it's fair. The Truck and open ground are its hunting grounds; buildings are the counter.
- Drops: its gun, some ammo, sometimes a Suit Upgrade.

### Heavy

- **Kit:** heavy plating plus Servos, and a **chaingun**: belt-fed, held at the side and fired from the hip. It spins up before it fires, has a long belt and a slow reload, and sprays widely. It's deadly up close and wasteful far away. Its user can't aim down sights and walks slowly while firing.
- **Behaviour:** slow, walks into the open, soaks damage. **Suppresses:** keeps firing at where it last saw someone, even through cover, so the team has to move or flank instead of peeking.
- The fight the team should plan for: focus fire, explosives, or a Gunship.
- Drops: the chaingun and heavy plating. The chaingun is also a player gun (see the questions for how players get it).

### Engineer

- **Kit:** pistol or shotgun, light plating, a tool. Weak in a straight fight; a priority target.
- **Builds in the field** (taking a few seconds, interruptible):
  - **Barricades:** cover for the Crew, which blocks bullets and movement and can be shot down.
  - **Sentries:** a small turret with limited ammo. Mirrors the Auto Turret.
  - **Launches the Crew's Drones.** It can't build new ones.
- **Repairs:** Crew members' plating, Sentries, barricades and the Crew's leftover Drones and Robots.
- **Revives** Downed Crew members if it gets there in time. Other Crew members can revive too, but more slowly.
- Drops: Repair Kits, Salvage.

### Crew Drones and Robots

Leftovers from the Crew's own lost Truck, flying and working alongside it. Same bodies as the team's Units, but red. A Crew can repair them but **can never build more**, so every one the team destroys weakens that Crew for the rest of the match.

- **Spotter Drone** (the team's Scout Drone): circles over the Crew. Anything it sees, the whole Crew knows. Shooting it down blinds the Crew. Usually the first sign a Crew is near.
- **Attack Drone** (the team's Combat Drone): harasses players in the open, drops back to the Engineer for repairs.
- **Scavenger Robot** (the team's Robot): strips Wreckage and carries Salvage to the Crash Site. **The Stranded compete for the same Wreckage**, so Falling Wreckage becomes a race, and an Engineer's Robots are an easy target that weakens the Crew.
- A few Crews still have a **Gunship**: rare, and announced when it's seen.

### Mixes

| Group | Who | Where |
|---|---|---|
| Scavengers | 1–2 Scavenger Robots, 1 Rifle Light, sometimes a Spotter Drone | Around Wreckage |
| Patrol | 2 Rifle Lights, a Spotter Drone | Between the Crash Site and its Wreckage |
| Fire team | Rifle Light, Heavy, Engineer, an Attack Drone | Sent to hunt the team |
| Garrison | a Marksman, a Heavy, an Engineer, Sentries and barricades | Guarding the Crash Site |

## How they behave

### What a Crew knows

Like the team, a Crew shares its sight: whatever one member or Drone sees, they all know about. Each enemy goes through four states:

1. **Unaware:** doing its job (guarding, scavenging, patrolling) and leaving the team alone.
2. **Suspicious:** heard gunfire or a Truck, or found a body. Goes to look, carefully.
3. **Fighting:** the team came within the Crew's range, or attacked it. The whole Crew knows where they are. Just being seen far away isn't enough: a Crew watches the team pass at a distance and lets it go.
4. **Searching:** lost sight of them. Goes to where they were last seen, then gives up after a while and goes back.

This uses what's already built: sight lines, the noise every gunshot makes, and pathfinding.

### Fair fights

- They miss more at range and when moving, as players do, and they take a moment to react when they first see someone.
- A Crew never knows where the team is without seeing or hearing it. No cheating through walls.
- They hesitate before rushing a Truck with working turrets, and fall back when they've lost half their Crew.

### Pressure: why the team keeps moving

The Crews are passive, so the push to keep moving comes mostly from the map and from the team's own choices:

- **Wreckage runs out.** The Wreckage near the Truck gets stripped, and the Crews' Scavenger Robots are taking it too. The next pile is further away, often near someone's Crash Site.
- **Provoked Crews hunt.** A Crew the team attacked doesn't forget. It sends a **Fire team** after the team, to where it last saw or heard them, until the Fire team is beaten or loses the trail.
- **The prize gets bigger.** Every Crew is close to the edge, and wants the Truck. A Crew's range grows as the Truck grows, so a big Truck parked near a Crash Site may provoke that Crew without a shot being fired.

So a careful team can sneak past most Crews. A loud one ends up with several Crews hunting it.

### The endgame

Deploying and building the Rocket are loud and easy to see. **Crews close enough to see or hear it come for the Rocket**, the only way off the planet. Crews across the map don't. So where the team Deploys matters: next to two Crash Sites is a big fight, and a quiet corner of the open ground is a smaller one. Clearing nearby Crash Sites before Deploying is a real strategy.

### Growing harder through the match

The Stranded don't Research or build. Their kit is fixed when the match starts, but Crash Sites further from the team's start (and out on the open ground) have better-kitted Crews. Crews only get weaker as the team destroys their machines. (Whether they should get tougher as the match goes on is an open question.)

## What they drop, and why to fight them

- Every human who dies (not Downed: dead) drops some of its gear (gun, ammo, sometimes a Suit Upgrade) on a Corpse, like a player.
- A Crash Site's **Stash** is the big prize: Salvage, Rare Metals, and sometimes a Rocket Part. Clearing a Crash Site is a choice: a hard fight for a big pay-off.
- So killing the Stranded pays off, but Wreckage stays the steady source of Salvage. This answers the friend note "kill NPCs for points, but not all the points".

## Team size

The team-size list already scales how many enemies there are and how tough. Proposed: fewer people per Crew and fewer Fire teams for small teams. Each Crew keeps its roles, so a single player still faces the same mix of enemy types.

## Open questions for the user

1. **Inside the Truck.** Once the Stranded board, what can they do? Fight inside it, surely. Can they also take items from the Cargo Holds, or sit in the Cab and drive the Truck away?
2. **Players Downed too?** If the Stranded are built like players and can be revived, should players also go Downed and be revivable by teammates before they respawn?
3. **Getting the chaingun.** Do players unlock it through Research (the armory branch), by picking one up from a Heavy, or both?
4. **Tougher over time?** Should Crews get better kit as the match goes on, or stay as they start? This draft says they stay, so the team's growth is what changes the balance.
5. **Pressure.** With passive Crews, is "Wreckage runs out, provoked Crews hunt, and a big Truck nearby provokes them" enough push to keep moving?

## Building order once agreed

1. Make enemy humans the same kind of thing as players (body, Suit, gear, Corpse, boarding the Truck), then one Rifle Light that sees, hears, moves, shoots, and goes through the four states. The rest copy it.
2. Crews: shared sight, Crash Sites at spawn points on the map, Garrisons.
3. Downed and revives. Heavy (and the chaingun) and Marksman. Then the Engineer: barricades, Sentries, repairs.
4. Crew Drones and Scavenger Robots competing for Wreckage.
5. Provoked Crews and Fire teams; the local endgame; drops and Stashes; callout events.
6. Team-size scaling.

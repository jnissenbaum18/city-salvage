# Peter's design session, 20–21 Dec 2026

> **Parked, 26 Dec 2026: this is about the Truck game.** Kept as a record; don't build from it. The files it mentions are in the `truck-game-*` git tags. See [HANDOFF.md](../../HANDOFF.md) for the current game.

*Peter + Claude. These are Peter's positions, so they stay tentative until James agrees (see the ticket comments of 21 Dec). They respond to James's comments of 20 Dec on #2, #5, #6, #7, #8, #9, #12 and #14.*

> **22 Dec: the scope is smaller for now.** After their call, Peter and James chose top-down co-op against the computer. See [the pivot notes](2026-12-22-topdown-coop-pivot.md) for what changed and what is parked.

## The big shift: the Operator is a support player

Peter's original framing was "an RTS player and an FPS player", and it made the Operator a god role. In the playtests the Operator's army decided the match. The new framing: **the Operator is just another player, one who sees the game from an RTS view.** Their role is support and control. They are not a commander of armies.

- **Home vs forward.** Roles split by place.
  - **Home is the Operator's:** the base around the Truck, the economy, keeping the base safe, recon, and moving the Truck.
  - **Forward is the Ground Players':** they find resources, take sites, mine them, hold them and bring Salvage home.
  - An Operator who gets bored puts on a Suit and goes forward.
- **Small Unit cap.**
  - The Operator starts with 5–10 Units (Robots count) and can grow to about 25 through upgrades. Some of those are always busy hauling.
  - A combat Unit is always weaker than a Ground Player at the same stage.
  - Micro stays light because there are few Units.
- **The Operator doesn't set up fights forward.** Dropping turrets at a fall site, from Peter's 18 Dec #8 brainstorm, is now the Engineer's job.
- **The base can move, at a cost.** In the demo the Truck moved but the base around it didn't, and that felt wrong.
  - Truck Modules ride on the Truck, as James proposed on #14. Truck space is the limit.
  - Ground buildings pack up and then **drive on their own**, steered by the Operator (Peter, 21 Dec, deck review). They don't load onto the Truck: tying everything to it felt too restrictive. The Truck can go ahead and the buildings follow. They can unpack anywhere, not only near the Truck (Peter, 21 Dec). Packing and unpacking takes time, and nothing is produced meanwhile.
  - Wheeling a whole base up to the enemy must cost a lot: lost production, a slow and exposed convoy, and unpacking under fire.
  - Managing this is a logistics puzzle for the Operator, about the economy rather than fast clicking.
  - Engineer field camps don't move. They stay until they're destroyed or abandoned (Peter, 21 Dec), so you leave them behind and build new ones.

## Characters

A character is a **Suit**. **Any player can wear any Suit at any time**, with no limit per team, so nobody gets boxed out.

| Character | What they do | Their responsibility | Build order |
|---|---|---|---|
| **Operator** (Suit + the Cab) | Keeps the team safe and informed | Truck position, base defenses, recon, drops, the economy | 1 |
| **Soldier** (James's Assault) | Clears the way | Takes defended spots, protects teammates | 1 |
| **Miner** | Brings in the money | Opens Wreckage fast, mines more, carries more | 2 |
| **Engineer** | Builds and fixes away from the Truck | A small field camp (cap of about 3: drop-off, turret, maybe a revive point with a longer revive), repairs | 3 |
| **Heavy** | Holds the line | Stops pushes, kills Tanks, guards the haul home | 4 |
| **Scout** | Sees first, hits where it hurts | Spots and marks, raids haulers, sabotage | 5 |

- **Merges:** Peter's Bombardier and #15's Brawler fold into Heavy. Stealth and Marksman fold into Scout. The "commander-type Suit" is the Operator Suit.
- **Build order:** the Operator and Soldier first, balanced against each other as the two sides of the game. Then add the other Suits one at a time on top.
- **Every Suit has a basic weapon,** ideally a unique, weak one per Suit.
- **A team of five of the same Suit must be winnable, but hard** ("cheesy", like five supports in League of Legends). The game is built for mixed teams.
- **"Main character energy" is allowed:** one great player can carry. The limit is the map: one person can't be in two places, with several falls at once, a Truck under attack and haulers to escort. Skill isn't capped.
- **One support Suit** (Peter, 21 Dec): the Operator Suit, focused on the Cab. Field support goes to the Engineer (repairs, cover) and the Scout (recon, marking).
- **Swapping Suits** (Peter, 21 Dec): at the Truck or a field camp, in a few seconds, for free. Your player level stays with you.

## Third-person view for some roles (Peter, 22 Dec, to discuss with James)

- **Peter's idea:** certain Suits are played in third person, seen from behind, as a third view next to first person and the Operator's RTS view. Other Suits don't have it.
- **The Suit is designed around that view** (Peter), to help balance it and make it more engaging.
- **Peter's lore:** the Suit's cameras build a 3D, out-of-body picture of the wearer and their surroundings, like the live view on a Tesla's screen.
- **Always third person** (Peter, 22 Dec): these Suits never switch to first person. There's no timer and no power cost, because the view is part of what the Suit is.
- **The Suit decides which views you get** (Peter, 22 Dec): some Suits allow the Operator role (RTS, seen from above at an angle), others allow first person (FPS), and others allow third person (TPS).
- **Camera** (Peter, 22 Dec): fairly close behind the player, like Gears of War but slightly further out.
- **Why have it** (Peter, 22 Dec): one objective of the game is to merge different playstyles, and third person is another playstyle out there.

Claude's suggestions, not decided:

- **Fair corners:** the picture shows only what the wearer or the team can really see. The rest is a plain outline from the Mapped city, with no enemies in it. This follows from the lore and the existing Observed and Mapped rules (ADR 0002), and stops third person from being a free look around corners.
- **Which Suits are third person:** the Heavy, Engineer and Miner are the best candidates. The Soldier and Scout stay in first person for aiming.
- **Balance through the Suit, not the view:** since third person is unlimited, the Suit's own weapons, range and speed have to make up for the extra awareness. For example: strong up close, weak at long range.
- **First test:** the Miner, who is next to be built after the Operator and Soldier.

## The Cab

- **Only the Operator Suit can run the Cab.** Anyone can wear it. This differs from James's #8, where any player can take the Cab.
- **One player is connected to the Cab at a time. The Cab is never split** (the "two Operators" idea was turned down earlier).
- **Connecting from the field ("the link")** is a late upgrade of the Operator Suit, so for most of a match one player does the RTS work.
  - While linked, your body stands in the field, exposed. A 1–2 s delay going in is suggested.
  - Moving the Truck and building big Modules may still need you physically in the Cab.
- **Someone physically in the Cab overrides a remote link.** Camping in the Cab is fine, because that's the job.
- **An idle connection drops.** After dropping out there's a **5 s lock** before you can reconnect, so contests for the Cab don't come down to latency.
- **Solo play:** one player switches between both views (the Battlezone model). The role-vs-role 1-v-1 is dropped.
- **Team size 1–5 is flexible.** Design rule: **nothing in the Cab should need someone sitting there.** Standing Orders carry the work, and James's Gather default covers an empty Cab.
- **Rocket fix** (Peter, 21 Dec): anyone can install Rocket Parts by hand at the Truck. Otherwise, with only the Operator Suit able to use the Cab, a team of five Soldiers could never launch.

## Pace and progression: "power fantasy, RPG-style"

**The world sets the pace, not the fastest player.** Ground Players should feel powerful and grow stronger over the match, the opposite of Call of Duty, where anyone can die to anyone at any time. Agreed by Peter, 21 Dec:

> **Peter, 21 Dec: the attack rhythm needs more thought, and James's input.** This is not a zombies mode: it must not feel like hordes attacking every minute. How often attacks come, how big they are and how much quiet there is between them is a key feature, still open.

1. **The heartbeat** is Falling Wreckage (about every 45 s, with a warning) plus Stranded attacks on a rough schedule you can see coming on the Scanner. No lanes.
2. **Drop-pod machines** from the space war overhead land at random and attack anyone, both teams and the Stranded. They're rare early and common late.
3. **Enemy tiers:**
   - Crawlers (weak, everywhere)
   - Stranded crews (medium)
   - drop-pod machines (strong)
   - bosses at a few marked spots, with big rewards
4. **Leveling:** each player has a level that stays with them when they swap Suits, and each Suit also has its own upgrades. Everything lasts for the match only.
5. **Unit cap:** as above.
6. **Attacks scale** with the team's level and size, so a solo player and a team of five both feel the pressure.
7. **Late game:** in PvP the other team becomes the main fight. In co-op, bosses, the sunrise deadline and the machines fill that role.

*Crawlers* are a demo invention (small, fast creatures that attack up close and come out of Falling Wreckage). They're not in the glossary yet.

## Drop-offs

- Resources are **never collected automatically.** Something has to be built where you drop them off, like a lumber camp in Age of Empires 2. Otherwise the Operator is weaker straight away.
- Drop-offs are built by the **Operator** (near the Truck, through a Robot) or the **Engineer** (further out, as part of a field camp) (Peter, 21 Dec, deck review). An earlier version said the Miner or the Engineer; whether the Miner still can is open. Early on, everyone walks back to the Truck.
- **The Soldier's weakness:** they can carry Salvage, but can't turn it into anything away from the Truck unless a teammate has built a drop-off nearby.
- Moving the Truck forward shortens the walks but exposes the Truck.

## Peter's answers to James's comments of 20 Dec

| Ticket | Peter |
|---|---|
| #2 PvP shape | Agree: several teams on one map. Asked why fighting is optional. Agreed proposal: **contact between teams is forced** (e.g. Wreckage falls between bases), **fighting is a choice.** |
| #2 Deadline | Try it, but he wants to see it in a real game. It may be one game type, not every match. Different planets with different rules would be a nice later idea. Define the base game first. |
| #2 Solo vs a team of five | Decide later. |
| #12 Modes | **Disagrees** with dropping "defeat the enemy". Launching before a deadline and beating the enemy are different goals, so they're different modes. |
| #14 Base | Agrees with the update: the Truck is the only base, the Rocket is a Module on it, the Truck braces for the countdown, and moving cancels the countdown. Adds: ground buildings can pack up at a cost (above). |
| #8 Empty Cab | Agrees: no AI Operator that spends Salvage. Queues keep running, and the default is Gather. Adds: only the Operator Suit uses the Cab, plus the Cab rules above. |
| #7 Suits | Agrees for now with Assault/Soldier, Heavy, Engineer and Scout, plus the Miner. Build the Operator and Soldier first. |
| #9 Loot | Agrees, as long as drops come from the Stranded (computer crews). A player's Corpse holds only their own belongings, for now (can be reopened). |
| #5 Mining | Agrees. Now in the Soldier demo. Hogging: one idea is a **hauler's cut** (25% of what you deliver is yours to spend). |

## How we work

- Each person grills with their own Claude and posts "my position, to confirm" on the ticket. A ticket closes when the other person confirms. Big disagreements go to a call.
- Peter's design pattern: brainstorm, solve, find the new problems the solution creates, repeat, and keep what you like. Problems are part of the process.
- **AI prototyping is the big shift.** A feature can be tested within minutes, so ideas get tested right away instead of being planned ahead. A research ticket asks which minimal game-design process and agent skills would support this.

## Demos (branch `prototype/crew-online`)

| Demo | File | Notes |
|---|---|---|
| The support Operator | `prototypes/operator-only.html` | Reworked 21 Dec: 6–20 Units, base defenses, recon, buildings that pack up and drive on their own, Modules on the Truck, drop-offs, field camps, four enemy tiers, a computer Soldier and Miner. The attack rhythm is one tunable table (`RHYTHM`) at the top of the script. |
| Soldier, first person | `prototypes/soldier-only.html` (source in `prototypes/soldier-src/`) | The computer plays the Operator. Hold F to mine open Wreckage (#5). |
| Desktop app | `prototypes/desktop/` | Tauri, 3 MB `.exe`. Build with `node prototypes/desktop/build.mjs operator` or `soldier`. |

## Peter's first playtest of the support Operator (21 Dec, Normal, won in 16:30)

6048 Ingots, 44 kills, 4 raids, 18 orders a minute. Overall: calm to the point of dull, no real threat, and unclear what things were for. He liked that the Rocket is built in stages.

| Note | What changed in the demo |
|---|---|
| Soldier stood around | Clears enemy camps, scouts ahead, falls back when hurt |
| No reason for Turrets or Walls | Raids come sooner, grow, and often go for outlying buildings |
| Didn't feel stronger; Ingots piled up | Every building has two upgrade levels |
| Rally points, queues, number keys | B sets a rally point; Research and Modules queue; Robots start as groups 1 to 4 |
| Couldn't see health or damage | Health bars on everything; click anything, enemies too, for its numbers. There is no armor |
| Rare Metals, Rocket Parts, Truck slots unclear | A goal checklist shows what the next Rocket step needs and where to find it |
| Wreckage ran out too fast | About twice as much in each pile |

Not decided:

- **Robot jobs: not for now** (Peter, 21 Dec). Different kinds of Robots start to take over what the players on foot do. The dullness of sending one horde still needs another answer.
- **Replayability** (raised by Peter, 21 Dec). Every match has the same map, boss spots, goal and best plan. Not solved.
- **More resource types,** as in other RTS games.
- **The Scout Drone.** It pulls the Operator away from the base, which should be their focus. Peter is torn on keeping it.

## Still open

- **Whether there are raids on the base at all** (Peter, 21 Dec, deck review). The demo has them only so we can feel them. If yes: how often, how big, and how much calm in between. It shouldn't feel like a zombies mode. This is a discussion for Peter and James to have together, not a question for James to answer alone.
- Whether to build one role at a time. This is Peter's idea, to discuss with James.
- Whether James agrees that only the Operator Suit uses the Cab.
- The hauler's cut against hogging.
- Whether field camps count against a cap.
- Whether bosses pull the team too far from the Truck.
- Whether a cap of about 25 Units makes the Operator feel weak late in the match.
- Whether Crawlers stay as the weakest enemy tier.
- **The setting** (Peter, 22 Dec): not sure the game is only set in a city. The Operator demo looks more like a desert, so the location stays out of the one-sentence goal.

## Next build

Rework the RTS demo into the support Operator: a small Unit cap, defenses, recon, buildings that pack up, and drop-offs. That's the "Operator first" step (agreed by Peter, 21 Dec).

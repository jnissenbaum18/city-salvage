# Spec: first demo of the hero, army and factory game

**Draft, 22 Dec 2026. Nothing is built yet.** Based on the [one-page description](2026-12-22-hero-army-factory-one-page.md) and [the notes](2026-12-22-hero-army-factory.md). Lines marked **(new)** are Claude's proposals that Peter and James haven't seen. All numbers are starting points to tune.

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

- One personal level. XP comes from fighting, from mining gold and from finished goods reaching storage. Each level gives one point. You start with one. **(new)**
- Points go into any branch. Later upgrades cost more, so a match covers about one and a half branches.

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

- Damaging an enemy pays a little gold, and killing it pays more. The total is always less than the Unit cost, about half.
- The team that is behind earns about a third more. **(new number)**

## Controls and screen

- Right-click: move and attack. `Q` `W` `E` `R`: abilities, whatever is selected. `A`: attack-move. `1` champion, `2` army, `3` builders. `Space`: jump to your champion. `Tab`: upgrades. Every building has its own key.
- Top bar: gold, stone, planks, population, both levels, clock and big monster timer. Minimap at the bottom left. A short "what to do next" list for the first minutes.
- Plain shapes, simple sounds, no setting.

## Left out of this demo

Online play, other players on your team, giving gold and the 20% tax, more champions, more maps, and the real look.

## The computer's team

It uses the same buildings, Units, belts and costs as you. It builds from a fixed plan, fights for monsters with its champion, defends its base and attacks in waves that grow. **(new)**

## How it's built and checked

- A new file, `prototypes/hero-army-factory.html`. The Truck demo doesn't change. It also gets its own desktop app.
- The match rules run without graphics, so the computer can play both sides many times to check match length and balance.
- Checks before Peter plays: belts, splitters and refining deliver; a cut belt stops; no Unit gets stuck; each branch's upgrades work; matches end; no errors in a real browser window.

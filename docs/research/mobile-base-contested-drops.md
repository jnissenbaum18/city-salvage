# Mobile base chasing contested, falling resources: has anyone built it?

Research for [#13](https://github.com/jnissenbaum18/city-salvage/issues/13), 18 Dec 2026. Came out of [#8 What happens when nobody is the Operator?](https://github.com/jnissenbaum18/city-salvage/issues/8).

Terms follow [GLOSSARY.md](../../GLOSSARY.md): the Operator commands from the Truck; Ground Players fight in first person; Falling Wreckage comes down mid-match and becomes Wreckage that yields Salvage. "Suit" is the swappable, upgradable class idea from the #8 brainstorm (not yet in the glossary).

**The four elements** (from the ticket):

- **A. Mobile base** that moves to follow resources.
- **B. Contested drops**: the economy runs mainly on resources arriving mid-match, plentiful early, contested from mid-game, at several sites at once; starting resources run out fast.
- **C. Economic classes**: FPS classes defined by their economic job (Miner, Engineer, Soldier, Bombardier, Stealth).
- **D. Low-micro commander** whose decisions centre on the drops: which to contest, when to move the base, preparing a site.

**Source quality.** Developer statements, official sites and Steam store pages are *primary*. Wikipedia, fan wikis, guides and reviews are marked as such. Several pages (PC Gamer articles, MassivelyOP, EA's Hazard Zone briefing) were truncated or refused fetching; claims resting only on search snippets of them are flagged *unverified*. Claims from general knowledge with no source fetched in this pass are flagged *unverified (memory)*.

## Direct answer

**No shipped game found combines all four.** Each element exists somewhere, and a few games have two:

- **A + B-ish, PvP, no commander:** *SAND: Raiders of Sophie* (walking mobile bases scavenging wrecks, then extracting) and *Last Oasis* (walking bases forced to migrate as the sun burns the map).
- **B, FPS-only:** *Battlefield 2042 Hazard Zone* had satellites crashing mid-match carrying the loot everyone fights over. It is the closest match to Falling Wreckage as a mechanic, and it was wound down within six months.
- **A + D, RTS/FPS hybrid:** *Empires* (Source mod), where the commander sits in a Command Vehicle that is the team's base and loss condition.
- **D-ish + raiding haulers, RTS/FPS hybrid:** *Allegiance*, whose whole match revolves around defending your miners and killing theirs.
- **C, co-op PvE only:** *Deep Rock Galactic* and *Barotrauma* have classes defined by jobs (drilling, building, repairing), but in PvE, with no commander or rival team.

The specific combination of **a team-vs-team RTS/FPS hybrid where the commander's base drives to mid-match drop sites, and Ground Player classes are economic jobs that let them stake a site before the base arrives**, appears not to exist. City Salvage would be new there.

## Summary table

| Game | A Mobile base | B Contested drops | C Economic classes | D Low-micro commander | Raiding haulers |
|---|---|---|---|---|---|
| SAND: Raiders of Sophie (EA Jun 2026) | **Yes** (Trampler) | Partial: fixed wrecks/ruins, extraction | No (crew roles emergent) | No commander | Boarding and PvP over loot |
| Last Oasis (2020) | **Yes** (Walkers) | Partial: whole map regions expire | No | No (MMO clans) | Pirates vs haulers |
| Battlefield 2042 Hazard Zone (2021) | No | **Yes**: satellites fall mid-match | Specialists, not economic | No | Scanner reveals drive carriers |
| Empires (Source mod) | **Yes** (Command Vehicle) | No (fixed resource points) | Infantry classes incl. Engineer | Commander builds, doesn't fight | Not central |
| Allegiance (2000) | Partial (constructors build new bases) | No (He-3 asteroids) | Partial (miner-hunting stealth path) | Commander is economy-centred | **Core loop** |
| Battlezone (1998) / BZ2 | Partial (Recycler deploys) | Partial: scrap from wreckage of destroyed units | No | No (same player commands and pilots) | Scavengers are targets |
| Homeworld: Deserts of Kharak (2016) | **Yes** (Carrier) | Artifacts at marked sites (mode) | No | No (classic RTS micro) | Salvager raids |
| Silica (1.0 Nov 2026) | No | No | No | Partial (AI can take the seat) | Not documented |
| Foxhole (2017–) | No | No (fixed, regenerating fields) | **Emergent** logistics role | No commander | **Partisans raid logi** |
| Deep Rock Galactic (2020) | No (drop pod) | No | **Yes** (Driller, Engineer, Scout, Gunner) | No | n/a (PvE) |
| Barotrauma (2023) | **Yes** (submarine) | No | **Yes** (Captain, Engineer, Mechanic, Security) | Captain is a player who also walks | n/a (mostly PvE) |
| Last Train Home (2023) | **Yes** (train) | Scavenging stashes, single player | No | Single player | n/a |
| Dune: Spice Wars / Dune 2000 | No | Partial: spice fields, blooms, worms | No | No | Harvesters are targets |
| C&C MCV | Partial (repack and move) | No | No | No | Harvesters are targets |
| Battle-royale supply drops | No | **Yes** (care packages) | No | No | Drops are bait |

## Mobile bases

### SAND: Raiders of Sophie (Hologryph / TowerHaus, tinyBuild; Early Access 22 Jun 2026)

**What it has.** Players design modular walking fortresses ("Tramplers") in an editor, save them as blueprints, and drive them across a procedurally generated desert, scavenging "cities, ruins, and shipwrecks" for loot, contracts and artifacts, then must "locate an extract point" and escape with loot and Trampler intact ([Steam store page](https://store.steampowered.com/app/1431300/SAND), *primary*). Combat is PvPvE against rival crews and undead; a Storm Dive mode adds sandstorms that raise the risk of losing loot (same). So: **A yes**, B partial (wrecks are fixed map content, not mid-match drops), no commander, no formal classes.

**Raiding.** Trampler weapons, boarding and base defence are core ([Gematsu](https://www.gematsu.com/2023/06/open-world-pvpve-survival-game-sand-announced-for-pc), search snippet; *unverified*). PC Gamer framed it as "Sea of Thieves on land, but even tougher for solo players" ([PC Gamer, 23 Jun 2026](https://www.pcgamer.com/games/fps/sand-raiders-of-sophie-is-like-sea-of-thieves-on-land-but-even-tougher-for-solo-players/), headline only; body truncated).

**Reception.** Steam English reviews Mixed (51% of ~8,100) overall but Very Positive (81%) recently (store page, Dec 2026). A reviewer cited a steep learning curve and performance issues (search snippet; *unverified*).

**Lesson.** The mobile base as the star works and sells the fantasy. Loot that makes you a target ("valuable loot attracts danger") is the hook; but the extraction structure means there is no long-running team economy, and solo or small crews struggle.

### Last Oasis (Donkey Crew, 2019 EA / 2020)

**What it has.** Walkers are wooden mobile bases; the sun scorches the land so the habitable zone shifts and players must keep moving. Rather than respawning resources in place, the game spawns new maps, plus "expedition" maps that last a few hours before the sun destroys them. Clans can claim territory but "eventually have to pack up their bases and move somewhere safer" ([PC Gamer, 5 Jul 2019, quoting the developers' Reddit AMA](https://www.pcgamer.com/au/nomadic-mmo-last-oasis-has-a-dynamic-map-eve-inspired-trading-and-wont-be-epic-exclusive/)). Project lead Florian Hofreither: "We wanted to go away from how other survival games handle respawning resources" (same). **A yes**, B partial (expiring regions rather than drops).

**Snowballing.** The developers intended a territory owner to earn a cut from visitors harvesting there, hoping big clans would protect small ones from pirates (same). In practice, Steam reviews sit at Mixed (~20,000 reviews) ([Steam](https://store.steampowered.com/app/903950/Last_Oasis/), *primary*); big-clan dominance and offline raiding were recurring complaints (*unverified (memory)*).

**Lesson.** Forcing migration by expiring the land kills turtling, exactly as City Salvage wants. The MMO persistence is what let big clans snowball; a match-based game with a reset avoids most of that.

### Empires (Source engine mod)

**What it has.** An RTS/FPS hybrid where the commander sits in the **Command Vehicle (CV)**; whoever is inside is commander; destroying it loses the round. Structures can only be placed near friendly infantry or the CV ([Empires wiki, Command Vehicle](https://wiki.empiresmod.com/Command_Vehicle); [official commanding docs](https://www.empiresmod.com/docs/commanding_and_research.htm), *primary*). The wiki advises the CV "is not to be used in combat." **A yes, D partial**: the commander does build and research rather than micro, but resources are fixed refinery points, not drops.

**Lesson.** The closest existing analogue of the Truck: the base is a vehicle with a loss condition, and building is gated on proximity to it *or* to infantry. That is precisely the "Ground Players stake the site, then the Truck arrives" pattern, in embryo.

### Homeworld: Deserts of Kharak (Blackbird, 2016)

**What it has.** The Carrier is a mobile HQ, transport and production/resupply base ([gamepressure guide](https://www.gamepressure.com/homeworlddesertsofkharak/carrier/z58f43), fan guide). Reviewers called resource gathering "likely the most traditional aspect" of the game (search snippet of review; *unverified*). Skirmish has an artifact mode where artifacts appear at marked locations and must be carried back by a Baserunner (gamepressure; *unverified* beyond fan guide). Metacritic 79 ([Wikipedia](https://en.wikipedia.org/wiki/Homeworld:_Deserts_of_Kharak)).

**Lesson.** A mobile carrier alone doesn't make an economy feel mobile: resources were static and the Carrier mostly parked. Artifact retrieval (carry a prize to your base under fire) was the mode closest to our hauling fight.

### Last Train Home (Ashborne / THQ Nordic, 2023), Barotrauma, traction cities

- **Last Train Home**: single-player; the train is the mobile hub you upgrade while scavenging "ever-dwindling supplies" (Digital Trends, via search snippet; *unverified*). Metacritic ~83 (Wikipedia). Praise for train management; "repetitive" scavenging flagged (Vaporlens aggregate; *unverified*). No contest for resources.
- **Barotrauma**: the submarine is the mobile base; jobs are Captain, Engineer, Mechanic, Security, Medic, Assistant (fan wiki and hosting guides; *unverified*). The Captain steers and delegates but is also a walking player. Mostly co-op PvE.
- **Mortal Engines–style traction cities**: no close match found. *Tracktopia* (Steam) has a city on tracks as a super-unit with capped movement per turn ([Steam](https://store.steampowered.com/app/3292710/Tracktopia/), *primary*); it's turn-based and doesn't chase resources.

### Command & Conquer MCV

The MCV deploys into a Construction Yard; in some titles it can be repacked (Red Alert 2 with "MCV Repack" enabled, Red Alert 3 by default) and moved to a new Tiberium field ([StrategyWiki, RA3 Expanding](https://www.strategywiki.org/wiki/Command_%26_Conquer:_Red_Alert_3/Expanding); community guides). A guide notes the trade-off: relocating tends to leave "a trail of bases" behind ([ludo.guide](https://www.ludo.guide/guide/command-conquer-red-alert-2/don-t-stick-with-your-original-base-too-much)). In C&C the base is mobile in principle but the meta is expansion, not migration.

## Contested drops

### Battlefield 2042 Hazard Zone (DICE, Nov 2021)

**What it has.** Squads of four recover data drives "from crashed satellites" and extract; AI forces and rival squads compete; a scanner shows drive locations and drives carried by other players; **new satellites carrying multiple drives fall mid-match**; the first extraction opens about halfway, the last sparks a final scramble (EA Battlefield Briefing and PC Gamer tips, via search snippets; [PC Gamer, 22 Nov 2021](https://www.pcgamer.com/hazard-zone-tips-how-battlefield-2042s-extraction-mode-works-and-how-to-win), intro only). Developers: the objective "is not to kill, but to extract... with as many data drives as possible" (snippet; *unverified*). **B yes.**

**Raiding.** The scanner revealing carriers turns every carrier into a hunted target, which is exactly the "raid the hauler" dynamic.

**Reception.** DICE announced in May 2022 that support was "winding down" because the mode hadn't "found the right home in Battlefield 2042"; it stayed playable but got no new maps ([PC Gamer](https://pcgamer.com/battlefield-2042s-take-on-hunt-showdown-is-winding-down); GameSpot; Push Square). Coverage cites weak retention and a mode that "felt dead." Much of that was the base game's troubled launch, not the drop mechanic itself.

**Lesson.** Falling loot mid-match does create the convergence we want. Hazard Zone lacked anything persistent to *spend* drops on within the match (rewards were between-match currency), so the drops created fights but not decisions. City Salvage spends Salvage in-match on the Truck, which is the missing half.

### Battle-royale supply drops

Care packages in PUBG, Apex Legends and others land at announced spots with top-tier loot and reliably pull nearby squads into a fight (*unverified (memory)*). The known weakness: they are bait for third-partying, and a well-equipped squad that wins one snowballs. They are a side-show to the shrinking zone, never the economy.

### Dune (Dune II / 2000 / Spice Wars)

Spice fields are fixed but Dune II has hidden blooms that create new fields when triggered ([Wikipedia, Dune II](https://en.wikipedia.org/wiki/Dune_II)); sandworms threaten harvesters. In *Spice Wars*, ornithopters watch for worms and harvesters can auto-retreat at a production cost ([Windows Central review](https://www.windowscentral.com/gaming/xbox/dune-spice-wars-review-a-fun-way-to-build-desert-power); search snippet). PC Gamer (64) called the economy "eminently exploitable" ([PC Gamer review](https://pcgamer.com/dune-spice-wars-review); snippet). Lesson: a third-party hazard at the resource (the worm) adds risk without needing an enemy player there; our Enemies can play that role.

### Battlezone (1998) and Battlezone II

Bio-metal scrap is the only resource; players get it from deposits and by "salvaging destroyed enemy units" ([Wikipedia](https://en.wikipedia.org/wiki/Battlezone_(1998_video_game))). The Recycler is the starting construction unit; in BZ2 scrap only flows while the Recycler is deployed and an extractor is active ([fan BZ2 scrap guide](https://matesfamily.org/bz2/scrapmgmt.html)). Scavengers pick up loose scrap and wreckage, slowly and with small capacity (fan wiki; *unverified*). So battles literally leave Wreckage to fight over, which is the closest older precedent to our Falling Wreckage loop.

## Economic classes

### Deep Rock Galactic (Ghost Ship Games, 2020)

Four classes defined by what they do to the cave: Driller digs, Engineer builds platforms and turrets, Scout lights and reaches ore, Gunner fights (Giant Bomb, guides). All four mine; each is better at a different part of getting the minerals out. Co-op PvE with no commander. It is the strongest evidence that **job-defined classes make a co-op economy loop fun**: players praise how the classes need each other (*unverified (memory)*).

### Foxhole (Siege Camp, 2017–)

No formal classes, but a large share of players self-select into **logistics**: gathering at resource fields, refining, crating and driving supply trucks to the front ([Wikipedia](https://en.wikipedia.org/wiki/Foxhole_(video_game))). Partisans raid enemy logistics behind the lines and haulers travel with escorts (community guides; *unverified*). In Dec 2021 about 1,800 logistics players formed the L.O.G.I. group and went **on strike** over tedious logistics; front-line demand for equipment spiked, and the strike ended 1 Mar 2022 after Update 48 addressed their complaints (Wikipedia; [NME](https://www.nme.com/features/how-a-logistics-strike-in-foxhole-created-a-war-like-no-other-3163884)).

**Lesson.** Players will happily take an economic job if it is a real game, but if mining and hauling are chores, the people doing them burn out. A Miner Suit has to be as fun as a Soldier Suit, not a sacrifice.

## Commander role and raiding haulers

### Allegiance (Microsoft Research, 2000)

Each team has one Commander who controls cash, buys technology and bases. Income comes from AI miner drones harvesting Helium-3 from special asteroids; "gameplay frequently revolves around defending friendly miners and destroying enemy ones." The Tactical tech path's stealth fighters specialise in killing miners and constructors; constructors travel to an asteroid and build a new base there, vulnerable until finished ([Wikipedia](https://en.wikipedia.org/wiki/Allegiance_(video_game))). Losing a constructor or miner early "can change the outcome of the whole game" (same). Reviews favourable (Metacritic 86), but steep learning curve; fewer than 29,000 sales in year one; GameSpot's "Best Game No One Played" (same). Whether He-3 asteroids deplete and respawn elsewhere: *unverified*.

**Lesson.** A commander whose job is the economy, plus a stealth class whose job is raiding haulers, is a proven, deep loop. It was also a punishing one: early economic losses snowballed.

### Silica (1.0 Nov 2026)

Covered in the [earlier research](https://github.com/jnissenbaum18/city-salvage/blob/research/rts-fps-hybrids/docs/research/rts-fps-hybrids.md). Commander gathers resources and builds; Prospector mode has infantry searching for mining spots ([Wikipedia](https://en.wikipedia.org/wiki/Silica_(video_game))). Critics praised the division of labour but complained infantry "wandered aimlessly" and the map made travel tedious. No mobile base, no drops.

## How others handled snowballing

- **Expire the land** (Last Oasis): nothing can be held forever, so leads decay. Persistence let big clans snowball anyway.
- **Extraction rather than accumulation** (SAND, Hazard Zone): wealth leaves the match, so there's no compounding lead inside it, but also no in-match economy to make decisions about.
- **Third-party hazard at the resource** (Dune worms, Hazard Zone AI, PvE in SAND): taxes whoever holds the site, leader included.
- **Unchecked** (Allegiance, classic RTS harvesting): early economic losses decide games. That's the failure mode City Salvage is trying to avoid with plentiful early Wreckage.

## Takeaways for City Salvage

1. **The combination looks new.** Mobile bases (SAND, Last Oasis, Empires) and mid-match falling loot (Hazard Zone) both exist, but no one has tied a commander's mobile base to *mid-match drop sites* in a team-vs-team RTS/FPS hybrid. Empires is the nearest design ancestor; SAND is the nearest commercial one and worth watching.
2. **Spend drops in-match.** Hazard Zone's falling satellites made fights but the loot only mattered after the match. Salvage feeding the Truck's Fabrication and Research during the match is what turns a fight over Falling Wreckage into a decision.
3. **Plentiful early, contested later, multiple sites** is the right answer to snowballing that others found by accident. Allegiance shows what happens without it; Last Oasis shows forced movement kills turtling. Keep at least two live drop sites from mid-game so the losing team always has a target that isn't the leader's.
4. **Make hauling raidable but survivable.** Allegiance and Foxhole show hunting haulers is one of the best loops in these games. Give the Stealth Suit a clear anti-hauler job (as Allegiance's stealth fighters had), and give haulers counters (escorts, the Truck coming to meet them) so raids are a tax, not a death sentence.
5. **Economic Suits must be fun on their own.** Deep Rock Galactic proves job-classes can be the fun; Foxhole's logistics strike proves that chores dressed as roles get abandoned. Mining and building outposts need their own skill expression and danger.
6. **Let Ground Players build near themselves, not only near the Truck.** Empires gates building on proximity to infantry *or* the CV. That supports the "Engineer fortifies a site, Miner starts mining, the Truck arrives later" plan directly.

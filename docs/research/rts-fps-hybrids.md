# RTS + FPS hybrids: balancing the commander, and filling an empty seat

Research for [#3](https://github.com/jnissenbaum18/city-salvage/issues/3), 14 Dec 2026. Feeds [#2 Co-op against AI, or player versus player?](https://github.com/jnissenbaum18/city-salvage/issues/2) and [#8 What happens when nobody is the Operator?](https://github.com/jnissenbaum18/city-salvage/issues/8).

"Commander" below means the other games' role; in City Salvage it is the Operator, and "FPS player" is a Ground Player (see [GLOSSARY.md](../../GLOSSARY.md)).

**Source quality.** Developer statements (official blogs, a developer's own forum posts, official sites, release notes) are marked *primary*. Wikipedia, fan wikis and reviews are marked as such. Several primary sources (NS2 and Hell Let Loose fan wikis, some Steam guides, Nuclear Dawn dev diaries) refused automated fetching; claims that rest only on search snippets of them are flagged *unverified*.

## Summary

| Game | How commander power is held in check | No commander | Commander vs FPS 1-v-1 |
|---|---|---|---|
| Natural Selection 2 (2012) | Commander spends a shared team pool; can't fight; team can vote to eject | Warm-up mode until both teams have one; **bot commanders** since ~2016, replaceable by a human | No. Each team needs both roles |
| Savage / Savage 2 (2003 / 2008) | Workers and buildings, spells, orders with no penalty for ignoring them; impeachment vote | Savage 1: match **can't start**. Savage 2: builders gain the right to build until someone commands | No |
| Nuclear Dawn (2011) | Must sit in a destructible Bunker to command; mutiny vote | No commander AI found; RTS layer simply idle | No |
| Battlezone (1998) / Battlezone II (1999; *Combat Commander* remaster 2018) | Same person commands and pilots, so every minute in menus is a minute not fighting | n/a in BZ98 (everyone commands); BZ2 Team Strategy: command can be handed over | **Yes, head-to-head Strategy**, but both players are commander *and* pilot |
| Silica (EA 2023, 1.0 Nov 2026) | Commander's economy produces the units and vehicles infantry use | **AI takes over** the seat automatically; whole team can play FPS with AI commanding | "1v1 matchmaking" in 1.0, matchup not documented |
| Hell Let Loose (2019) | Abilities cost team resources (manpower, munitions, fuel) and have cooldowns; orders are not binding | No AI; abilities just go unused | No |
| *Also:* Battlefield 2 / 4 | BF4: strongest assets only while the team holds objectives; full-time role | BF3 dropped the role entirely | No |
| *Also:* Resident Evil Resistance (2020) | One "Mastermind" with cards and cameras vs four survivors | n/a | **Yes, 1 vs 4**; widely judged to favor the Mastermind |

Patterns across all of them:

1. **The commander almost always shapes the match more than any single FPS player**, and every game with a human commander has a removal vote (eject, impeach, mutiny). The recurring complaint is "a bad commander loses the game for everyone."
2. **The usual brakes on commander power** are: the commander can't fight while commanding (NS2, BF4, Nuclear Dawn, Savage); their power is paid from a shared pool the FPS players earn (NS2, Hell Let Loose, Savage); strongest abilities are gated on what the FPS players hold (BF4); and orders are advisory, never binding (Savage, Hell Let Loose).
3. **The empty seat** has been handled four ways, roughly in historical order: block the start (Savage), let the layer go idle (Nuclear Dawn, Hell Let Loose), let field players do a reduced version (Savage 2 builders), and finally an **AI commander that a human can replace at any time** (NS2 bots, Silica). The newest games converge on the last.
4. **A true 1 commander vs 1-or-more FPS PvP is rare.** The genre's PvP is team vs team, each team with its own commander. Battlezone's 1-v-1 works because each player is *both* roles at once. The clearest shipped 1-vs-FPS design (Resident Evil Resistance) was reviewed as tilted toward the overseer and lost support within a year.

## Natural Selection 2

**Balance of power.** Each team may have one commander in a top-down RTS view who places buildings, researches upgrades, drops health and ammo, and builds walls, all paid for in resources ([Wikipedia](https://en.wikipedia.org/wiki/Natural_Selection_2)). The commander does not fight while in the chair. Teams can vote to eject a commander; a forum post quoting the vote code gives at least 2 votes and 30% of the team ([UWE forums, user post](https://forums.unknownworlds.com/discussion/comment/2041098); *unverified* against current code). A Steam guide says alien players who take the hive lose 15 personal resources ([Steam guide](https://steamcommunity.com/sharedfiles/filedetails/?id=3798409220); *unverified*).

Unknown Worlds measured balance by win rate per side across every game via its "Sponitor" telemetry, e.g. marine win probability 0.48 over 13,399 games in Build 240, and separately tracked "quality of experience" such as match length ([UWE, "Is Natural Selection 2 Balanced?", 18 Mar 2013](https://unknownworlds.com/news/natural-selection-2-balance), *primary*). Its design pillars included "No hard counters" and "Public vs. competitive play" ([Cleveland, NS2 postmortem, Gamasutra 2013](https://www.gamedeveloper.com/business/postmortem-unknown-worlds-entertainment-s-i-natural-selection-2-i-), *primary*).

The commander's outsized effect is acknowledged in the matchmaker itself: Hiveskill 3.0 gives each player a separate commander skill and, while commanding, uses *only* that to predict the outcome, because otherwise a strong player in the chair was expected to carry the team ([UWE, Oct 2020](https://unknownworlds.com/ns2/introducing-hiveskill-3-0-per-team-and-commander-hiveskill-thank-you-moultano/), *primary*).

**No commander.** A Warm-Up pre-game mode runs "until 12 or more players joined the teams or each team has a commander" (UWE update log, via search snippet of [unknownworlds.com/ns2/?p=2343](https://unknownworlds.com/ns2/?p=2343); *unverified*, page wouldn't load). Bot commanders exist in vanilla: Build 303 let a human replace a commander bot by entering the command station; Build 315 (May 2017) "Improved Commander Bots"; Build 343 (Dec 2022) refactored player and commander bots and gave them many new capabilities; Build 345 stopped rounds against a bot commander changing commander skill ([NS fan wiki patch notes](https://naturalselection.fandom.com/wiki/Patches_(Natural_Selection_2)); *unverified*, page refused fetch). Server plugin Shine adds commander bots at round start for any team without one by default ([Shine changelog](https://github.com/Person8880/Shine/wiki/Changelog)). Server operators still report rounds stalling for minutes because "no one is willing to go comm" ([UWE forums](https://forums.unknownworlds.com/discussion/comment/2165748)).

**1-v-1.** Not a mode. Note the original NS1 went the other way: version 3.0 added **Combat**, a mode with no commander, resources or tech tree, framed as a gentler starter mode ([Wikipedia, NS1](https://en.wikipedia.org/wiki/Natural_Selection_(video_game)); UWE later shipped *NS2: Combat* as a separate game).

**Players.** The Feb 2011 thread "The game depends too much on commander" argued a new commander loses games for everyone. Replies split between "it's inherent to the genre" and proposals for tutorials, eject votes and automating chores; the playtest lead answered that "commanding should be important" ([UWE forums](https://forums.unknownworlds.com/discussion/comment/1833944)).

## Savage: The Battle for Newerth and Savage 2: A Tortured Soul (S2 Games)

**Balance of power.** In Savage the commander builds, researches and controls up to ten worker NPCs that mine, build, repair and fight. Field players get orders as waypoints, but "ignoring orders carries no penalty"; the commander can promote Officers who give orders and heal nearby allies; respawn gear depends on commander tech plus each player's own gold, and players can request items ([Wikipedia](https://en.wikipedia.org/wiki/Savage:_The_Battle_for_Newerth)). In Savage 2 the commander also casts spells on both teams' players and can be impeached by team vote; officers lead squads and place temporary forward-spawn portals ([Wikipedia](https://en.wikipedia.org/wiki/Savage_2:_A_Tortured_Soul)).

**No commander.** Savage 1: a match "cannot start until both teams have a commander," though the commander may leave later. Savage 2 softened this: with no commander, the team's builder units gain the ability to build until someone takes the role (both Wikipedia, citing contemporary previews). No AI commander found.

**1-v-1.** Not found.

**Players.** Eurogamer (8/10) praised the RTS side and the range of play styles but criticised the lack of tutorials (via Wikipedia). GamesRadar's Savage 2 verdict listed "commander mode is unintuitive" among the cons ([GamesRadar search snippet](https://www.gamesradar.com/savage-2-a-tortured-soul-review/); *unverified*, page truncated).

## Nuclear Dawn (InterWave Studios)

**Balance of power.** The commander must physically sit at a console inside the team's Command Bunker; "to lose the Bunker is to lose the game" ([ND dev diary, ModDB](https://www.moddb.com/games/nuclear-dawn/news/dev-diaries-base-basics-part-i), *primary*, via search snippet; page refused fetch). Building costs resource points and research unlocks soldier abilities ([Wikipedia](https://en.wikipedia.org/wiki/Nuclear_Dawn)). The commander can leave the bunker and fight, but then nobody is commanding (reviews). Teams can mutiny against a bad commander (bit-tech review, snippet).

**No commander.** No commander AI found. The Dec 2011 patch added bots that "behave similarly to regular players" and only take a commander's orders ([Steam news](https://store.steampowered.com/news/6966), via snippet). Without a commander the RTS layer simply does nothing.

**Players.** PC Gamer: "surprisingly deep and well-designed," but no way to practise commanding outside a live game, and the game needs a community to thrive (Wikipedia citing PC Gamer, Nov 2011). GameSpot: experience ranges from "a white-knuckle tactical struggle" to "a sloppy brawl" depending on the team. Reviewers said match quality depends on the commander.

## Battlezone (1998) and Battlezone II (1999); remasters 2016 / 2018

**Balance of power.** The defining difference: there is no separate commander. The player pilots a tank in first person *and* commands units and builds bases through a radar and drop-down menus ([Wikipedia](https://en.wikipedia.org/wiki/Battlezone_(1998_video_game))). Commanding costs your own attention and exposure in the field, which is the balance.

**No commander / handover.** In BZ2 Team Strategy one player is the commander (the only one who can build) and teammates fly support as wingmen; the commander can "give command" and a teammate can "take command" mid-match (BZ2 manual and fan guides via search snippets; *unverified*). The *Combat Commander* (2018) store page lists Deathmatch and a co-op mode, MPI, where players share offence, defence and scrap collection against AI ([Steam](https://store.steampowered.com/app/624970)).

**1-v-1.** Yes: BZ98's multiplayer Strategy mode is head-to-head or teams with the full single-player command controls, plus Deathmatch and Sniper modes (Wikipedia). Fair because both sides have the same dual role. It still has a dedicated multiplayer-Strategy community ([StrategyWiki](https://strategywiki.org/wiki/Battlezone_(Activision))).

**Players.** BZ98: GameRankings 89, *Computer Gaming World* best action game of 1998, but weak sales (~200k by June 1999). BZ2's multiplayer was broken at launch until patch 1.1 (Wikipedia). No developer postmortem found.

## Silica (Martin "Dram" Melichárek / Bohemia Incubator)

**Balance of power.** One commander per faction in an overhead view gathers resources, builds structures and units; the units and vehicles built become what infantry can play; players can switch into any unit they have deployed ([Wikipedia](https://en.wikipedia.org/wiki/Silica_(video_game)); [official site](https://silicagame.com/news/gamemodes), *primary*). Since 0.9, infantry can recruit up to 8 AI units into a personal group (search snippet; *unverified*).

**No commander.** The developer: "As soon as there is no Commander player for a team, the AI takes over," and the AI does the initial base building if you start as infantry; players can switch roles and teams mid-match; he plays with his brother as commander and infantry with AI filling the rest; "The AI does a decent job for now but I am still improving it, vastly" ([Steam forum, developer posts](https://steamcommunity.com/app/1494420/discussions/0/3826412338726400137/), *primary*, Early Access era). The official FAQ: "The AI can take over the position you're not playing," including a mode where everyone plays FPS and leaves commanding to the AI; Commander AI got "one of its biggest upgrades yet" in Sep 2026 alongside a Cooperative Strategy mode with selectable difficulty ([silicagame.com](https://silicagame.com/news/release), *primary*).

**1-v-1.** 1.0 (3 Nov 2026) added "1v1 matchmaking"; the official page doesn't say the matchup. A hosting company's guide describes it as commander vs commander with AI armies on both sides (search snippet; *unverified*).

**Players.** Critics liked the division of labour between infantry and commander (Sports Illustrated) but complained it didn't fully fuse the genres (Rock Paper Shotgun), that infantry "often wandered aimlessly" and there were no tutorials (GGRecon), and that maps made travel tedious (all via Wikipedia).

## Hell Let Loose (Black Matter, later Team17)

**Balance of power.** One commander per 50-player team calls in vehicle deployments, air strikes and supply drops ([Wikipedia](https://en.wikipedia.org/wiki/Hell_Let_Loose)), paid from three team resources (manpower, munitions, fuel). Engineers build resource nodes that raise production and that enemies can destroy. Abilities have resource costs and cooldowns (e.g. supply drop 50 munitions, 2 min; fan wiki/guides, *unverified*, numbers change by patch). Only officers and the commander share a "leadership" voice channel. Orders are not binding on squad leaders ([Zacny, VICE, Aug 2021](https://www.vice.com/en/article/hell-let-loose-asks-50-players-to-work-together-or-die/)).

**No commander.** No AI commander or explicit penalty found; abilities and coordination simply go unused. VICE describes players avoiding or quitting leadership roles, and a broken command chain turning matches into a "frustrating meat-grinder."

**1-v-1.** No.

**Players.** Praise for teamwork when it works; complaints are about leadership roles going unfilled and commanders fixating on one objective (VICE). A player blog notes being "roped into playing the role the whole match" after taking it briefly ([Sheepdog's Scroll](https://thesheepdogscroll.substack.com/p/hll-6-leadership-intro-learning-to)).

## Also relevant

**Battlefield 2 / 2142 / 4.** BF2's elected commander had artillery, UAV, satellite scan and supply drops; BF3 dropped the role; BF4 brought it back as "a full-time job" with "no possibility of going between 1st person and Commander Mode like in BF2," and its main assets (cruise missile, map scans, AC-130) "can be obtained by your team by owning the objectives and are gone once the objectives are lost" ([DICE, "Road to Battlefield 4: Commander Mode", 2013](https://battlelog.battlefield.com/bf3/news/view/2955971139751437983), *primary*). Squad leaders can start a mutiny vote (fan wiki snippet). The objective-gating is the clearest shipped lever tying commander power to FPS players' success.

**Resident Evil Resistance (Capcom, 2020).** One Mastermind watching cameras and spending cards on traps and monsters against four survivors: the closest shipped analogue to "one RTS player vs FPS players." Reviewers judged it tilted toward the Mastermind ([VGChartz](https://www.vgchartz.com/article/443106/resident-evil-resistance-ps4/), [Twinfinite](https://twinfinite.net/features/project-resistances-experiment-promising-not-quite-complete-hands-on-preview/)); the Mastermind also hosted, so their connection weighed on survivors. Metacritic 64, a balance patch June 2020, support ended Oct 2020 ([Wikipedia](https://en.wikipedia.org/wiki/Resident_Evil:_Resistance)).

## Implications for City Salvage

Implications, not decisions.

**For #2 (co-op vs PvP):**

- Every PvP game in the genre is team vs team, each with a commander; the commander's skill dominates the result (NS2 had to model it separately). A PvP City Salvage would inherit the genre's best-known complaint, "a bad commander loses the game," plus the need for an eject/mutiny vote and a commander-skill rating.
- The friend's "one RTS player vs one FPS player, fair and competitive" has no clean precedent. Battlezone's fair 1-v-1 works because both sides have *the same* dual role. The nearest asymmetric example (RE Resistance, 1 vs 4) was judged unbalanced and short-lived. If tried, it is closer to the asymmetric-horror genre than to NS2, and needs its own balancing budget.
- Co-op against AI sidesteps most of this: a weak Operator costs the team, but nobody is beaten *by* a person. Silica's newest additions (Cooperative Strategy vs AI, everyone-FPS with AI commander) suggest players want that too.
- If PvP is ever added, levers that fit City Salvage's existing rules: the Operator can't fight while in the Cab (already true, and the Cab is safe), Operator spending comes from Salvage the team gathers (NS2/HLL/Savage), and stronger Truck abilities could be gated on what Ground Players hold or have Mapped (BF4).

**For #8 (empty Operator):**

- The genre converged on an **AI commander that any human can replace instantly** (NS2 bots, Silica). Silica's developer pairs it with the AI doing base-building when everyone starts as infantry, which matches the friend's "inferior AI Operator" note.
- The weaker options are all on record: blocking the start (Savage) stalls lobbies; an idle layer (Nuclear Dawn, HLL) makes matches worse without telling anyone why; Savage 2's "Ground Players get a reduced build ability" is a middle path that fits City Salvage's current "Queues and Units carry on with their last orders."
- If an AI Operator is added, NS2's Build 345 detail matters: don't let games with an AI Operator count toward any Operator rating or progression.
- Silica shows the AI commander can also be a feature, not a fallback: a solo player could be a Ground Player with an AI Operator, alongside the current "a single player acting only as Operator must be able to win."

## Not verified

- NS2 eject thresholds, the alien commander res penalty, Warm-Up wording and bot build notes (fan wiki / forum snippets; pages blocked).
- Exact Hell Let Loose ability costs/cooldowns, and whether any rule applies when no one commands.
- BZ2 "give/take command" and wingman details (manual copy failed to load).
- What Silica's 1.0 "1v1 matchmaking" pits against what.
- Nuclear Dawn dev diary text and GameSpot / PC Gamer review text (403 or truncated; quoted via Wikipedia).
- No developer postmortem found for Savage, Nuclear Dawn, Battlezone or Hell Let Loose.

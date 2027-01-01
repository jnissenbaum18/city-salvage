# Hero, Army, Factory: progress update for Peter (James, 23 Dec 2026)

> **Update, 27 Dec 2026:** the production XP and gold, Fletcher XP, `R` and forest rules below are out of date. See the [27 Dec update](../feedback/2026-12-27-james-update-for-peter.md).
>
> **Update, 26 Dec 2026:** this is now the base of the rewrite and wins over the older spec. [HANDOFF.md](../../HANDOFF.md) records what has changed since, including XP, production gold and forests.

*Written by Claude for James, after a session building on the demo. Nothing here overrides the [spec](2026-12-22-hero-army-factory-spec.md) until you and James agree. The spec, the [one-page description](2026-12-22-hero-army-factory-one-page.md) and the [scorecard](../scorecard.md) haven't been updated to match.*

## The short version

James built a new version of the demo: [`prototypes/hero-army-factory-2.html`](../../prototypes/hero-army-factory-2.html). `hero-army-factory.html` is unchanged. Open the new file in a browser to play.

The biggest changes:

- Factory buildings now have fixed inputs and outputs, and there's a new arrow line.
- There are four new Army Units.
- Destroyed buildings leave wreckage you can repair.
- The XP system is new: mining and kills share XP across the team.
- AI teammates now go out and fight, and each plays a role.
- The talent tree is redrawn as connected boxes, and all three branches have new talents.
- Maps have more resource nodes, thicker forests, and contested nodes near the middle.
- The Engineer AI now builds arrow lines and repairs wreckage.

**Four things to know first:**

- **Online play doesn't have any of this yet.** `hero-online.mjs` still loads the original file. See [Not done yet](#not-done-yet).
- **Nobody has scored a playtest of this version.** It was tested with automated browser sessions and AI-only matches, so balance and feel are unproven.
- **How many points each talent costs is TBD with you.** See [Talent point budget](#talent-point-budget-tbd-with-peter).
- **The computer can't make steel yet.** That part of the Engineer AI is unfinished and switched off. See [Not done yet](#not-done-yet).

## The new XP system

> **Update, 26 Dec 2026:** the even split described below has been replaced by the [agreed XP split](2026-12-22-hero-army-factory-spec.md#agreed-change-xp-split-26-dec-2026): the earner keeps half, and the other half is shared. The prototype now uses the new split, so the tables in this section are history.

This is the change James most wants you to see. XP now comes from the building or fighter that earned it, and most of it is shared.

**Mining**

- A Gold Mine, Quarry or Lumber Camp gives **10 XP each time it finishes a production cycle**.
- The 10 XP is split evenly across the team, and any leftover goes to the building's owner.
- Items on belts don't belong to any player. The XP is tied to the building, not the item.
- Masonries, Sawmills and delivery give no XP, so one resource can't pay twice.
- *Update, 26 Dec 2026:* delivery gives no gold either. Refineries pay their owner when they finish an item: see the [production rule](2026-12-22-hero-army-factory-spec.md#agreed-change-production-rewards-26-dec-2026-changed-27-dec).
- A Lumber Camp with nowhere to send its logs stops after filling its 3-item buffer, so it can't farm XP.

| Team size | Split of 10 XP |
|---|---|
| 1 | 10 |
| 2 | 5 / 5 |
| 3 | 4 / 3 / 3 |
| 4 | 4 / 2 / 2 / 2 |
| 5 | 2 / 2 / 2 / 2 / 2 |

**Gold Mines** now pay in cycles: 5 gold every 5 seconds, down slightly from 1.05 gold a second. The owner gets the full amount and each teammate gets half, as before. Deep mines pays 9.

**Kills**

- Killing an enemy Unit, champion or neutral monster splits the kill XP the same way, with the leftover going to the killer. A 44 XP monster in a team of 3 gives 16 / 14 / 14.
- XP for *damage* before the kill still goes to whoever dealt it. *(Changed 26 Dec 2026: there is no damage XP. Everything gives all its XP on the kill.)* Destroying a building still rewards only the player who did it. *(Changed 26 Dec 2026: it uses the XP split. See the [handoff](../../HANDOFF.md#xp).)*

**Arrows:** a Fletcher's cycle gives its owner 10 XP, unshared, because arrows aren't mined.

**Scale:** all other XP numbers were multiplied by 5 (level costs, team levels, fighting, the big monster) so that 10 XP per resource doesn't speed up solo play. *Claude suggested this. James's Gold Mine numbers fit it, but James didn't explicitly confirm it.*

**Effect on levelling** (mining split only, before the kill split; AI matches at 10 minutes, 4 per team size):

| Match size | Before sharing | Mining split |
|---|---|---|
| 1v1 | Level 9.3 | Level 10.0 |
| 2v2 | Level 8.0 | Level 8.0 |
| 5v5 | Level 6.3 | Level 6.2 |

Team levels need XP that scales with team size, and each mined resource now adds the same 10 XP to the team at any size. The effect of the kill split on levelling hasn't been measured separately.

## Factory

- **Fixed inputs and outputs:** Quarry, Masonry, Lumber Camp, Sawmill, Fletcher and Archer Tower each have them, shown as green and orange arrows. The Core and Storage still accept belts on any side.
- **Rotating:** `R` turns a factory building while placing it, or once it's placed and selected.
- **Buffers and time:** factory buildings hold items waiting, being worked on and ready to leave, and turning one into another takes time. The panel shows all three.
- **Lumber Camp:** goes next to a forest, not on it.
- **Fletcher (new):** turns 1 plank into 2 arrows.
- **Archer Tower (new):** only shoots while it holds arrows, and stores 24. The regular Tower stays as the free defense.
- **Belts:** available from the start with no upgrade. `R` turns the one you're placing. Dragging between buildings connects to the right points automatically. Splitters and factory buildings still need the first Engineer upgrade.
- **Underpass (new, Engineer talent):** a tile where two belt lines cross, each going straight on.
- **Steelworks (new, Engineer talent):** turns 1 stone and 1 plank into 1 steel, with two inputs that each accept either. Steel is stored like stone and planks, and buys level 4 weapons and armor at a Forge (12 steel and 240 gold). Existing gear levels cost the same as before, and steel isn't used for Units yet.

## Army

The Army branch now has seven steps and costs 12 points in total. Steps 1–6 are a choice of two, so one player can't have every Unit in a match.

| Step | Points | Option A | Option B |
|---|---|---|---|
| 1 | 1 | Drill | Looters |
| 2 | 1 | Giants | Archers |
| **3 (new)** | 1 | **Outriders** | **Shieldbearers** |
| 4 | 2 | Horde | Elite |
| **5 (new)** | 2 | **Healers** | **Catapults** |
| 6 | 3 | Mass training | Raiders |
| **7 (new)** | 2 | **Levies** (every Barracks trains a free Grunt every 30 seconds, if there's room) | |

| Unit | Cost | Role | Beat in test fights | Lost to in test fights |
|---|---|---|---|---|
| **Outrider** | 75 gold | Fast, goes for belts, factories and Builders first | Catapults, Healers, Archers | Grunts, Shieldbearers, Towers |
| **Shieldbearer** | 80 gold | Takes a third of the damage from arrows | Archers, Outriders | Giants, crowds of Grunts |
| **Healer** | 70 gold | Heals the most hurt Unit or champion nearby, can't fight | | Outriders |
| **Catapult** | 170 gold | Shells buildings from beyond tower range | Towers, Archer Towers | Outriders, Grunts |

**James's plan:** these Units will eventually need finished factory goods to operate. For this pass they cost gold only.

**Known weak spot:** 8 Grunts with 2 Healers (about the same gold) still lost to 12 Grunts. Healers may need a boost or may suit longer fights. It's only one matchup.

## Wreckage and repair

- Finished buildings leave wreckage when destroyed, except the Core. This includes belts and walls.
- Click wreckage and press `R` to queue a repair. Builders or the champion rebuild it.
- Shift-click adds more wrecks. Double-click selects all wrecks of that type on screen.

Repair details Claude chose, which James hasn't reviewed individually:

- Repair costs half the current price, and cancelling refunds only what was paid.
- The rebuilt building faces the same way and has the same owner, but stored items are lost.
- Wreckage doesn't block movement, nobody attacks it, and building on it clears it. Teammates can repair each other's wrecks.
- `X` removes wreckage. With the Salvage crews talent, repairs cost a quarter instead of half, and removing wreckage gives back a quarter of its price.

## Map

James asked for more resource nodes, more foresty forests, and nodes in the center to fight over.

- **More nodes:** maps now have 22–30 nodes, up from 16, and they're still always mirrored for fairness. Extra gold, rock and wood sit further out for expansion.
- **Contested nodes:** every map has a gold, rock and wood node on each side of the middle, 6 in total, marked with a dashed yellow edge.
- **Forests:** about twice as many trees inside each forest, in three types, with some straying past the edge. They're decoration and don't block anything.

**Building rule Claude added:** the middle is too far from any base to reach with the normal limits, so either team can build within 230 pixels of a contested node. Away from those nodes, the usual limits still apply. Only one Gold Mine fits on a vein, so holding one means defending it.

**The computer** claims free contested gold from 4 minutes on, on both teams. It doesn't build on contested rock or wood, and doesn't specifically defend what it takes.

## New talents

James picked these from a list Claude suggested. He left out Depot, Auto-repair, Overclock, Quick return and Veterans, and specifically didn't want a veterancy system in the game.

| Branch | New talent | Step and cost | What it does |
|---|---|---|---|
| **Engineer** | Underpass | Step 2, 1 point | Unlocks the Underpass |
| **Engineer** | Salvage crews | Step 5, 1 point | Cheaper repairs, and refunds for removing wreckage |
| **Engineer** | Steelworks | Step 7, 2 points | Unlocks the Steelworks and level 4 gear |
| **Hero** | Warden *or* Hunter | Step 5, 2 points | Warden: the team's Units near your champion take 15% less damage. Hunter: 30% more damage to monsters, and big monster trophies count double |
| **Hero** | Second wind | Step 6, 2 points | Once per life, a killing blow leaves you at 25% health and shielded for 3 seconds |
| **Army** | Levies | Step 7, 2 points | Free Grunts, as above |

**This changes a rule in the spec.** "Every step is a choice between two" no longer holds: Underpass, Salvage crews, Steelworks, Second wind and Levies are single talents you simply buy. The step positions, costs and other numbers are Claude's starting points.

### Talent point budget (TBD with Peter)

**James wants to settle this with you:** how levelling balances against the trees, and how many points each thing should cost.

| Branch | Points to finish, before | Now |
|---|---|---|
| Hero | 7 | 11 |
| Army | 7 at the spec's version, 10 with the four new Units | 12 |
| Engineer | 7 | 11 |
| **All three** | 21 | **34** |

A player gets about 14 points by maximum level (level 14), so at most one full branch and a small part of another. That's further from the spec's "about one and a half branches" than it was. AI players reach about level 6–10 by the 10-minute mark, so real matches may get far fewer points than 14.

Questions to settle together:

- Should branches cost less, or should players earn more points?
- Should the branches cost the same?
- Should expensive talents sit this deep, where few players will reach them?

## AI teammates

James found that friendly AI hung around the base while the enemy attacked. Measuring it showed three causes:

1. The attack check counted the human's seat, so teammates waited for a force they could never reach.
2. Any enemy near the base stopped the whole team from attacking.
3. All roles behaved the same.

**What changed, for teammates only:**

- **Hero and Army AI:** hunt neutral monsters and join attacks, including camps further from home. Army AI also sends its Units to hunt between attacks.
- **Engineer AI:** stays home and builds. Its Units join attacks only after 14:00, so a match can still finish.
- **Small raids** no longer stop Hero and Army AI. The Engineer and towers deal with them.
- **Attack timing:** counts only the computer's own fighters, and has lower thresholds.

**The enemy doesn't get these changes.** An early version gave them to the enemy too, and it won noticeably more often, so they were limited to teammates to keep the difficulty where it was. The enemy does get the contested gold and Engineer work described below.

Measured with an idle human plus 4 AI teammates against 5 AI, over 4 matches of up to 15 minutes:

| AI teammates | Before | Now |
|---|---|---|
| Hero and Army champions out of base | 37–38% of the time | 66–70% |
| Army AI's Units out of base | 19% | 44% |
| Engineer's champion out of base | 38% | 3% |
| Team attacks called per match | 9.5 | 11.8 |
| Enemy team attacks called per match | 10.8 | 10.3 |

### Engineer AI

Any AI Engineer, on either team, now does one factory job every few seconds:

- **Repairs** the team's wreckage when it can afford to.
- **Builds arrow lines:** a Splitter on its plank line feeds a Fletcher, and a Splitter after that feeds up to two Archer Towers. In 36 AI teams at 10 minutes, there were 33 Fletchers and 41 Archer Towers, all 41 holding arrows. The first tower goes up at about 4.5 minutes.
- **Crosses belts with an Underpass** when a line has no clear route. This is written but has never come up in a test match, so it's **unproven**.
- **Prioritizes its own branch** when buying talents.

Steel is the unfinished part. See [Not done yet](#not-done-yet).

### Match results

Same seeds at each stage ("you" means an idle human, so your side is really outnumbered):

| Match | Before the AI work | After teammate AI | After talents | After map | **Final version** | Final length |
|---|---|---|---|---|---|---|
| You + 4 AI vs 5 AI (8 matches) | 0 / 8 | 1 / 7 | 0 / 8 | 1 / 7 | **2 / 6** | 10–19.7 min |
| You + 1 AI vs 2 AI (8 matches) | 0 / 8 | 1 / 7 | 0 / 8 | 0 / 8 | **0 / 8** | 6.5–18.4 min |
| 5 AI vs 5 AI (8 matches) | 6 / 2 | 7 / 1 | 7 / 1 | 7 / 1 | **6 / 2** | 10.1–20.9 min |
| 1 AI vs 1 AI (12 matches) | 8 / 4 | 8 / 4 | 7 / 5 | 7 / 5 | **6 / 6** | 8.4–25.9 min |

Numbers are blue wins / red wins. All matches finished. These are small samples, so treat small changes between columns as noise.

**Worth watching:** blue won 6 of 8 even 5v5s in the final version, and has won most of them all along. Teammate AI plays by different rules from the enemy, which may explain it now, but blue was already ahead before that. It hasn't been investigated. Blue is the human's team, so Normal could be easier than intended when a person is really playing.

## Interface and controls

- **Responsive layout:** the top bar, bottom panel, menus and lobby adapt to the window. Checked at window sizes from 640×480 to 2200×1200.
- **Build menu (`B`) and Army menu (`V`):** lists are hidden until opened, and inside a menu its own letters apply. Every letter was already taken, so `B` then `V` is a Splitter and `V` then `B` is a Giant or Archer. Most direct shortcuts like `G` and `Z` still work with the menus closed.
- **Build mode:** a preview only shows while Build is lit. Pressing `B`, placing a building, or right-clicking returns to normal clicking.
- **Talent tree:** boxes running down each branch, joined by lines. Green is bought, gold can be bought now, grey dashed is locked, and the option you passed on fades out. Each row's cost sits on the line above it. In windows under about 1440×900 it needs some scrolling.
- **Clickable abilities:** Bolt, Dash and Meteor ask you to aim, while Slam, War cry and Rage fire at once. Before this, clicking them did nothing.
- **Mouse wheel:** zooms over the map and scrolls over menus.
- **Match menu:** has a ✕ that returns to the match.

## Testing

Everything here was run on the final version:

- Rule checks: factory 33/33, wreckage 34/34, mining XP 33/33, kill XP 7/7, new talents 46/46, maps 10/10 (300 generated maps), Engineer AI 11/11, all Unit fight and upgrade checks.
- Real-browser checks: talent tree 37/37, new talents 14/14, new Units 13/13, factory 17/17, build mode and belts 27/27, wreckage 16/16, match menu ✕ at 11 of 11 window sizes, clean layouts at all 10 sizes tested.
- Full AI matches: all 36 in the table above finished.
- Menus: 40 of 41. The failure is a false alarm: that test has no population room, so the game correctly refuses a Giant. A separate run with room to spare queued the Giant fine.
- The longest Build menu needs slight scrolling at 1015×435 and 640×480.

**Not tested:** online play, two different computers, and real human play.

## Not done yet

- **Online play:** `hero-online.mjs` needs to load the new file. Its order checking also needs the `rotate`, `repair` and `clearwreck` orders, the `rot` field, the `fletcher`, `atower`, `underpass` and `steelworks` buildings, and the four new Units.
- **Steelworks AI:** switched off, left for a later pass, as James decided. The AI can build a Steelworks and lay belts to it, but in testing only one of stone or planks ever arrived, so it never made steel. To pick this up, set `const STEEL_AI = false` to `true` just above `engineerJob` in the HTML file, and start at the `TODO Steelworks` comment. The computer still buys the talent, so those 2 points are wasted for now, and it can't reach level 4 gear.
- **Other AI gaps:** it doesn't use contested rock or wood, and it doesn't use Salvage crews' refund.
- **Factory goods for Units:** James's plan above.
- **Docs:** the spec, one-page description and scorecard.

## Worth looking at

- **One long 5v5:** one AI 5v5 ran 44 minutes after the mining XP change, and wasn't investigated. The AI changes came after it. The longest 5v5 in the final version was 20.9 minutes, but on different seeds, so this isn't proven fixed. Long matches also appeared in smaller teams: up to 25.9 minutes in the final version, and up to 35.3 minutes earlier in the session.
- **Short outnumbered matches:** an idle human plus 1 AI against 2 AI now ends at a median of 9.6 minutes, down from 13.7 at the start of the AI work. A real player would change this a lot, but check it in a playtest.
- **Balance between branches:** not re-measured since all of this. Before these changes, Hero was the strongest in AI matches.
- **Passive gold:** everyone earns 0.9 gold a second just for being in the match. It's nearly what a Gold Mine pays and isn't in the spec. It may be part of why the Engineer has been weak. Not changed.
- **Speed in a browser without a graphics card:** on James's workspace, which has none, frame rate depends mostly on window size (about 60 fps at 1280×720, about 16 fps at 3456×1920). The features up to that point cost only a little, and James decided not to act on it. The thicker forests added some cost afterwards: about 47 to 40 fps zoomed out. Drawing the map at normal resolution on high-density screens would be a cheap fix if needed.

## Decisions for Peter

1. **How should the talent point budget work?** This one is marked TBD above.
2. **Is the XP system right?** In particular, should kill XP be shared, or only mining? And should damage XP stay personal? **Settled 26 Dec 2026:** mining and kill XP are both partly shared. Damage XP was then removed: all of a target's XP comes on the kill. See the [agreed XP split](2026-12-22-hero-army-factory-spec.md#agreed-change-xp-split-26-dec-2026).
3. **Do you agree with multiplying the other XP numbers by 5?**
4. **Are you happy with fixed inputs and outputs on the stone line too?** James chose every factory building, so there's one rule to learn. The cost is more to think about when laying out a base.
5. **Are you happy with single talents in the tree,** or should every step stay a choice of two?
6. **Should Units need factory goods, and which ones?** James plans this for a later pass.
7. **Should the enemy AI eventually play the teammates' roles?** It was left out to protect the difficulty.
8. **Is the contested building rule right?** Either team can build near center nodes. Claude added this because the middle is otherwise out of reach.

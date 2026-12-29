# Peter's first playtest: what to discuss with James (29 Dec 2026)

*Written by Claude from Peter's notes while playing. Peter played alone against AI, on `main` at `ebef9ce`. Nothing here is decided yet. Ideas marked **Claude** are suggestions Peter hasn't agreed to unless it says so.*

## The short version

- **It's starting to be fun, and Peter can see the vision,** at least with one player controlling everything.
- **Best moment:** dashing in with the Captain, then slowing everyone with Slam so the Archers and Grunts catch up. "Very rewarding to 'find' a combo like that."
- **Biggest problem:** "a new player would be totally lost." Most of the confusion below comes from the game not explaining itself.
- **Biggest design question:** what makes the teams fight? The first five minutes or so felt empty, and it wasn't clear that holding back your army costs you anything.

## Decide together

In order of importance. If time runs out, the first three matter most.

### 1. How does a new player learn the game?

Peter got stuck on belts, iron, arrows, Walls and removing buildings, with nothing in the game to help.

- **Peter:** wants tips and explanations in the game. Goal hints belong only in a tutorial.
- **Claude:** a guided first match, plus a short message wherever something is stuck, such as "The Core needs planks, not logs" or "Needs arrows from a Fletcher".
- **Decide:** is this the next thing to build, before any new content?

### 2. What creates conflict early on?

Peter expected a MOBA or an RTS and got both: "a MOBA where you also build the base and deploy the creeps." It was unclear what the Captain should do early. Grunts felt boring, with no reward, upgrades or clear objective.

- **Peter asks:** is it bad for you if you don't send creeps?
- **Claude:** one option is a small free wave from each Core, so there's always a fight to join. Since Siege time was removed, nothing else pushes a match to finish.
- **Decide:** what should happen to a team that only builds?

### 3. What does a team do without an Engineer?

This is James's big question. Peter hasn't picked one of the three choices yet, but **disagrees with giving everyone basic factories.**

- **Related:** buildings that need an Engineer talent are hidden, so Peter couldn't tell they existed. Show them greyed out, or keep hiding them? Peter chose hiding earlier. **Claude's** middle option is one line in the Build menu: "More with Engineer".
- **Decide:** leave it, pay gold for missing goods, or let AI do the basics?

### 4. Can the hero stand alone?

- **Peter:** the hero "is not yet a playable single unit. it needs items and more to do on its own."
- **Claude:** a shop where heroes spend gold on items.
- **Decide:** do heroes get items, and do they come from gold, the Forge or both?

### 5. How do Units get stronger?

- **Peter:** Units feel weak later on, and there should be a way to upgrade them.
- **Today:** Elite (30% more health and damage) is the only upgrade you choose that makes Units stronger. Team level also does it, but nothing explains that.
- **Claude:** upgrades for one Unit type, bought at the Barracks or Forge with iron or weapons. That also gives iron a clear purpose.
- **Decide:** add per-Unit upgrades?

### 6. Should there be a population limit?

- **Today:** there's no maximum. Every House adds more.
- **Peter asks:** what do we want, or do we want none at all?
- **Claude:** a limit shared by the team, starting near 100. That number is a guess. Earlier tests kept up with 200 Units and fell behind at 300.
- **Decide:** limit or no limit, and per player or per team?

### 7. When do we test bigger teams?

- **Peter:** wants to see 3v3 and 5v5 with people specialized in each Branch, and to learn whether each role is fun alone. Thinks the map would have to be bigger.
- **Today:** the map is 80 by 50 tiles for every team size.
- **Decide:** when to try it, and whether map size should follow team size.

### 8. Should you see how the enemy is doing?

- **Peter:** likes the opponent score in Age of Empires 2, because it adds pressure.
- **Trade-off:** it tells you something fog of war would hide. The Teams button already shows enemy levels and talents.
- **Decide:** add a score?

## Confusing in play

Fixes to agree on quickly. "Agreed" means Peter agreed with the fix. James hasn't seen any of them.

| What confused Peter | What's really happening | Possible fix |
|---|---|---|
| Belts to the Core were full and nothing went in | The Core takes finished goods, not logs, rock or ore | Say so on the Core and the belt |
| Didn't know what turns iron ore into iron | A Smelter, with coal or logs as fuel | Point to the next building in the chain |
| Didn't know how to make arrows, or what they're for | A Fletcher makes them from planks, only for Archer Towers. Archers need none | Rename one of them, and explain both |
| Couldn't find how to build Walls | They're made beside a Core or Storage, then carried from the inventory | List Walls in the Build menu, with a pointer |
| Couldn't find how to remove a building | X, then click | Add a Remove button when a building is selected |
| Couldn't remove an Iron Mine or a belt holding iron | The items must fit in the inventory. Ore only goes into a Smelter, so it can get stuck there | A way to get rid of items. This would change the "nothing is dropped" rule |
| The Champion and the Core each have an inventory | One is a backpack, the other pays for things | Call them "Backpack" and "Team storage" |
| Clicking a Barracks showed no queue | The panel is hidden while the Build, Factory or Army menu is open | Always show what's clicked **(agreed)** |
| Units show little when clicked. Trees and rock show nothing | Units show only a name and health. Resources can't be clicked, and never run out | Show details, and explain resources **(agreed)** |
| Training only works from the hotkey menu | A selected Barracks has no train buttons | Train from the Barracks too **(agreed)** |
| Two Barracks: which one trains? | Both train at once. A new Unit goes to the shortest queue, or to the selected Barracks | Show each queue |
| Which way a lumber camp faces | It starts facing east. The orange arrow is the output, and R turns it | Turn it automatically, or warn when the output is blocked |
| Which Builder builds, and how repair works | See the bug below | Send one automatically, or make you select a Builder first |
| Army and buildings suddenly got stronger | Team level went up | Say so on screen when it happens |

Peter also wants Builders to be trainable from the Core, and thought Towers seemed very strong. Peter was attacking with Archers and the hero, without siege engines.

## A bug to fix

**A Builder that's repairing ignores new building orders until the repair is finished.** In a test with one Builder, a belt took 2 seconds to be built with an unhurt Core, 9 seconds with the Core at 90% health, and 49 seconds at 50%. Moving the Builder by hand frees it. **Claude's** suggested fix: new building sites first, repairs second.

## James's questions still waiting for Peter

From [the evening update](2026-12-28-evening-update-for-peter.md#the-other-questions). Peter's notes don't answer these:

- **A, B:** no gold for making items, and the refund rule
- **1, 3, 4, 5:** the talent budget, XP times 5, fixed inputs and outputs, and single talents
- **6, 7, 8, 9:** which Units need factory goods, enemy AI roles, building near contested nodes, and whether fuel is too much

Peter hasn't scored the match on the [scorecard](../scorecard.md) yet either.

## What we decided

*From Peter's notes on the session. The whole plan, with tickets: [the 3v3 demo](2026-12-29-3v3-demo-plan.md).*

| | Decision |
|---|---|
| 1. Teaching the game | Not in the notes |
| 2. Early conflict | Try neutral waves that attack the base |
| 3. No Engineer | Every Team in the 3v3 has one |
| 4. Hero alone | Yes: the Hero is its own Role, and buys items at the Core |
| 5. Unit upgrades | Not in the notes |
| 6. Population limit | Not in the notes |
| 7. Bigger teams | 3v3 is next, one Role each. Map size is judged in its playtest |
| 8. Enemy score | Not in the notes |
| **What gets built next** | **The 3v3 demo** |

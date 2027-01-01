# Hero, Army, Factory: notes for coding agents

This repo (still named `city-salvage`) is being rewritten as **Hero, Army, Factory**, a top-down team strategy game. It used to be the Truck game, a co-op FPS + RTS. That game is parked in git tags: don't build from it.

**A new session starts at [HANDOFF.md, "Start here"](HANDOFF.md#start-here):** the branch to be on, what's done, what's next, what to ask James. To move work between a workspace and James's repo, follow [docs/james-git-sync.md](docs/james-git-sync.md).

Read [HANDOFF.md](HANDOFF.md) (decisions, open questions, known bugs), [docs/roadmap.md](docs/roadmap.md) (the current phase) and [GLOSSARY.md](GLOSSARY.md) (the game's terms; use them) before changing anything.

## When sources disagree

1. [HANDOFF.md](HANDOFF.md), [docs/adr/](docs/adr/) as updated, and the "Agreed change" sections at the end of the [spec](docs/ideas/2026-12-22-hero-army-factory-spec.md).
2. [James's progress note of 23 Dec](docs/ideas/2026-12-23-james-progress-for-peter.md).
3. The behavior of `prototypes/hero-army-factory-2.html`, except the known bugs and differences listed in HANDOFF.md.
4. The rest of the spec, then the other notes in `docs/ideas/`.

## Rules that always hold

- **Rewards come when something is finished,** through the building that made it. Every item made pays XP. Making items never pays gold, and moving them earns nothing.
- **Follow Factorio's rules where possible** for items, belts and buildings.
- **A removed building's items must fit in the remover's inventory (20),** or it can't be removed. A destroyed one's land on the ground.
- **Removal never gives back more than half of what was last paid** for that building, a repair included. What's carried (a Wall) comes back whole if it isn't damaged.
- **Nothing is dropped from an inventory.** What a building names as its `item` is set down as that building, and the rest goes into a building that uses it or stores it. Anything may be taken out of any of your Team's buildings, whoever owns it, and has to fit in the 20.
- **Time never weakens anything** (James, 28 Dec: no Siege time). Bases fall to siege engines, and to whoever killed the big monster.
- **Build only on free tiles,** and never on a forest.
- **Items never record an owner.** Don't add producer or player fields to items.
- **One split, for XP and kill gold:** the earner keeps half, and the other half is divided evenly across the team, earner included. HANDOFF.md lists the only exceptions.
- **AI obeys fog of war.** It gets its team's view and sends the orders a person could.
- **No "player team".** Nothing may assume team 0 is the human or the only team with vision.
- **The server is authoritative** and sends each team only what it may know (ADR 0001, ADR 0002).
- **Provisional numbers are data,** in content files, never written into rules.

## Working

- **Playable before balanced** (James, 27 Dec). Don't spend testing time on AI batches or balance until he asks.
- Keep testing light until the refactor is finished: type-check, scenarios and one browser pass. List small bugs in HANDOFF.md for the smoothing pass instead of fixing them.
- The roadmap's phases are built. New work goes on a branch off the newest (HANDOFF.md says which), and comes back as one bundle for one PR.
- Notes and updates for Peter go in `docs/feedback/`.
- Port behavior from the prototype. Don't copy its code wholesale.
- The prototypes are references. Change one only when James asks.
- Every rule gets a named scenario. After any change, run `npm run check` and `npm run scenarios`. The PvP guard (`scenarios/leaks.ts`) and fairness (`scenarios/fairness.ts`) must always pass.
- A hero is a line in `content/heroes.ts` and `kinds.ts`, a Branch in `talents.ts` and a shape in `client/hero-shapes.ts`. Its abilities are data in `content/abilities.ts`, and the Army player's in `content/army-abilities.ts`. Test for the `champion` role, never for one hero. The Captain's look is pictures from Blender instead: [docs/character-models.md](docs/character-models.md).
- Abilities that move their own Champion go first (`moves`). What an ability does to others is worked out for everyone before anyone is moved.
- A kind of Unit, monster or building is a line in `src/sim/content/kinds.ts`. Rules test its shape or role, not its name.
- Map sizes come from the GameMap in hand. Only the generator reads `content/map.ts`.
- `scenarios/boundaries.ts` enforces who may use what.
- Anything picked "first" is ordered as its Team faces, never by id or from the east. Check side fairness with mirrored AI matches of 20 minutes or more: short ones missed real bugs.
- Hits are decided during a tick and land at its end. Never let the order things are listed in decide a fight, and break ties with `wins()`.
- `src/ai/` gets Views and sends Orders, and nothing else.
- `src/sim/shared/` is what the browser and server both work out. Don't write those rules twice.
- `src/sim/` is rules only: no browser, Node or network. `src/sim/view.ts` is the only place that decides what a Player may know.

## Agent skills

### Issue tracker

Issues, specs and wayfinder maps live in GitHub Issues on jnissenbaum18/city-salvage, via the `gh` CLI. See `docs/agents/issue-tracker.md`. Tickets from before 22 Dec 2026 describe the Truck game: check before building from one.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

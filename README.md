# City Salvage

A co-op RTS + FPS game in the browser. A team of one to five players fights through an enemy-held city in first person while one of them, the Operator, commands Robots and Drones from the Truck's Scanner. The team grows the Truck, gathers Salvage and Rocket Parts, and escapes by launching a Rocket built on it.

**Status:** pass 3 of 6 of a TypeScript skeleton. The rules run and are tested; nothing is drawn yet and there are no enemies. See [STATUS.md](STATUS.md).

## Read first

- [STATUS.md](STATUS.md): what's done and what's left, in plain terms.
- [docs/game/](docs/game/README.md): how each system works today, one page per system.
- [docs/roadmap.md](docs/roadmap.md): draft milestones and timeline, to be agreed by Peter and James.
- [HANDOFF.md](HANDOFF.md): every design decision so far, and open questions.
- [GLOSSARY.md](GLOSSARY.md): the game's terms. Use them.
- [docs/adr/](docs/adr/): architecture decisions.
- [docs/ideas/](docs/ideas/): ideas not yet settled.

## Run

Needs Node 24.

```sh
npm install
npm start           # builds the browser client and serves the game on http://localhost:8080
npm run scenarios   # plays the rules through the real simulation
npm run check       # type-checks
npm run map         # redraws docs/map.svg from src/sim/content/map.ts
```

Open the address `npm start` prints. Each page gets a party link to share; press Ready, and a match starts once the queue has waited for others (30 seconds). Click the game to play: WASD to walk, the mouse or arrow keys to look, Space to jump, left button to fire, right button to aim, R to reload, 1-3 to pick a gun, F to revive a teammate, E to get in the Cab and Q to get out. Add `?name=You` to the link to set your name.

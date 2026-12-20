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
npm run host        # the same, plus a public link to send friends anywhere (see Playing with friends)
npm run scenarios   # plays the rules through the real simulation
npm run check       # type-checks
npm run map         # redraws docs/map.svg from src/sim/content/map.ts
npm run measure     # times a five-player match and sizes the views sent to each player
```

Open the address `npm start` prints. Each page gets a party link to share; press Ready, and a match starts once the queue has waited for others (30 seconds). Click the game to play:

| Key | Does |
|---|---|
| WASD | Walk (drive, in the Cab) |
| Shift | Sprint: forwards only, not while firing or aiming |
| Mouse (once captured), two fingers on a trackpad, or the arrow keys | Look. With two fingers the view follows them, as with the Mac's natural scrolling, and the cursor stays free |
| Space | Jump |
| Any mouse button | Fire |
| Q (hold) | Aim down the sights; sniper scopes zoom in |
| R | Reload |
| 1-3 | Pick a gun |
| E | Use what's in front of you: revive a Downed teammate you're looking at, search a pile or a body, get in or out of the Cab. A prompt shows when there's something to use |
| G | Ping what you're looking at: an enemy, loot, or "go here" |
| I | Inventory: your backpack, piles within reach and the Truck's hold |
| Tab (in the Cab) | Change seats: the driver's seat drives, the passenger seat is Scanner Mode |

In Scanner Mode, the passenger seat, the city is drawn from above in blue: dark where the team has Mapped it, bright where someone can see it now. Click a Unit to select it, drag a box to select several, and Shift-click to add or remove one. With Units selected, one click gives the order that fits what's under it: Wreckage, gather it; Salvage or a Rocket Part on the ground, fetch it; an enemy, attack it; anywhere else, move there. Two fingers or WASD pan the map, a pinch zooms, and Esc clears the selection. The bar along the bottom stops, drops or repairs with the selected Units, moves the Truck, and sets its Standing Order (Hold, Gather, or Patrol between points you click).

Add `?name=You` to the link to set your name. While testing, every match has practice targets (five Stranded that stand still around the Truck) and every player spawns with an Assault Rifle and a Rocket Launcher in slots 2 and 3, besides the pistol. Start the server with `PRACTICE=0 npm start` for a real match without them. Both are listed in `src/sim/content/practice.ts`.

## Playing with friends

The game runs on your computer and friends join it in their browsers. Nothing to install for them.

- **Same Wi-Fi:** `npm start` prints an address for your network (like `http://192.168.1.20:8080`). Friends open it with the party code on the end: `?party=abc123`.
- **Anywhere:** install cloudflared once (`brew install cloudflared` on a Mac), then run `npm run host`. It prints a link like `https://some-words.trycloudflare.com/?party=abc123` to send. Cloudflare's free quick tunnel needs no account; the link changes every time and stops when you press Ctrl+C.

Then everyone opens the same link and presses Ready. Untick "Let strangers fill empty places" to start as soon as the whole party is ready; with it ticked, the match waits 30 seconds for more players. Someone who opens the link after the match has started has to wait for the next one. Your computer must stay awake while you play, and every player's moves go through it, so friends far away will notice some delay.

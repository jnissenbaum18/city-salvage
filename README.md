# Hero, Army, Factory

A top-down team strategy game in the browser: League of Legends meets Factorio. Two teams of one to five players each share a base and try to destroy the other team's Core. Everyone picks one of five heroes as their Champion, and puts points into three Branches: Hero, Army and Engineer. The game is player versus AI first, with player versus player to follow.

*Working title. The repo is still called `city-salvage`, after the game it replaced.*

**Status:** the rebuild is built, phases 3 to 7 of the [roadmap](docs/roadmap.md) and basic multiplayer, and has had five heroes, metal chains, siege engines, inventories and a better look since. Play alone with or against AI, together against AI, or against each other. James has played it against AI. It isn't balanced, and hasn't had a scored playtest.

## Run the rewrite

Needs Node 22.18 or later.

```sh
npm install
npm start
```

- `http://localhost:8080/both` shows both Teams side by side, for checking fog of war. Press Start in Blue's half.
- `http://localhost:8080/?room=test&team=blue` and `...&team=red` are the two Teams in separate windows. Any room name works.
- Closing a tab and opening the same link again in that browser brings you back as the same person. You have 60 seconds before losing host, and in the lobby your seat. Tabs open at the same time are different people. That works over plain http on another computer's address too.
- **Menu**, top right, has edge scrolling and simple graphics. Both are off by default, and the browser remembers them.
- To try fights, set **Combat test** in the lobby before pressing Start.
- **F1** in a match shows how to play.
- `PORT` changes the port. The server only takes connections from this computer unless started with `HOST=0.0.0.0`.

### Play from two computers

```sh
npm run host
```

It prints links for people on your network, then finds a free public link for anyone else, and prints that only once the game has answered through it. That can take a few minutes. Nothing to install and no account: it uses `ssh`, which Windows and Macs have. Keep the window open while you play. Ctrl+C stops everything.

- **Anyone with a link can join,** as there's no security yet, and it may show your internet address (IP). Only send it to people you'd play with.
- It tries Pinggy, then localhost.run, then Cloudflare if `cloudflared` is installed, and says why any of them failed. Pinggy shows a page of caution first: press its button.
- **Pinggy's links end after 60 minutes.** The match carries on, and a new link is printed. Whoever was cut off also gets a link of their own there, which gives them their place back: send it to them alone. P pauses the match while they return.
- `npm run host -- --lan` stays on your network, with no public link.

```sh
npm run check       # type-checks
npm run scenarios   # plays every rule, including the PvP guard
```

## Read first

- [The game map, 28 Dec](docs/game-map/2026-12-28.html): everything in the game on one page, with pictures. Open it in a browser. `npm run game-map` makes one for today.
- [Evening update for Peter, 28 Dec](docs/feedback/2026-12-28-evening-update-for-peter.md): the newest. What changed, and every question still open for Peter.
- [HANDOFF.md](HANDOFF.md): where to start, what's decided, what's open, known bugs.
- [Breaking bases and Walls you carry, 28 Dec](docs/feedback/2026-12-28-siege-and-walls.md): how siege works, and who decided what.
- [Heroes and longer chains, 28 Dec](docs/feedback/2026-12-28-heroes-and-chains.md): the heroes, the recipes, and who decided what.
- [Discussion for Peter, 28 Dec](docs/feedback/2026-12-28-james-discussion-for-peter.md): what the first playtest changed.
- [Update for Peter, 27 Dec](docs/feedback/2026-12-27-james-update-for-peter.md): the rules of 27 Dec, explained.
- [Progress for Peter, 26 Dec](docs/ideas/2026-12-26-james-progress-for-peter.md): what changed, and what needs deciding.
- [Peter's reply, 26 Dec](docs/ideas/2026-12-26-peter-reply-to-james.md): the answers, and a question for James.
- [James's git steps](docs/james-git-sync.md): moving work between this repo and a Claude workspace.
- [docs/roadmap.md](docs/roadmap.md): the rewrite, phase by phase.
- [GLOSSARY.md](GLOSSARY.md): the game's terms.
- [Progress note, 23 Dec](docs/ideas/2026-12-23-james-progress-for-peter.md) and [spec](docs/ideas/2026-12-22-hero-army-factory-spec.md): how the prototype got here.
- [docs/adr/](docs/adr/): architecture decisions.
- [docs/scorecard.md](docs/scorecard.md): how playtests are scored.

## Play the prototypes

- **Current version, solo with AI:** open `prototypes/hero-army-factory-2.html` in Chrome or Edge.
- **Original version, online co-op:** needs Node 22 or later.

```sh
npm install
node prototypes/hero-online.mjs
```

Online play still serves the original version. Add `--online` for a temporary public link (needs `cloudflared`).

## The old game

The Truck game was removed on 26 Dec 2026 and is kept in three tags:

| Tag | Holds |
|---|---|
| `truck-game-final` | main's last Truck game: server, client, scenarios, game docs |
| `truck-game-demos` | The merged tree before removal, including the Soldier, Operator and crew demos |
| `truck-game-adrs` | Five unmerged commits, with ADRs 0003 to 0007 and the measuring tool |

Read one file with `git show truck-game-final:src/server/server.ts`, or browse a tag on GitHub.

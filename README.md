# Hero, Army, Factory

A top-down team strategy game in the browser: League of Legends meets Factorio. Two teams of one to five players each share a base and try to destroy the other team's Core. Everyone has a Champion and puts points into three Branches: Hero, Army and Engineer. The game is player versus AI first, with player versus player to follow.

*Working title. The repo is still called `city-salvage`, after the game it replaced.*

**Status:** being rewritten from prototypes. Phases 0 to 2 of the [roadmap](docs/roadmap.md) are done and phase 3 has started: a lobby, a new fair map every match, fog of war, combat you can win or lose, and XP for kills. There's no economy or AI yet, so it isn't the whole game yet.

## Run the rewrite

Needs Node 22.18 or later.

```sh
npm install
npm start
```

- `http://localhost:8080/both` shows both Teams side by side, for checking fog of war. Press Start in Blue's half.
- `http://localhost:8080/?room=test&team=blue` and `...&team=red` are the two Teams in separate windows. Any room name works.
- Closing a tab and opening the same link again in that browser brings you back as the same person. You have 60 seconds before losing host, and in the lobby your seat. Tabs open at the same time are different people. Over plain http on another computer's address, only reloading brings you back.
- **Menu**, top right, has edge scrolling. It's off by default, and the browser remembers it.
- To try fights, set **Combat test** in the lobby before pressing Start.
- `PORT` changes the port. The server only takes connections from this computer unless started with `HOST=0.0.0.0`.

```sh
npm run check       # type-checks
npm run scenarios   # plays every rule, including the PvP guard
```

## Read first

- [HANDOFF.md](HANDOFF.md): where to start, what's decided, what's open, known bugs.
- [Update for Peter, 27 Dec](docs/feedback/2026-12-27-james-update-for-peter.md): the newest, with a flag for them.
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

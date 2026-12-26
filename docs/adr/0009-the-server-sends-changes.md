# After the first View, the server sends only what changed

**Accepted, 26 Dec 2026 (phase 1).** Rewrites the idea of ADR 0005 in the `truck-game-adrs` tag for this game.

Whole views of the prototype in a 5v5 would be about 540 KB/s a player. So `viewFor` stays the only place that decides what a Player may know, and a separate step (`src/changes.ts`) sends the difference from the View that connection already has, ten times a second. The rules still run thirty times a second, and the browser draws smoothly between updates. A whole View is sent at the start of a match and on coming back.

## Considered Options

- **Send the Orders and let every browser play the match:** rejected. It's what the prototype does, and every browser then knows everything (ADR 0002).
- **Send whole Views:** rejected for the bandwidth.

## Consequences

The map is public and sent once. Entity ids come from the server's own unpredictable source, unrelated to the seed, so they don't reveal how much the other Team has made. The map can give away its seed, so nothing hidden may ever be drawn from the map's seed. A scenario checks at every update that applying the changes gives exactly `viewFor`'s answer.

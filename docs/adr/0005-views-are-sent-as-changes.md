# After the first view, the server sends only what changed

**Status: proposed.** Settled between James and Claude on 20 Dec 2026. Nothing here depends on Peter's open decisions, so it can be built whenever it is wanted.

Every tick, `viewFor` (`src/sim/view.ts`) builds a complete view for each player: you, your teammates, the Truck with all its Modules, the Queues, every entity you may see, every surface currently Observed, the Pings and the events. The server turns it into JSON and sends all of it, thirty times a second, to every player. Only `newlyMapped` is already incremental (`client.mappedSent`). `protocol.ts` carries a note on the `view` message: "send only what changed since the last one".

That is fine for one team and a handful of Units. It gets more expensive with five players, dozens of Units and Stranded in view, and much more so once several teams share one map (ADR 0003).

## The decision

- **`viewFor` stays exactly as it is.** It is the only place that decides what a player may know (ADR 0002). Sending changes is a separate step after it, so the step can't leak anything `viewFor` didn't allow.
- **The first message to a client is a whole view** (a keyframe), and every later one is a delta against the view the server sent last. A keyframe is also sent on reconnecting and on a new match.
- **A delta lists changes by field.** For plain fields it holds the new value. For a collection keyed by id, such as `entities`, `team` and the Queues' Jobs, it holds the ones added or changed and the ids removed. For a set, such as `observedSurfaces`, it holds what was added and what was removed. A field that didn't change isn't mentioned.
- **No acknowledgements or resending.** The WebSocket is ordered and reliable, so the client sees every delta once, in order. The server only has to remember what it last sent each client.
- **The client keeps the last full view** and applies each delta to it, so the rest of the browser still reads a whole `View` and doesn't change.
- **Measured first (20 Dec 2026).** `npm run measure` ([tools/measure.ts](../../tools/measure.ts)) played three minutes of a five-player match on the real city, with the players sprinting and firing and the practice targets on, and sized every view. These are rough, not a worst case: no Units were ordered about, and the Stranded mostly stood still.
  - A view is about **24 KB** in the middle of the match (up to about 35 KB). At 30 a second that is roughly **700 KB a second per player**, or about 6 Mbit/s. That is fine on a home network and too much over the internet, so this ADR is needed.
  - **The entities are almost all of it:** about 21 KB of a 24 KB view. The Mapped surfaces, teammates, the player, the Truck and the Queues are small by comparison. Most entities (Wreckage, loot, Corpses) don't change from one tick to the next, which is why deltas should cut it a lot.
  - Building and printing all five views took under a millisecond, so the cost is the network, not the server.
  - Re-run `npm run measure` after the deltas are built to check the saving. If more is needed, send distant entities less often, or round positions to fewer digits.

## Considered Options

- **Keep sending whole views and compress them:** rejected as the main fix. It saves bytes on the wire but not the work of building and parsing thirty whole views a second, and it doesn't scale with the number of entities.
- **Send events and let the client rebuild the state:** rejected, because the client would need a copy of the rules, and every missed rule would let it drift from the server (ADR 0001).
- **Send deltas of the view (chosen).** It adds one small, testable module and leaves the rules and `viewFor` alone.

## Consequences

- **`protocol.ts`** gets a second message, a delta, next to the whole view.
- **A test that guards it:** a scenario that plays a match and checks, every tick, that applying the deltas to the client's copy gives exactly what `viewFor` returns. If the two ever differ, the scenario fails.
- **Several teams.** `viewFor` is called per player and the delta step per client, so a per-team view (ADR 0003) needs no change here.
- **Not covered here:** how often distant things update, and rounding positions to send fewer digits. Both are optimisations to consider only if the measurement shows they are needed.

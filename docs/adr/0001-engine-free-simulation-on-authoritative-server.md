# Game logic is engine-free and runs on an authoritative server

**Update (26 Dec 2026):** written for the Truck game. The decision stands for Hero, Army, Factory. Only the engine changes: the client is top-down Canvas 2D, so read "Babylon.js" as that.

The first version of City Salvage renders with Babylon.js in the browser so it can be prototyped quickly and shared with friends, but it may later move to a more capable engine. We therefore keep all game logic in a simulation that has no dependency on any rendering engine, and run it on a hosted server that is the source of truth for the game. Browsers send inputs and draw the state they receive.

## Considered Options

- **One player hosts in their browser over WebRTC:** rejected because we want an authoritative server as the source of truth. It would also end the match if the host left and would give the host a latency advantage.
- **Game logic built directly on Babylon.js, including its physics:** rejected because it would tie the game's rules to the engine and make a later port much more expensive.

## Consequences

The simulation needs its own movement, collision and line-of-sight code, because Babylon's physics cannot be its source of truth. Geometry has to exist as engine-free data that both the simulation and the views can read.

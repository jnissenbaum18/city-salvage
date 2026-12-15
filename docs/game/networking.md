# Networking

The game runs on a server that is in charge of everything; browsers only send what their player does and draw what they are told. Each match runs in its own room on the server. Players are told only what their team may know. Today the server's logic, the messages and the browser's choice of screen all work and are tested in memory, but there is no real network connection, nothing is drawn, and movement isn't smoothed yet. That is pass 6.

## How it works today

### The server and its rooms

- The server keeps everyone connected, their Parties and the matches being played. It doesn't care how messages travel, so tests can use pretend connections.
- **Joining.** A browser sends the Party code from the link, a display name and a secret token it keeps. The token proves who you are when you come back. There are no accounts.
- **Same person twice.** If the same player connects again (a second tab, or a dropped connection nobody noticed), the new connection replaces the old one.
- When a team is ready (see [match-flow.md](match-flow.md)), the server starts a match for it in a new room.
- **Every tick,** each room runs one tick of its match, then sends every player in it their own view.
- **Disconnecting during a match** keeps the player's place, so they can reconnect to the same match with the same token. Outside a match, they leave the Party.
- **A room closes** when its match ends (after the final view is sent), or when nobody has been connected to it for 3 minutes. Everyone still there goes back to their Party's lobby.

### Messages

| From the browser | Meaning |
|---|---|
| join | Party code, secret token, display name |
| ready | Ready or not |
| fill | whether strangers may fill empty places |
| input | the keys held and where you're aiming; the latest one is used every tick until a newer one arrives |
| command | one action, from the complete list of what players can do |

| From the server | Meaning |
|---|---|
| joined | who you are |
| refused | why you can't join (Party full, or already in a match) |
| party | the Party, whenever anything about it changes |
| view | everything you may know, after every tick |

- **Checking messages.** Every message from a browser is checked against exactly what's allowed, and anything malformed is ignored without reply. Names are up to 24 characters, chat up to 200. Movement can't be pushed beyond full speed. Unknown items, recipes, Modules or Research are rejected. Anything extra in a message is dropped.
- **Commands** include fitting and removing Suit Upgrades and setting the Truck's Standing Order (a patrol has at most 8 points). Commands that are well-formed are still judged by the game: allowed ones are carried out on the next tick, and refused ones send that player a reason. See [tick.md](tick.md).

### What a view holds

The tick number and phase; you (health, place, backpack, input number); each teammate's name, health, place, position and whether they get a green Silhouette; who the Operator is; the Truck and its Modules; the Rocket; the things in the city you may see; newly Mapped and currently Observed surfaces; the three Queues, Research done, Build Requests and Pings; and this tick's events. Gunfire is only included if you are close enough to hear it, and refusals only go to the player concerned. See [vision.md](vision.md).

### The browser

- Keeps the latest view, the Party and every surface Mapped so far. The whole map is sent again after reconnecting or when a new match starts.
- **Picks the screen** from where the player is: connecting, refused, Party lobby, Match Queue, first person (on foot), Drive (driver's seat), Scanner (passenger seat), turret, aboard the Rocket, Downed, dead, and the end screen.
- **Events it may hear:** besides gunfire, the Stranded's Shouts, heard half as far as gunfire, so players can tell what they're doing; and a teammate going Downed or being revived.
- The end screen stays until the player closes it.
- The drawing engine sits behind one replaceable part, so Babylon.js could be swapped later.

## Not built yet (pass 6)

- A real server: WebSockets, serving the game's files, running ticks on a clock.
- Sending only what changed in each view, not the whole thing.
- Client prediction (moving yourself at once with the same movement rules, then correcting from the server) and smoothing everyone else's movement.
- Playing events as sounds and effects.
- What each screen shows and sends: written down as plans, not built.
- Stopping one broken match from stopping the others, and recording match outcomes for team-size fairness.
- Hosting.

## Where it lives

- [server.ts](../../src/server/server.ts): connections, rooms, reconnecting, sending views.
- [lobby.ts](../../src/server/lobby.ts): Parties and the Match Queue.
- [main.ts](../../src/server/main.ts): the real server, still a plan.
- [protocol.ts](../../src/protocol.ts): every message.
- [checks.ts](../../src/checks.ts): checking messages from browsers.
- [client.ts](../../src/client/client.ts): the browser's state and screen choice.
- [screens.ts](../../src/client/screens.ts): what each screen will show, still a plan.
- [view.ts](../../src/sim/view.ts): what each player is told.
- [ADR 0001](../adr/0001-engine-free-simulation-on-authoritative-server.md) and [ADR 0002](../adr/0002-server-decides-vision-client-draws-it.md): why it's built this way.

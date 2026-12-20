# Networking

The game runs on a server that is in charge of everything; browsers only send what their player does and draw what they are told. Each match runs in its own room on the server. Players are told only what their team may know. Browsers connect over a WebSocket to a real server, which runs every match on a 30-a-second clock. Only walking and shooting in first person are drawn so far; the rest of pass 6 is still to come.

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

### The real server

- Serves only the page and the built client, and carries messages over one WebSocket at `/play`.
- Runs ticks on a clock, catching up after a slow moment rather than slowing the game down, and giving up on more than a second behind.
- A message or tick that throws is logged, and the server carries on.

### Movement over a real connection

- **Your own movement** is predicted: every key you hold moves you at once in the browser, with the same walking rules the server uses. When the server's view arrives, the browser starts again from where the server says you are and replays the moves the server hasn't answered yet. More than a second of unanswered moves, and the server's word stands.
- **Everyone else** is moved part of the way towards where the server says they are, each frame, so they glide rather than jump.
- **Where you look** is the mouse's, at once; the server hears it with your next move.

### Drawn so far

- First person on foot: the city, the Truck with its Modules, teammates, Units, the Stranded (coloured by role, holding their guns), Sentries, Barricades, Wreckage, dropped items, Corpses, projectiles and where Falling Wreckage will land. All plain coloured boxes.
- Your gun in your hands, built from a few parts each (gun-models.ts): held in the hands, at the hip (the chaingun) or on the shoulder (the rocket launcher); raised to the middle while aiming, kicking back with a flash when it fires. Each bullet as a brief tracer. Pings as tall columns of light, labelled with what they mean, how far away they are and who placed them.
- Along the top: a health bar, the Truck's health and the three gun slots with their ammunition. The screen's edges flash red when you're hurt.
- A health bar over every enemy you can see within 60 m: the Stranded (bleed-out time once Downed), their machines, Sentries and Barricades.
- A prompt beside whatever E would use. The browser works out what that is (interact.ts); the server still checks the command.
- The inventory (I): your backpack with Equip, Use, Store and Drop; piles and bodies within reach, to take from; the Truck's hold when you're beside it.
- A feed of Shouts, teammates going Downed, revived or dying, and why a command was refused.
- Scanner Mode (the passenger seat; Tab changes seats): the city from above in blue, each surface dark if Mapped and bright if Observed, and nothing where the team has never looked. A marker on every Unit, teammate, enemy, Wreckage, pile of Salvage and Rocket Part the team can see, and the Truck with its route. Clicks select Units and order them (scanner.ts); the command bar along the bottom (scanner-hud.ts) has the selected Units' orders, Move and Stop the Truck, and its Standing Order. The camera pans with two fingers or WASD and zooms with a pinch.
- Menus for connecting, a refused join, the party lobby, the match queue, Downed, dead and the end of the match.

## Not built yet (pass 6)

- Drawing Drive Mode, the Field Map, turrets and the Rocket. You can drive, but the camera only watches from behind the Truck.
- The Scanner's second slice: the Queues, the Truck Inventory, Modules and Rocket panels, Vision Radius bubbles, and Pinging on the map.
- Turning your view with the Truck while you ride in its back.
- Sending only what changed in each view, not the whole thing. `npm run measure` ([tools/measure.ts](../../tools/measure.ts)) times a five-player match and sizes the views; run it before and after to see the saving. At the last run a view was about 24 KB, roughly 700 KB a second per player at 30 a second (proposed fix: [ADR 0005](../adr/0005-views-are-sent-as-changes.md)).
- Playing events as sounds and effects.
- Stopping one broken match from stopping the others, and recording match outcomes for team-size fairness.
- Hosting on a server of our own. For now the host's computer runs the game, and `npm run host` (tools/host.ts) opens a Cloudflare quick tunnel to it for friends elsewhere; see the README.

## Where it lives

- [server.ts](../../src/server/server.ts): connections, rooms, reconnecting, sending views.
- [lobby.ts](../../src/server/lobby.ts): Parties and the Match Queue.
- [main.ts](../../src/server/main.ts): the real server.
- [protocol.ts](../../src/protocol.ts): every message.
- [checks.ts](../../src/checks.ts): checking messages from browsers.
- [client.ts](../../src/client/client.ts): the browser's state, screen choice and predicted movement.
- [main.ts](../../src/client/main.ts): the browser page: connecting, keys and mouse.
- [hud.ts](../../src/client/hud.ts): everything over the 3D view: the HUD, the E prompt, Ping labels, the inventory and the menus.
- [interact.ts](../../src/client/interact.ts): what E does right now, and what G Pings.
- [scanner.ts](../../src/client/scanner.ts): Scanner Mode's camera, selection and what each click orders.
- [scanner-hud.ts](../../src/client/scanner-hud.ts): the Scanner's markers and command bar.
- [draw.ts](../../src/client/draw.ts): the drawing, in Babylon.js. The only file that knows the engine.
- [screens.ts](../../src/client/screens.ts): what each screen will show; first person and the menus are built.
- [view.ts](../../src/sim/view.ts): what each player is told.
- [ADR 0001](../adr/0001-engine-free-simulation-on-authoritative-server.md) and [ADR 0002](../adr/0002-server-decides-vision-client-draws-it.md): why it's built this way.

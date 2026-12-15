# Vision

The team shares one picture of the city. Every friendly eye (the Truck, each player who can look around, each of the team's Units) sees everything within its Vision Radius that it has a clear sight line to. Walls, roofs and hills block sight, indoors and outdoors alike. What is in sight right now is **Observed**. Every surface ever seen stays **Mapped** for the rest of the match. Enemies and objects in the city are only shown while Observed. The server decides all of this; each player's screen only draws it.

## How it works today

### Who sees

| Eye | Where it looks from | Vision Radius |
|---|---|---|
| The Truck | just above its roof | 40 m |
| A Ground Player on foot | their eyes | 60 m, more with Sensors on the Suit |
| A player at a Manned Turret | the turret | same as on foot |
| Each Unit | 1 m above it | its own (see [units.md](units.md)); Research can raise it for Drones |

Sensors on a player's Suit widen their Vision Radius (see [suit.md](suit.md)). A Drone Research step widens every Drone's (see [tech-tree.md](tech-tree.md)).

Players in the Cab or aboard the Rocket add no eye of their own; the Truck's eye covers them. Dead players see nothing.

### What counts as seen

- **Surfaces** (ground squares, wall panels, roof pieces): seen if they are within the radius, facing the eye, and the middle or either side of them has a clear sight line. The ground is always counted, whichever way it faces.
- **Things** (enemies, Units, Wreckage, items, Corpses, rockets in flight): seen if within the radius and either their top or their bottom has a clear sight line. One eye is enough.
- **Surfaces are Mapped** the first time they are Observed, and stay Mapped. Each player is sent only the newly Mapped ones each time.
- **Roofs block Drones too.** A Drone above a building can't see inside it. It has to look in through a doorway or fly in.

### What each player is shown

- The team's own Units, always.
- Falling Wreckage in the sky, always, so everyone sees it coming.
- Everything else in the city only while Observed. When nobody sees an enemy any more, it disappears from view.
- Every teammate's position and state.
- **Silhouettes.** A teammate on foot who is seen by *another* friendly eye (another player, a Unit or the Truck) is marked for a green Silhouette. Being seen by yourself doesn't count. Enemies that are Observed can be drawn as red Silhouettes. Drawing them is up to the screen.

### Scopes extend sight

While a player on foot aims a gun with zoom (the sniper rifle's built-in scope, or a fitted Scope or Long Scope), they also see things further away, but only in a narrow cone straight ahead (12 degrees either side). The extra distance is their Vision Radius (with Sensors counted) times the zoom. This reaches things only; surfaces aren't Mapped further away by a scope.

### What depends on vision

- Units can only be sent to things the team Observes.
- Auto Turrets and idle armed Drones only fire at Observed enemies. An armed Drone gives up a target once nobody sees it.
- The Truck's Standing Order only goes for Wreckage, or sends Drones after enemies, that the team Observes right now (see [truck-autonomy.md](truck-autonomy.md)).
- Pings follow moving things only while they are Observed.

### How often

Vision is worked out again ten times a second (every third tick), after everything has moved. Between updates, everything uses the last result.

## Numbers

| What | Value | Where |
|---|---|---|
| Player / Truck Vision Radius | 60 m / 40 m | [balance.ts](../../src/sim/content/balance.ts) |
| Sensors | 1.25× the player's radius | [items.ts](../../src/sim/content/items.ts) |
| Unit Vision Radius | 15 to 40 m | [units.ts](../../src/sim/content/units.ts) |
| Scope zoom | sniper 6×, Scope 4×, Long Scope 8× | [items.ts](../../src/sim/content/items.ts) |
| Scope cone / update rate | 12° either side / every 3 ticks | [vision.ts](../../src/sim/systems/vision.ts) |
| Surface sizes | ground 8 m, walls up to 4 m, roofs up to 8 m | [build.ts](../../src/sim/city/build.ts) |

## Not built yet

- Drawing the Scanner's bright and dark blue surfaces, Vision Radius bubbles, the Field Map and Silhouettes (pass 6). The client already keeps every Mapped surface.
- The Stranded have sight of their own, by the same sight lines, shared within each Crew (see [stranded.md](stranded.md)). The Crews' machines don't see for the team: the team only sees them while it Observes them.
- Known limit: the ground is Mapped in 8 m squares, so a square crossed by a wall counts as seen from either side.

## Where it lives

- [vision.ts](../../src/sim/systems/vision.ts): who sees, scopes, and the Observed and Mapped sets.
- [geometry.ts](../../src/sim/city/geometry.ts): sight lines and which surfaces an eye can see.
- [view.ts](../../src/sim/view.ts): what each player is sent.
- [ADR 0002](../adr/0002-server-decides-vision-client-draws-it.md): why the server decides and the client draws.

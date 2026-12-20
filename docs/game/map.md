# The map

The map is where a match is played. It is planned as **two kinds of ground in one map**: a **city** of buildings, streets and alleys, where Ground Players fight indoors and out, and **wide open ground** around or beside it, for when the Truck has grown too big to fit through the city's streets. Today only the city is built: one fixed square city with 26 single-storey buildings, gentle hills, streets, two narrow alleys and an open square in the middle where the Truck starts.

Buildings are simple boxes with gaps for doorways and no doors. Walls and roofs stop movement, sight and bullets. Everything that moves on the ground slides along walls and follows the slope of the ground, and Units find their own way round buildings and through doorways. The map itself never changes during a match; what appears on it is rolled per match (see [loot-and-wreckage.md](loot-and-wreckage.md)).

## How it works today

### The city (built)

- The whole map is the city today: 240 m across, centred on the Truck's starting point. Nothing can leave it: the edge is a hard wall.
- **Hills.** Three wide, low hills (up to 4 m high). The ground is never steeper than 20 degrees, so the Truck can drive everywhere it fits. The ground is flattened under each building and blends back into the hills a few metres out.
- **Buildings.** 26, in rows. Each is 4 to 7 m tall, with walls 0.4 m thick and a flat roof. Each has one to four spawn points in its corners, for loot or Rocket Parts.
- **Doorways.** Gaps 2.4 m wide in the middle of the sides listed for that building. There are no doors.
- **Rooms.** Some buildings have two rooms: an inside wall across the longer direction, set 4 m off-centre so it never blocks a doorway, with its own doorway-sized gap in the middle.
- **Alleys.** Two 7 m alleys between pairs of narrow buildings. A fully grown Truck no longer fits down them.
- The map is drawn in [docs/map.svg](../map.svg). It is redrawn from the map file with `npm run map`.

### Moving and bumping into things

- **Crash Sites.** Four street crossings away from the start, each home to a Stranded Crew (see [stranded.md](stranded.md)).
- Players, Robots, the Stranded and the Truck are treated as upright cylinders of a given width and height. Walls are solid boxes.
- Moving into a wall slides along it. Long steps are split up, so nothing can pass through a thin wall at speed.
- Anything on foot can walk up a step of up to 0.4 m without jumping, and stays on the ground walking downhill.
- Nobody can climb onto roofs: a jump reaches about 1 m.
- Drones are the exception: they fly set routes over the rooftops and do not bump into anything. See [units.md](units.md).

### Sight lines

- A sight line is a straight line between two points. It is blocked by any wall, roof or the ground (a hill can hide what's behind it).
- Doorways don't block sight, so you can see into a building through its doorway.
- Units, players and Wreckage don't block sight lines, but they do stop bullets (see [weapons-and-combat.md](weapons-and-combat.md)).
- For Mapping, the city is split into surfaces: the ground in 8 m squares, wall panels up to 4 m long, and roofs in pieces up to 8 m. Each side of a wall is its own surface, and is only seen from the side it faces. See [vision.md](vision.md).

### Finding a way

- Ground Units and the Truck find routes on a 1 m grid of the city. Each size of thing gets its own grid of where it fits, so a bigger Truck can't take routes a Robot can.
- Routes don't cut corners round walls, and are then straightened so they don't zigzag.
- If the goal is inside a wall, the route ends at the nearest spot it can stand on, within 6 m. If there is no way at all, the order is refused or the Unit gives up.
- Finding a route is slow, so it happens when an order is given, and is checked again every so often (see [units.md](units.md)), not every tick.
- Drones use the same ground routes to get in and out of buildings, and fly above the rooftops in between, using flight.ts.

## Numbers

| What | Value | Where |
|---|---|---|
| City size | 240 m | [map.ts](../../src/sim/content/map.ts) |
| Buildings, hills, spawn points | listed one by one | map.ts |
| Doorway width / wall thickness | 2.4 m / 0.4 m | [build.ts](../../src/sim/city/build.ts) |
| Tallest step without jumping | 0.4 m | [geometry.ts](../../src/sim/city/geometry.ts) |
| Route grid | 1 m squares | [paths.ts](../../src/sim/city/paths.ts) |
| Sizes of players, Robots, the Stranded, Sentries and Barricades | in `SHAPES` | [balance.ts](../../src/sim/content/balance.ts) |

## Not built yet

- **The open ground.** Wide, open terrain joined to the city, where a fully grown Truck can still drive, with its own Wreckage, loot and fights. Its size, where it sits relative to the city, and what's out there are not designed yet. The code is ready for it in one way: everything already works on any map file, and the city's alleys are already too narrow for a fully grown Truck.
- Multi-storey buildings, and more maps (after pass 6).
- The ground is Mapped in 8 m squares, so a square crossed by a wall counts as seen from either side. Walls are exact (HANDOFF.md).

## Where it lives

- [map.ts](../../src/sim/content/map.ts): the map itself, as a list.
- [plan.ts](../../src/sim/city/plan.ts): the shape of a map file.
- [build.ts](../../src/sim/city/build.ts): turns the map into ground, walls, roofs and spawn points.
- [geometry.ts](../../src/sim/city/geometry.ts): moving, bumping, sight lines and what surfaces an eye can see.
- [paths.ts](../../src/sim/city/paths.ts): finding a way on the ground.
- [flight.ts](../../src/sim/city/flight.ts): Drone routes over the rooftops.

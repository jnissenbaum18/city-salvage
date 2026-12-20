# The client draws what the team sees as flat shapes, not shadow-casting lights

**Status: proposed.** Settled between James and Claude on 20 Dec 2026. It changes how ADR 0002's drawing is done, not what ADR 0002 decides. It is a drawing choice inside the client, so it can go ahead without waiting for Peter, but it should be shown to him because it touches the engine question (issue #10).

ADR 0002 split vision in two: the server decides what is Observed and Mapped, and each client draws the bright, currently Observed area itself, "as shadow-casting point lights on the GPU, from entity positions it already receives". Shadow-casting point lights are the expensive part of that. Each one needs six extra pictures of the city (one per side of a cube) redrawn every frame, because the lights move, and a browser can only read a few of them at once. A full team plus Units, Drones and Sentries means dozens of lights.

## The decision

The client draws each friendly entity's sight as a **flat shape** on the Scanner:

- For each entity, cast rays outward from its position to the walls it can't see through, out to its Vision Radius. The points where the rays stop outline the area it can see.
- Fill that outline with the bright blue. The server's Mapped set (`newlyMapped`) is drawn dark blue, as coloured surfaces, as it is today. **The client never builds the Mapped map from its own shapes.** The server owns it (ADR 0002), it is shared by the whole team, and it must survive a reconnect.
- That is one flat shape per entity and one extra picture, not six.
- Every eye the server counts gets a shape: players, Units and Drones, and the Truck itself. Each uses the radius the server uses for it (the Suit's vision, a Drone's, the Truck's), and a scoped gun looks further in one direction. If the client's radius ever differs, rule 2 below covers the gap.

Everything else in ADR 0002 stands. The server alone decides what is Observed and Mapped, and what the Scanner may show. The client's shapes are only the look, and where they disagree with the server's answer at an edge, the server wins.

## Considered Options

We drew all three side by side in an interactive sketch (20 Dec 2026):

- **Shadow-casting point lights (ADR 0002 as written):** the smoothest edge, and the most expensive: six extra pictures per light.
- **Colour the surfaces the server already lists as Observed:** no lights and nothing extra to draw, but the edge moves in whole squares and wall pieces, so it looks blocky.
- **A flat shape per entity (chosen).** An edge as accurate as the lights, at the cost of a crisp edge instead of a soft glow. The players probably won't notice the difference, and it costs one picture per entity.

## Consequences

- **The risk behind issue #10 gets smaller.** The heaviest rendering work in the design was the lights. Whether Babylon.js can run the game at a playable rate is now a much smaller question. It is still not measured.
- **The sketch is flat and one-storey.** The real city has hills, and buildings with more storeys are planned. Roofs already hide interiors from above except through doorways. The extension path is below.
- **The cost moves from the graphics card to the CPU.** Drawing a shape is cheap, but finding its outline means testing rays against walls every frame. The sketch has three entities and about 20 wall pieces, so it proves nothing about a real match. With 40 entities, 200 rays each and every wall in the city, that is millions of tests a frame. It should stay manageable if each entity only tests walls within its own radius, uses fewer rays, or sweeps the wall corners instead of casting rays, and if shapes are rebuilt only for entities that moved. That is exactly what the timing test below must confirm.
- **A soft edge can be added later** if the look needs it, by blurring the finished shape in one pass. It doesn't need lights.
- **To check, before relying on this:** time finding and drawing the shapes in the real city with a full team and 40 Units, on an ordinary laptop. If it doesn't fit in a frame, fall back to colouring the server's Observed surfaces (the blocky look), which costs almost nothing.

## When buildings have more than one storey

A full sphere of sight (rays in every direction, up and down) would handle every case, but it is the shadow-light cost again, done on the CPU (about a hundred times the rays of a flat shape). Instead, extend the flat shapes in steps:

- **One shape per floor.** Floors are discrete, so the breakpoints are the storey heights. An entity casts its shape on the floor its feet are on. It lights another floor only through a real opening (a stairwell or a window line).
- **Hills** are a height map, so what an entity sees across them is a cheap height-map line-of-sight check (a viewshed), not a sphere.
- **The Scanner shows one floor at a time** (or a cutaway), which fits per-floor shapes.

**The mismatch to guard against.** The server decides what is Observed with real 3D sight lines, and the client's per-floor shapes are only an approximation. An enemy a player can see, for example up through a window from the street, could fall outside the client's shape and so be missing from the Scanner. Two rules prevent it:

1. **Markers come from the server, never from the shapes.** Every entity in the view's Observed list is drawn on the Scanner, however the shapes fall. The shape never decides whether something is shown.
2. **The server's Observed surfaces are drawn as a floor under the shapes.** Anything the server says is Observed is lit, whether or not the client's shape reaches it. At worst, such a spot is lit in whole wall pieces, which is the blocky look from the sketch, only where the shape missed it.

**Off-floor entities.** A top-down map collapses height, so an Observed enemy two floors up and one on the ground can sit on the same spot. The Scanner marks entities that are not on the floor shown with a floor tag (for example an up arrow and a number) and draws them faded, so nobody reads "not on this floor" as "not there".

The server's answer still wins for gameplay. The shapes, the floor and the tags only decide how the Scanner looks.

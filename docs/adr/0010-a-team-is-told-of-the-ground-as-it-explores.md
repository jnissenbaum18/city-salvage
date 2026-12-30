# A Team is told what lies on the ground only as it explores it

**Accepted, 30 Dec 2026 ([#64](https://github.com/jnissenbaum18/city-salvage/issues/64)).** Changes one line of [ADR 0009](0009-the-server-sends-changes.md): the map is no longer public and sent once.

Maps are different every match, so finding out where things are is part of the game, as in Age of Empires 2. What a Team hasn't explored is black on the map and the minimap. Drawing it black isn't enough: a changed browser could read a map it was sent. So the server sends the size of the map and a Team's own Core at the start, and everything else on the ground (Nodes, rocks, Camps' places, the enemy's Core) once the Team has explored where it is.

What lies on the ground is told **tile by tile**: a `Land` says what is on one tile. `src/sim/shared/land.ts` puts a map together from them, and the server, the browser and the computer players all use that one function. The rules for building, belts, paths and lines of Units take the map as their Team knows it, so what a Player is shown, what's refused and what's planned can't depend on anything unexplored.

## Considered Options

- **Tell of a whole Node or rock when any of it is seen:** rejected. It's simpler, but seeing one edge of a forest would tell how far it goes, and it would show as a patch of light in the black, or have to be hidden in the browser, which is what we're avoiding.
- **Send the whole map and draw black over it:** rejected (ADR 0002).
- **Show the enemy's Core from the start, as before:** rejected. Maps are the same for both Teams, turned half round, so anyone who works that out can guess where it is. The game doesn't say it.

## Consequences

- A Node seen in part is as big as the part that's been seen. A Gold Mine needs all of its vein, so it has to be explored first.
- Nodes are solid ground, like rocks (30 Dec, #73). Until one's been seen, walking there is planned as if it were open, and it's refused by nothing that would tell.
- A Camp has only a place, its middle tile, and is found with that.
- Both Teams begin with the ground round their Core explored (`TUNING.start.explored`), which is as far as the furthest Node at home on every map. Without it, some maps would show one Player's first Nodes only in part.
- Units plan their way into the unexplored as if it were open ground, and find another when they see what's in the way.
- Computer players have to go and look like anyone else. They take the enemy's Core to be opposite their own until they've found it.
- What a Team has found only ever grows, and follows from its explored tiles alone. Marking all of a Team's tiles explored is all it takes to show it the map, which is what the developer mode needs.
- `scenarios/leaks.ts` reads everything sent over whole computer matches, and fails if any of it is about ground the Team hasn't explored.

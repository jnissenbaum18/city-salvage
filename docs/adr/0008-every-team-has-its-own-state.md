# Every Team has its own state, and none is special

**Accepted, 26 Dec 2026 (phase 1).** Rewrites the idea of ADR 0003 in the `truck-game-adrs` tag for this game. Numbers 0003 to 0007 are left to that tag's ADRs.

The prototype gave vision to team 0 only, which makes PvP a rewrite. So everything a Team owns (vision, explored ground, its Core, and later stone, planks, team level) lives on that Team's record in the World, every rule runs the same for both, and `viewFor` works out what a Player may know from their Team alone.

## Considered Options

- **A player team and an enemy team:** rejected. PvP and a fair AI both need two equal Teams.
- **A world per Team:** rejected, because Teams share the map and fight each other.

## Consequences

A rule never tests for a particular Team, except to mirror something. Every phase keeps the PvP guard passing (`scenarios/leaks.ts`): what one Team does out of the other's sight must change nothing the other is sent. Two known exceptions from phase 2 wait for smoothing: bugs 7 and 12 in HANDOFF.md.

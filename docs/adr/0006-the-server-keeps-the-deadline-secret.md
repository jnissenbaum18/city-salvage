# The server rolls the deadline and keeps it secret; players see public phases and a private final warning

**Status: proposed.** Settled between James and Claude on 20 Dec 2026, from issue #2. It rests on the deadline plan there, which Peter hasn't confirmed yet. Don't build from it until he does.

Issue #2 settled that every match has a global deadline: a random 30 to 45 minutes after which the surface cooks and any team that hasn't launched its Rocket loses. It is shown as a temperature that rises, not as a clock, and Research (Coolant Lines) can push a team's own deadline later. This ADR says where the deadline lives, what the players are told, and what they must never be told.

## The decision

**The server alone knows when the match ends.**
- It rolls the length once, when the match starts, as a random time between 30 and 45 minutes, using the match's seeded dice so a match with the same seed and inputs plays out the same (`world.random`). Every team shares this base deadline.
- A team's own end is the base deadline plus its extensions: 2 minutes each, bought with Research whose cost ramps up (issue #2). Extensions are part of that team's own state (ADR 0003).
- The end time is never part of any view, event or message (ADR 0002). Nor is the seed, which no view carries today.

**Players are told three things, and nothing else.**
1. **Public heat phases, the same for everyone.** At 15 minutes, 30 minutes, and then every 5 minutes (35, 40, 45), the server announces that the heat has stepped up. This is the "roughly predictable" part: by the 30-minute phase everyone knows the end is within the next 15 minutes, and each later phase narrows it.
2. **A temperature gauge that is a function of the public phases only.** It rises in uneven surges between the phase levels. It must never be computed from the real end time, or a player could read the slope and work the end out exactly.
3. **A private final warning, per team.** From 5 minutes before a team's own end, that team (and only that team) gets the siren and a countdown of the time left. This is what gives players time to react, however soon after a phase the end falls. A team with extensions gets its warning later than a team without.

**The end.** When a team's end arrives and it hasn't launched, its result is *cooked*. A launched Rocket still wins even if the base deadline has passed (issue #2: any team that launches before it ends wins).

**Numbers** (placeholders, in `content/balance.ts`): the deadline's range (30 to 45 minutes), the phase times (15, 30, 35, 40, 45), the final warning (5 minutes) and the extension (2 minutes).

## Considered Options

- **A timer the client counts down:** rejected. A client holding the end time lets anyone read it, and a modified client could hide the warning.
- **A gauge computed from the real end time:** rejected. The slope gives the end away within a few minutes, which defeats the random length.
- **No public phases, only the private warning:** rejected. Players would have nothing to read between "plenty of time" and "5 minutes left", and the point of a soft cap is that teams plan for it.
- **Public phases, a gauge built only from them, and a private final warning (chosen).**

## Consequences

- **A new result: *cooked*.** `Outcome` gains it, next to extraction and defeat, and results are per team (ADR 0003).
- **Views carry little.** A per-team view gets the current phase, the gauge level, and the final warning's time left when there is one. Phase changes are announced as events to everyone.
- **The final warning and the Countdown.** A Countdown takes 3 minutes and needs the Truck braced the whole time (ADR 0004). A 5-minute warning leaves 2 minutes to start it. If that is too tight, lengthen the warning.
- **Repeatable Research.** The tech tree's entries are single purchases today. Deadline extensions are bought again and again at a rising price, so Research needs a count for them.
- **Practice has no deadline.**
- **Still open:**
  - What happens if a team's end arrives while its Countdown is running. We assume the Countdown must finish first, so a team that starts too late is cooked.
  - What the sky shows after the base deadline for teams that are still alive on extensions, and whether phases keep being announced.
  - Whether a Stranded Crew is affected by the heat.

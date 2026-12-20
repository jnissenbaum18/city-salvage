# The Rocket is a Module on the Truck, and the Truck stays mobile until the Countdown

**Status: proposed.** Settled between James and Claude on 20 Dec 2026 and posted on issues #12 and #14. It becomes a decision once Peter confirms. Until then, don't build from it, and don't change GLOSSARY.md, HANDOFF.md or `docs/game/` to match.

Today the Truck is the base, and the Rocket is built by **Deploying** it: the Truck converts into the Launch Pad's hub, can never move again, and the Rocket is built on it. Issue #14 asked how mobile a team's base should be, and Deploy is the one point where the base stops being mobile for good.

We removed Deploy. The Truck is the only base, and it stays mobile until the Launch Countdown.

## The decision

- **The Rocket is built on the Truck as a Module**, once the Truck has been expanded enough to hold it. The Launch Pad is already a Module, and the Rocket Hull and the Rocket Parts go with it.
- **The Truck keeps driving** while the Rocket is built and its Parts are installed. A team keeps gathering and fighting the whole time.
- **Starting the Launch Countdown braces the Truck.** It plants legs and becomes stationary for the three minutes, which is the defend-the-Rocket moment of the match.
- **Moving again is allowed at any time, but it aborts the Countdown.** The team has to start the Countdown over if it chooses to launch again. Rocket Parts already installed stay installed, so nothing is lost.
- **There is no Deploy.** The `deployed` phase and the rule that the Truck can't move afterwards both go. A match's phases become: field, countdown, ended.
- **Defeat is still the Truck's destruction.** The Rocket rides on the Truck, so it is the one thing to protect.
- The existing rules stay: a destroyed Module loses what it cost but Rocket Parts are never lost, and the Truck still has to stay still while an Expansion is built.

## Considered Options

- **A Control Core that is carried or set down (issue #14, drafted as this ADR's first version):** rejected. It split the Truck's state in two (about 150 reads of `world.truck`), moved Defeat, and made a static team a second kind of team to balance. It also needed defenses and an energy shield just to make staying put worth it.
- **Keep Deploy, as a permanent step:** rejected. It is the single irreversible commitment in the design, and the late climax it creates is kept by bracing the Truck for the Countdown instead.
- **A Rocket Module, with the Truck braced for the Countdown (chosen).** It is the smallest change, and the Truck's Expansion becomes the route to the Rocket.

## Consequences

- **Truck Expansion is on the critical path.** The Rocket only fits once the Truck is big enough, so Research and Expansion matter to every team, including a team that wants to extend its deadline (issue #2).
- **Code.** `match-flow.ts`, `truck.ts` and the scenarios change where they refer to Deploy or the `deployed` phase. The Truck gains a braced state. Moving while braced aborts the Countdown. The change is much smaller than splitting the Truck's state, and is independent of ADR 0003.
- **Docs.** GLOSSARY.md's **Deploy** entry, `docs/game/truck.md`, `docs/game/match-flow.md`, `docs/game/stranded.md` and HANDOFF.md all describe Deploy and need updating once Peter confirms.
- **Still open, to be settled on issue #14:**
  - Whether the Countdown starts by itself when the last Rocket Part is installed, as now, or only when the Operator chooses to launch. The abort-and-restart rule suggests a deliberate step; we assume the Operator starts it.
  - What draws the Stranded Crews to the Rocket now that there is no Deploy. Options: noise from the Rocket Module while it is built, or only from the start of the Countdown.
  - How large the Truck must be to hold the Rocket, which is a number for the tech tree.
  - Whether Countdown time already run is kept in any form when a team moves, or always reset (we assume reset).

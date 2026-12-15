# City Salvage roadmap (draft)

**Status: a draft to start from, not a plan anyone has agreed.** Written by Claude on 15 Dec 2026 from HANDOFF.md, STATUS.md and the wayfinder map.

> **Next action:** Peter and James work through this together in a joint session (`/wayfinder` or `/grill-with-docs`): agree the MVP's contents, the milestones and the owners, then turn the first milestone into tickets with `/to-spec` and `/to-tickets`. Until then, every cell below is a proposal.

Legend: ✅ decided (in HANDOFF.md) · 🟡 assumed here, needs agreeing · ❓ unknown, needs a decision.

## The pieces

| Piece | In plain English |
|---|---|
| **Game design** | The rules: what players and the Operator can do, the Truck, the Rocket, the economy. |
| **Combat and enemies** | Guns, damage, and what the team fights: enemy types, how they hunt, what keeps the team moving. |
| **Balance** | The numbers: damage, costs, timers, spawn rates, so it's fair and fun at every team size. |
| **Engineering: simulation** | The game's rules as code, running on the server: movement, shooting, sight lines, Robots, the Queues. It draws nothing; it just decides what happens. This is `src/sim/`, passes 1–3 so far. |
| **Engineering: client and networking** | The program players actually run: drawing the world, cameras, controls, sending inputs to the server and showing what comes back smoothly over a real connection. Plus the server that hosts matches. This is pass 6, and its engine is an open ticket. |
| **Level design** | The city: its layout, where loot and Wreckage sit, routes for the Truck, where fights happen. |
| **Art** | Characters and suits, the Truck and Modules, enemies, buildings, weapons, effects, UI look. |
| **Audio** | Sound effects (guns, the Truck, the Scanner), music, voice. |
| **Narrative** | Why you're in this city and why you need a Rocket: premise, setting, a light script, on-screen text. |
| **UX and UI** | The heads-up display, the Scanner and RTS controls, the Field Map, menus, onboarding. |
| **Production and QA** | Planning, tickets, playtests, finding and fixing bugs. |
| **Business** | Platform, price, name, store page, community, legal (trademark, the IP agreement). |

## MVP and final game, per piece

| Piece | MVP (first playable) | Final game (goal) |
|---|---|---|
| Game design | ✅ Ground Players move and shoot, one Truck with Drive Mode, the Scanner with vision, the Operator ordering Robots to strip Wreckage (build order steps 1–4) | ✅ Full match: Modules, the Fabricator, Rocket Parts, Deploy, the Launch Countdown, Extraction, Research, Truck Expansion, Drones. ❓ Whatever the friend's-notes map adds: suits and roles, Ground Player mining and crafting, PvP |
| Combat and enemies | ✅ The five guns exist. ❓ One enemy type: which? | ❓ Several enemy types, a pressure system that keeps the team moving, maybe PvP |
| Balance | 🟡 Placeholder numbers, tuned by feel | 🟡 Tuned from playtest win rates so teams of 1 to 5 have the same chance |
| Engineering: simulation | ✅ Passes 1–3 done. 🟡 One enemy type added | 🟡 Passes 4–5 complete, cheat-resistant, holds 5 players and dozens of Units within the tick budget |
| Engineering: client and networking | ❓ Engine (Babylon.js or Unity). 🟡 Playable over the internet with 2 to 5 friends joining by link | 🟡 Hosted, reliable, reconnecting, smooth at real latencies, matchmaking with strangers |
| Level design | ✅ The current greybox city of 26 buildings | 🟡 One polished city laid out for pacing. ❓ More maps, multi-storey buildings |
| Art | 🟡 Boxes and placeholder shapes. The Scanner's blue look is the only styled part | ❓ Art direction not chosen. Characters, suits, enemies, the Truck, the city, effects |
| Audio | 🟡 None, or free stock sounds | ❓ Full sound effects and music |
| Narrative | 🟡 A one-line premise | ❓ Setting, light script, on-screen text |
| UX and UI | 🟡 Debug-grade HUD, Scanner and lobby | 🟡 Polished HUD, Scanner, Field Map, menus, onboarding, settings |
| Production and QA | ✅ GitHub issues, wayfinder, the scenario tests | 🟡 Regular playtests, a bug triage routine, a release checklist |
| Business | Nothing | ❓ Platform (browser? Steam?), price, name check, store page, community |

## Milestones

Each milestone has a single **exit test**: the thing you can show that proves it's done. Keep exit tests concrete so it's obvious whether you hit them.

| # | Milestone | What it is | Exit test |
|---|---|---|---|
| 0 | **Pre-production** *(now)* | Decide what the game is, settle the risky questions, make the plan. | The friend's-notes map is cleared, the engine is chosen, the MVP's contents are agreed, and the MVP is broken into tickets with owners. |
| 1 | **MVP (first playable)** | The core idea playable with placeholder everything. | 3 friends in browsers (or clients) play together: two fight one enemy type on foot while the third, as Operator, drives the Truck and sends Robots to Wreckage on the Scanner. Someone says "again". |
| 2 | **First complete match** | Every step of a match from start to Extraction exists, still rough. | A team starts a match, builds Modules, finds the Rocket Parts, Deploys, survives the Countdown and launches. |
| 3 | **Vertical slice** | One small slice of the game at close to final quality in *every* piece. | A stranger plays a full, shorter match and it looks, sounds and feels like the real game. You'd show it publicly. |
| 4 | **Alpha** | Every feature in, rough edges allowed. | Nothing on the feature list is missing. |
| 5 | **Beta** | Every piece of content in. Balance and bug-fixing. | Playtest win rates are fair across team sizes; no known crash bugs. |
| 6 | **Launch** | Released. | It's live on the chosen platform. |

### What "vertical slice" means here

Picture the game as a layer cake: design, code, art, sound, UI, story. An MVP cuts a thin layer across the top: all the core mechanics, but ugly. A vertical slice cuts **one narrow piece straight down through every layer**: not all of the game, but a piece that is *finished*, so you can judge what the final game will feel like.

For City Salvage that's one full match, start to liftoff, but smaller than the final game. For example:

- one district of the city instead of the whole map;
- two enemy types, three guns, four Modules, a short tech tree;
- with **final art, sound, UI and premise** for everything in it.

Not a separate level; a smaller version of the real match, finished.

## Timeline (rough)

The earlier estimates in HANDOFF.md were for one developer: **about 9–15 months part-time to the MVP**. They look too long next to Peter's last project.

**Calibration: Pest Popper (`poweigel/dmw-game`)**

- Scope: a single-player falling-capsule puzzle game for iPhone, with about 700 Stages, generated art, audio, balance studies, bots and its own tooling.
- Effort: Peter plus Claude, 19 Oct to 12 Dec 2026, so about 8 weeks. Commits landed on 51 days, about 1,280 in all, under a hard deadline.
- A traditional estimate for one developer would have been about 6–12 months. AI-assisted, it took about 2 months, roughly **4–5× faster**.

**Why City Salvage is still much bigger**

- It's real-time multiplayer over a network.
- It's 3D.
- It's two games in one: an FPS and an RTS.
- It needs enemy AI.
- It has to balance across team sizes.
- Playtests need 3 to 5 people in the same session, which takes calendar time no AI can compress.

A puzzle game avoids every one of those. A fair guess is 5–10× Pest Popper's scope for the full game.

🟡 **Revised guesses, for two developers with AI, working at Pest Popper's pace:**

| Milestone | Rough time from now |
|---|---|
| 0. Pre-production done | 1–3 weeks |
| 1. MVP | 2–4 months |
| 2. First complete match | 5–8 months |
| 3. Vertical slice | 8–12 months, depending heavily on the art direction and who makes the art |
| 4–6. Alpha to launch | 1.5 years or more; too foggy to call |

**Re-estimate after milestone 1.** Your real pace on this project beats any guess. Use the MVP's actual time to rescale everything after it.

## Keeping it on track

- **One milestone at a time.** Only the current milestone gets tickets. Later ones stay as rows in this file until you reach them.
- **Every ticket names its milestone and its piece**, so you can see what's left in each.
- **A weekly check-in** between Peter and James: what landed, what's blocked, whether the milestone's exit test is still on track.
- **When a milestone ends:** run its exit test, run `/retro`, re-estimate the timeline here, then plan the next milestone's tickets.
- **When a new idea arrives** (like the friend's notes), write it to `docs/ideas/` and decide its milestone later. Don't let it slip into the current one unannounced.

## Open decisions this roadmap depends on

- [What does the MVP client run in: Babylon.js or Unity?](https://github.com/jnissenbaum18/city-salvage/issues/10)
- [Co-op against AI, or player versus player?](https://github.com/jnissenbaum18/city-salvage/issues/2)
- [How do Peter and James split the work and work together?](https://github.com/jnissenbaum18/city-salvage/issues/4)
- The MVP's enemy type, the art direction, the premise, and the platform and business model: not ticketed yet. They're for the MVP-scope session.

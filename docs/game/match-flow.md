# Match flow

A match goes from friends gathering in a Party, through the Match Queue, into the city, and ends in Extraction or Defeat. Inside the match there are four phases: the Truck roams the city (**field**), the Launch Pad is Deployed and the Rocket is built (**deployed**), the Launch Countdown runs (**countdown**), and the match is over (**ended**). The only way to lose is the Truck being destroyed. The only way to win is the Rocket lifting off with at least one player aboard.

## How it works today

### Before the match

- **Party.** Players join a Party through a link (its code). A Party holds one to five players. Nobody can join a Party that is full or already in a match. Someone joining puts the Party back in its lobby, since the newcomer isn't Ready yet.
- **Ready.** Each member presses Ready. When every member is Ready, the Party enters the Match Queue. If anyone un-Readies, or leaves and the rest are all Ready, the Party's state updates to match.
- **Strangers or not.** Any member can switch whether strangers may fill the Party's empty places. A Party that says no starts a match straight away, on its own, as soon as it is in the Match Queue.
- **Match Queue.** Parties that accept strangers are combined, longest-waiting first, into teams of up to five. A team starts as soon as it is full, or once the Party that has waited longest has waited 30 seconds.
- **After a match**, everyone still connected goes back to their Party's lobby, un-Ready, and can play again. Members who had left are dropped from the Party.

### Starting a match

Each player appears beside the Truck with a pistol and spare bullets. Five Robots appear beside the Truck. Loot, Wreckage and Rocket Parts are placed (see [loot-and-wreckage.md](loot-and-wreckage.md)), and the first Falling Wreckage is scheduled. The Truck starts with a working Fabricator. Nobody can join after the start, except to reconnect.

### Deploy

The Operator can Deploy during the field phase if:
- there is a working Launch Pad Module, not waiting to be deconstructed (building one needs Research first; see [tech-tree.md](tech-tree.md));
- no Truck Expansion is under way;
- the Truck is stopped.

Deploying can't be undone. Any Truck order is cleared, the Truck can never move again, and the phase becomes **deployed**. From then on, damage to the Launch Pad is damage to the Truck, and the Launch Pad can't be deconstructed.

### Rocket Hull and Rocket Parts

- **Rocket Hull.** The Operator starts it. It is paid from the Truck Inventory at once and takes a fixed time to build. Only one Hull is built.
- **Installing Rocket Parts.** Once the Hull is finished, the Operator installs each Rocket Part from the Truck Inventory. Each kind is installed once. The Rocket needs one of each kind (today: Flight Computer, Engine, Fuel Cell).
- Installing the last part starts the **Launch Countdown** at once.

### Launch Countdown and boarding

- During the Countdown, any Ground Player close enough to the Truck can board the Rocket, and anyone aboard can get off again (they step out beside the Truck).
- Players aboard can't be hurt. Players in the Cab are not aboard: the Operator has to leave the Cab and board like everyone else.
- **When the Countdown ends:**
  - If at least one player is aboard: **Extraction**. The match ends and those aboard are listed as survivors.
  - If nobody is aboard: the Countdown is aborted. The phase goes back to **deployed** with every part still installed, and the Operator can restart a full Countdown.

### Defeat

The Truck, the Deployed Launch Pad and the Rocket share one health bar (Research can make it bigger). When it reaches zero, the match ends in Defeat, whatever phase it is in. This is checked first on every tick, so it beats a launch on the same tick.

## Numbers

| What | Value | Where |
|---|---|---|
| Most players in a Party or team | 5 (settled) | [balance.ts](../../src/sim/content/balance.ts) |
| Wait for strangers | 30 seconds | balance.ts |
| Starting Robots | 5 (settled) | balance.ts |
| Rocket Hull | 500 Metal Ingots, 50 Rare Metals, 60 seconds | balance.ts |
| Launch Countdown | 3 minutes (settled) | balance.ts |
| Launch Pad Module | see [truck.md](truck.md) | [truck.ts](../../src/sim/content/truck.ts) |

## Not built yet

- **OPEN 3:** how an aborted Countdown restarts. Today it goes back to deployed and the Operator restarts a full three minutes.
- **OPEN 8:** which Rocket Parts, and how many.
- Players left behind at Extraction: the glossary says they die. Today the match simply ends and only those aboard are listed as survivors.
- Recording each match's outcome and team size, to check whether team-size scaling is fair (pass 6).

## Where it lives

- [lobby.ts](../../src/server/lobby.ts): Party, Ready, filling with strangers, the Match Queue.
- [server.ts](../../src/server/server.ts): starting a match for a team, and returning everyone to the lobby after.
- [match-flow.ts](../../src/sim/systems/match-flow.ts): the phases, starting a match, Extraction, aborts and Defeat.
- [rocket.ts](../../src/sim/systems/rocket.ts): Deploy, the Hull, installing parts, boarding and leaving.
- [rules.ts](../../src/sim/rules.ts): which phase allows which command.

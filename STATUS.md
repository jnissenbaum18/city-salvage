# Where City Salvage stands

After pass 3 of 6. The rules of the game run and are tested, but there are no enemies yet, nothing is drawn, and nobody can connect from a browser.

## What's done

**Before a match**
- Friends gather in a Party by link, and everyone presses Ready.
- Each Party chooses to fill up with strangers or keep to its own members.

**The city**
- One fixed map: 26 buildings, hills, doorways and alleys, with walls that stop movement, sight and bullets.
- Loot, Wreckage and Rocket Parts are rolled once at the start.
- Falling Wreckage comes down every 2 to 5 minutes, all match long.

**Players**
- Walking, jumping, dying, leaving a Corpse and respawning.
- Five guns: pistol, assault rifle, shotgun, sniper rifle, rocket launcher. Each has its own spread, reload and range.
- Upgrades on guns and armor, Resupply Packs, Repair Kits, backpacks, Pings and chat.

**The Truck**
- Driving it, or ordering it around from Scanner Mode while someone else takes the wheel.
- Modules with their own health, Truck Expansion, the Built-in Hold and Cargo Holds.
- Auto Turrets and Manned Turrets that feed themselves.
- Three Queues (Fabrication, Construction, Research) with Locks.

**Units**
- Robots strip Wreckage and fetch Rocket Parts by themselves once ordered.
- Scout, Combat and Repair Drones follow orders. For now they use streets and doorways instead of flying over buildings.

**Vision**
- The team sees only what someone has a clear line to. The rest is hidden, and places seen before stay Mapped.

**Winning and losing**
- Deploy, build the Rocket, install the parts, survive the Launch Countdown, board.
- Defeat if the Truck is destroyed.

**Team size**
- Smaller teams respawn sooner and meet weaker enemies. How many enemies there are is in the list too, but nothing uses it until enemies exist.

## How it works together

Thirty times a second, the server runs these steps in this order ([tick.ts](src/sim/tick.ts)):

| Step | What happens | What it feeds |
|---|---|---|
| 1. Commands | Checks who may do each thing, then does it | Everything below |
| 2. Movement | Truck, then players, Robots and Drones, then enemies | Where everyone is when shots land |
| 3. Fighting | Projectiles and Auto Turrets. Players fire as they move | Damage to enemies, players, Modules and the Truck |
| 4. Economy | The Queues, the Rocket, Falling Wreckage | New items, Units and Modules |
| 5. Vision | Works out what the team can see | What turrets may fire at, what Robots can be sent to, what players are shown |
| 6. Win or lose | Checks the Truck and the Countdown | The end of the match |

The main loop of a match, through those systems:

1. A player or Drone **sees** Wreckage, so the Operator can send Robots to it.
2. Robots carry **Salvage** to the Truck, which needs room in its holds.
3. Salvage pays for the **Queues**: guns, ammo, Modules, Robots and Research.
4. Players take guns and ammo from the Truck, then **fight** and search buildings for Rocket Parts.
5. Rocket Parts and Salvage together become the **Rocket**, and the team defends it until liftoff.

## What's left

**Pass 4: the rest of the economy**
- The real tech tree. The three Research entries are examples.
- Walking around inside the Truck while it moves.
- Drones flying over buildings.

**Pass 5: enemies**
- What kinds there are, where they wait, how they hunt, and how they keep the team moving. This needs a design round with you first.
- The systems they plug into are ready: damage, hearing gunfire, finding routes and team size.

**Pass 6: making it playable**
- Drawing everything in Babylon.js: first person, driving, the Scanner, the Field Map.
- Menus, the heads-up display and controls.
- A real server that browsers connect to, with smooth movement over a real connection.

**After that**
- Playtests. Nearly every number is a guess until then, and only win rates can show whether two players really have the same chance as four.
- Sound, hosting, light vehicles and multi-storey buildings.

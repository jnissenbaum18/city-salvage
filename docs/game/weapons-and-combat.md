# Weapons and combat

Ground Players fight with five guns: pistol, assault rifle, shotgun, sniper rifle and rocket launcher. Each has its own damage, rate of fire, spread, range, magazine and reload time. Most guns hit instantly; the rocket launcher fires a rocket you can see coming, which explodes and hurts everything nearby that isn't behind a wall. Guns take Upgrades in their Upgrade Slots. Every shot makes noise that nearby players can hear, and enemies will listen for it in pass 5. The team can't hurt itself.

How the Suit protects a Ground Player is covered in [suit.md](suit.md), not here.

## How it works today

### Firing

- A Ground Player fires the gun in their hands for as long as they hold the trigger, at that gun's rate.
- Each shot uses one round from the magazine. With an empty magazine, pulling the trigger starts a reload instead.
- **Spread.** Each shot goes off in a random direction within a small cone. Aiming down the sights halves the cone. The sniper rifle and rocket launcher have no spread.
- **Shotgun.** Each shot fires 8 pellets, each with its own spread and its own damage. Close up most of them hit; further away most miss.
- **Instant hits.** Pistol, assault rifle, shotgun and sniper rifle hit the first thing on the line, up to the gun's range. Beyond the range, nothing happens.
- **What stops a bullet.** Walls, roofs, the ground, enemies, Units, Wreckage, other players and the Truck. Things lying on the ground (dropped items, Corpses) do not.
- **Hitting the Truck.** A shot that reaches the Truck damages the Module at that exact spot, or the Truck itself where there is no Module. This works whichever way the Truck is facing. Empty slots in the back let shots through, so a player inside can shoot out the open end and be shot through it. See [truck.md](truck.md).

### Rockets and explosions

- A rocket flies straight at 40 m/s. It explodes when it hits anything, or when it has flown its full range.
- If it hits a wall, it explodes just in front of it, so people standing beside the wall are still caught.
- **Splash.** Everything within the blast radius takes damage: full at the centre, falling to nothing at the edge. Anything behind a wall from the blast is safe.
- An explosion can hurt enemies, Units, players on foot or at a turret, and the Truck. It never damages individual Modules: the Truck's body takes it.

### Friendly fire

The team's shots and explosions don't hurt the team: not teammates, Units, the Truck or Modules. Teammates still block bullets. This is a single switch (`friendlyFire` in balance.ts), off today. Enemy shots can hurt the team.

### Reloading

- A reload starts when the player asks for one, or when they fire an empty gun.
- It is refused if they aren't holding a gun, the magazine is full, they are already reloading, or they have no ammunition of that kind.
- Research can make reloading faster for the whole team (see [tech-tree.md](tech-tree.md)).
- When the reload time is up, the magazine fills from the backpack, as far as the ammunition lasts.
- Switching guns, or getting off their feet (entering the Cab, mounting a turret, dying), cancels the reload.
- Each gun has its own ammunition: bullets (pistol and assault rifle), shotgun shells, sniper rounds and rockets.

### Gun Upgrades

Each gun has Upgrade Slots. A gun Upgrade fits any gun that has the matching slot. Fitting one into a slot that's already filled swaps the old one out into the backpack. Guns keep their Upgrades when they change hands. Suit Upgrades can't go on a gun (and gun Upgrades can't go on the Suit).

| Upgrade | Slot | Effect |
|---|---|---|
| Extended Magazine | magazine | magazine holds 1.5 times as many (rounded) |
| Drum Magazine | magazine | magazine holds twice as many |
| Scope | sight | while aiming, see 4 times further in that direction |
| Long Scope | sight | while aiming, see 8 times further in that direction |
| Silencer | muzzle | shots heard only a fifth as far away |

- Taking out a bigger magazine moves any rounds that no longer fit into the backpack. Taking out an Upgrade needs room in the backpack for it.
- The sniper rifle's 6 times scope is built in. A fitted scope only helps if it's stronger. How scopes extend sight is in [vision.md](vision.md).

### Resupply Packs

A Ground Player can use a Resupply Pack from their backpack. It heals them (up to their most health), fills the magazine of the gun in their hands for free, and adds two magazines' worth of spare ammunition for that gun, as much as fits in the backpack.

### Noise

Every shot from a player's gun, a turret or an armed Drone makes a noise where it was fired. Players within hearing distance are told about it; players further away are not, so sound can't reveal the whole city. A silenced gun's noise carries only a fifth as far.

## Numbers

All from [items.ts](../../src/sim/content/items.ts), placeholders.

| Gun | Damage | Shots/s | Spread | Range | Magazine | Reload | Slots |
|---|---|---|---|---|---|---|---|
| Pistol | 15 | 4 | 1° | 60 m | 12 | 1.5 s | magazine, muzzle |
| Assault Rifle | 20 | 10 | 1.5° | 120 m | 30 | 2 s | magazine, sight, muzzle |
| Shotgun | 12 × 8 pellets | 1.2 | 5° | 30 m | 6 | 3 s | magazine |
| Sniper Rifle | 120 | 0.7 | 0° | 250 m | 5 | 3 s | magazine, muzzle |
| Rocket Launcher | 150, 5 m splash | 1 | 0° | 200 m | 1 | 3 s | sight |

From [balance.ts](../../src/sim/content/balance.ts): hearing distance 100 m, rocket speed 40 m/s, Resupply Pack heals 100 and gives 2 magazines, `friendlyFire` off. Turret guns are in [truck.md](truck.md).

## Not built yet

- Enemies firing back, and enemies hearing noise (pass 5).
- No lag compensation for shooting until playtests show it's needed (HANDOFF.md).
- Drawing shots, the ammunition counter and sound (pass 6).

## Where it lives

- [combat.ts](../../src/sim/systems/combat.ts): firing, spread, rockets, explosions, turrets and who can hurt whom.
- [gear.ts](../../src/sim/systems/gear.ts): Upgrades, a gun's numbers with Upgrades counted in, and reloading.
- [aim.ts](../../src/sim/systems/aim.ts): what's on the line a shot travels along.
- [players.ts](../../src/sim/systems/players.ts): Resupply Packs.
- [items.ts](../../src/sim/content/items.ts): the guns and Upgrades.

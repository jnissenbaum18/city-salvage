// Numbers for the rules themselves. "Settled" ones came from the user; the rest are placeholders.

import { seconds } from '../basics.ts'

export const BALANCE = {
  // Match
  maxPlayers: 5, // settled
  startingRobots: 5, // settled
  launchCountdown: seconds(3 * 60), // settled
  hullCost: { metalIngots: 500, rareMetals: 50 },
  hullBuildTime: seconds(60),
  freeRobotDelay: seconds(30), // after losing every Robot with no way to make another

  // Matchmaking
  fillWait: seconds(30), // how long a party that isn't full waits for others

  // Players
  playerHp: 100,
  walkSpeed: 5, // m/s
  sprintTimes: 1.6, // how much faster sprinting is than walking
  jumpSpeed: 5.5,
  gravity: 15,
  backpackCapacity: 40,
  startingBullets: 36, // spare ones, with the pistol you start and respawn with
  resupplyPack: { health: 100, magazines: 2 }, // also fills the gun in your hands; the magazines are spare ones for it
  friendlyFire: false, // true would let the team's own shots and explosions hurt it
  corpseLifetime: seconds(5 * 60), // settled
  // At zero health you go Downed: on the ground, unable to do anything, losing `health` over `bleedSeconds` until you
  // die. A teammate who stays beside you for `reviveSeconds` gets you back up with `revivedHealth` of your health.
  downed: { health: 50, bleedSeconds: 30, reviveSeconds: 4, revivedHealth: 0.3 },
  reach: 3, // how close you must be to use something, metres
  pingLifetime: seconds(15),
  pingsEach: 3, // a new Ping replaces your oldest
  pingRange: 300,

  // Truck
  truckHp: 5000,
  truckTopSpeed: 14, // m/s
  truckAcceleration: 5,
  truckCoastBraking: 3, // "slowly comes to a stop"
  truckTurnRate: 1, // radians a second
  repairKitHeals: { truck: 500, module: 250 },

  // Seeing and hearing
  visionRadius: { player: 60, truck: 40 }, // each Unit's is in units.ts
  hearing: 100, // how far away a gun without a silencer can be heard
  rocketSpeed: 40, // m/s, for the Rocket Launcher
} as const

/** The Truck's Standing Orders, for when nobody is in the Cab (systems/autopilot.ts). The Truck itself is no weaker: only its choices are simple. */
export const AUTOPILOT = {
  parkWithin: 20, // how close to Wreckage it parks, metres
  gatherRange: 150, // the furthest Wreckage it drives to
  secureRadius: 40, // on Hold, how close an enemy must come before idle armed Drones go after it
} as const

/** How big things are when they bump into walls. */
export const SHAPES = {
  player: { radius: 0.4, height: 1.8 },
  stranded: { radius: 0.5, height: 2.2 }, // as they're hit: a bigger target than a player, to make them easier to shoot
  robot: { radius: 0.5, height: 1.2 }, // Drones too
  downed: { radius: 0.5, height: 0.5 }, // lying on the ground
  barricade: { radius: 1, height: 1.2 },
  sentry: { radius: 0.5, height: 1.2 },
  fallingWreckage: { radius: 3, height: 3 },
} as const

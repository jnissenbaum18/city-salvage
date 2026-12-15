// The Stranded: crews who landed before the team and lost their Truck. They're the game's enemy.
// They wear the same Suits and carry the same guns as players, and still have a few Drones and Robots left from their
// Trucks, but they can't build more. Mostly they keep to themselves. All numbers are placeholders until playtesting.

import { seconds } from '../basics.ts'

/**
 * Each Stranded human has one role.
 *   gun        what they carry, with `ammo` spare rounds for it
 *   suit       the Suit Upgrades they wear
 *   keepAt     the distance they like to fight from. They close in if further, and back off if much closer
 *   holds      stays at its post in a fight instead of moving up (the Marksman)
 *   sight      how far they see
 *   aimError   extra degrees their shots can go off, on top of the gun's own spread. Twice as much while moving
 *   revives    seconds to bring a Downed Crew member back up
 *   builds     puts up Barricades and Sentries, and repairs the Crew's machines (the Engineer)
 */
export const ROLES = {
  rifleman: { name: 'Rifleman', hp: 100, gun: 'assaultRifle', ammo: 240, suit: ['lightPlating'],            keepAt: 25,  holds: false, sight: 60,  aimError: 2.5, revives: 6,   builds: false },
  marksman: { name: 'Marksman', hp: 90,  gun: 'sniperRifle',  ammo: 30,  suit: ['lightPlating', 'sensors'], keepAt: 120, holds: true,  sight: 150, aimError: 0.6, revives: 6,   builds: false },
  heavy:    { name: 'Heavy',    hp: 150, gun: 'chaingun',     ammo: 480, suit: ['heavyPlating', 'servos'],  keepAt: 15,  holds: false, sight: 60,  aimError: 2,   revives: 6,   builds: false },
  engineer: { name: 'Engineer', hp: 90,  gun: 'shotgun',      ammo: 48,  suit: ['lightPlating'],            keepAt: 35,  holds: false, sight: 60,  aimError: 3,   revives: 2.5, builds: true },
} as const

/**
 * The kinds of Crew, one per Crash Site. Members are listed most important first: a smaller team meets fewer of
 * them (team-size.ts), and the ones at the end of the list are left out first.
 *   machines   Drones and Robots left from their Truck. Robots strip Wreckage into the Stash; Drones fly with the Crew
 *   stash      what's in the Stash at the start
 */
export const CREWS = {
  garrison:   { members: ['marksman', 'heavy', 'engineer', 'rifleman', 'rifleman'], machines: ['scoutDrone', 'robot'],                stash: [{ item: 'metalIngots', count: 120 }, { item: 'rareMetals', count: 20 }] },
  scavengers: { members: ['rifleman', 'engineer', 'rifleman'],                       machines: ['robot', 'robot', 'combatDrone'],      stash: [{ item: 'metalIngots', count: 80 },  { item: 'rareMetals', count: 8 }] },
  warband:    { members: ['heavy', 'rifleman', 'engineer', 'rifleman', 'heavy'],     machines: ['scoutDrone', 'combatDrone', 'gunship'], stash: [{ item: 'metalIngots', count: 150 }, { item: 'rareMetals', count: 30 }] },
} as const

export const STRANDED = {
  // Keeping to themselves
  engageRange: 35, // a calm Crew leaves the team alone further away than this
  territory: 40, // around the Crash Site: what the Crew guards, and where it picks things up
  lootRange: 15, // a calm Stranded also picks up things this close to itself
  scavengeRange: 90, // how far from the Crash Site its Robots go for Wreckage
  truckProvokes: { base: 25, perSize: 15 }, // a Truck this close to a Crash Site provokes the Crew: the bigger, the further
  // Once provoked
  provokedFor: seconds(60), // after the last sight of the team, the Crew calms down again
  searchFor: seconds(20), // how long they look around where the team was last seen before going home
  reaction: seconds(0.6), // from first seeing someone to the first shot
  retreatBelow: 0.3, // share of health below which a Stranded falls back to the others
  endgameRange: 100, // Crews this close to the Deployed Truck hear the Rocket being built, and come for it
  // The Engineer
  barricade: { hp: 300, buildSeconds: 3, every: seconds(30) },
  sentry: { hp: 200, damage: 6, range: 35, shotsPerSecond: 4, ammo: 300, buildSeconds: 5, most: 2 },
  repairs: 15, // health a second, for the Crew's machines, Sentries and Barricades
  // Drops
  upgradeDrop: 0.5, // the chance each Suit Upgrade survives onto the Corpse
  shoutEvery: seconds(4), // the least time before one Stranded shouts the same thing again
} as const

/** What a Stranded shouts, so players can hear what they're doing. The client turns these into voice lines. */
export type Shout =
  | 'contact' // saw the team
  | 'truckSpotted'
  | 'heardSomething'
  | 'lostThem'
  | 'reloading'
  | 'manDown'
  | 'reviving'
  | 'buildingCover'
  | 'fallingBack'
  | 'forTheRocket' // the endgame

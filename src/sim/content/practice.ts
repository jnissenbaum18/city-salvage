// Only for testing: what the real server adds to every match unless started with PRACTICE=0. Scenarios never have it.

import type { ROLES } from './stranded.ts'

/** Lone Stranded that stand still around the Truck at the start, metres east (x) and north (z) of it. They never fight back. */
export const PRACTICE_TARGETS: { role: keyof typeof ROLES; x: number; z: number }[] = [
  { role: 'rifleman', x: 0, z: 14 },
  { role: 'heavy', x: 8, z: 18 },
  { role: 'marksman', x: -8, z: 18 },
  { role: 'engineer', x: 14, z: 4 },
  { role: 'rifleman', x: -14, z: 4 },
]

/**
 * Guns every player is given on top of the usual pistol, each time they spawn, so they're in slots 2 and 3.
 * Each comes loaded, with this much spare ammunition.
 */
export const PRACTICE_KIT: { gun: 'assaultRifle' | 'rocketLauncher'; spare: number }[] = [
  { gun: 'assaultRifle', spare: 120 }, // bullets, shared with the pistol
  { gun: 'rocketLauncher', spare: 6 }, // rockets
]

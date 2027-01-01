// Who guards each kind of Camp, and each crossing.

import type { BodyKind } from './kinds.ts'
import type { CampKind } from './map.ts'

export const CAMPS: Readonly<Record<CampKind, readonly BodyKind[]>> = {
  beasts3: ['beast', 'beast', 'beast'],
  beasts2: ['beast', 'beast'],
  brute: ['brute', 'beast'],
}

/**
 * With Roles, on a map with crossings (Peter, 31 Dec): a cleared Camp stays cleared, and those further out are tougher and pay more. That all
 * begins `from` this many tiles from the nearer Core and is whole at `to`. Each is times what a Camp's monster has or pays, near and far.
 */
export const OWN_CAMPS = {
  from: 45,
  to: 100,
  health: { near: 1, far: 1.25 },
  damage: { near: 1, far: 1.15 },
  xp: { near: 1.6, far: 3 },
}

/** The flag where one was cleared, or a crossing opened. Distances are in pixels and times in seconds. */
export const FLAGS = {
  /** Its owner sees this far from it. */
  sight: 380,
  /** A Champion or army Unit this near is at it, */
  reach: 110,
  /** and takes it in this long, with nobody of its owner's there. */
  takes: 5,
  /** The owner is told no more often than this. */
  warnEvery: 15,
  /** A Hero that recalls to one comes out this far from it, toward home. */
  comesOut: 60,
}

/** Whoever holds a crossing. A Hero alone beats them at about Level 6 or 7 (TUNING.gates). */
export const GATE_GUARDS: readonly BodyKind[] = ['brute', 'beast', 'beast']

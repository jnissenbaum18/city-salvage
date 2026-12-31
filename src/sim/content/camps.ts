// Who guards each kind of Camp, and each crossing.

import type { BodyKind } from './kinds.ts'
import type { CampKind } from './map.ts'

export const CAMPS: Readonly<Record<CampKind, readonly BodyKind[]>> = {
  beasts3: ['beast', 'beast', 'beast'],
  beasts2: ['beast', 'beast'],
  brute: ['brute', 'beast'],
}

/** Whoever holds a crossing. A Hero alone beats them at about Level 6 or 7 (TUNING.gates). */
export const GATE_GUARDS: readonly BodyKind[] = ['brute', 'beast', 'beast']

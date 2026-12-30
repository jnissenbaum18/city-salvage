// Who guards each kind of Camp.

import type { BodyKind } from './kinds.ts'
import type { CampKind } from './map.ts'

export const CAMPS: Readonly<Record<CampKind, readonly BodyKind[]>> = {
  beasts3: ['beast', 'beast', 'beast'],
  beasts2: ['beast', 'beast'],
  brute: ['brute', 'beast'],
}

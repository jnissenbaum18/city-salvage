// Finds: crates that lie about the map for any Champion to take. Every number of them is in this file.

import type { Good } from './items.ts'

/** What one holds: goods for the whole Team, or a short boost for whoever takes it. */
export type FindHolds = Good | 'boost'

export const FINDS = {
  /** A Champion has to stand still on it for this long, in seconds. */
  grab: 1,
  /** And with its middle this near the find's. */
  reach: 30,
  /** On each side as a match begins. */
  eachSide: 3,
  /** Then one more on each side, at the same moment, every so many seconds. */
  every: 180,
  /** While this many lie on the map, no more come. The big one isn't counted. */
  most: 10,
  /** Instead, on a map of at least this many tiles. */
  onBigMaps: { tiles: 20_000, eachSide: 4, most: 14 },
  amount: 15,
  goods: { early: ['planks', 'iron'], late: ['steel', 'weapons'] },
  /** What comes from then on is of the late kinds, in seconds. */
  lateAfter: 600,
  /** One pair in this many is a boost instead. */
  boostOneIn: 6,
  boost: { heals: 1 / 3, faster: 1.25, lasts: 20 },
  big: {
    every: 360,
    /** Both Teams are told where, this long before. */
    warning: 30,
    times: 3,
    /** From the middle, on the line as far from one Core as from the other: clear of the big monster. */
    aside: 480,
  },
  /** Where one may lie, in pixels from other things. */
  places: { fromCores: 900, fromCamps: 300, fromMiddle: 420, fromEdge: 120, apart: 320 },
} as const satisfies {
  goods: Record<'early' | 'late', readonly Good[]>
  [rule: string]: unknown
}

export const FIND_HOLDS: readonly FindHolds[] = [...FINDS.goods.early, ...FINDS.goods.late, 'boost']

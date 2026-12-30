// Waves: neutral monsters that set out for both bases at set times. All of these numbers are provisional.
// Distances are pixels and times are seconds.

import type { BodyKind } from './kinds.ts'

type Growing = { kind: BodyKind; first: number; each: number; most: number }

export const WAVES = {
  first: 240,
  every: 240,
  /** Both Teams are told this long before one sets out, and shown where from until this long after. */
  warning: 30,
  shownFor: 25,

  /** How many of each kind a Team gets: in the first wave, more in each one after, and never more than. */
  monsters: [
    { kind: 'brute', first: 1, each: 1, most: 8 },
    { kind: 'beast', first: 3, each: 2, most: 16 },
  ] satisfies Growing[] as readonly Growing[],
  /** For each Player past the first in the bigger Team, a wave grows by this much more. The first is the same for everyone. */
  forEachTeammate: 0.5,

  /**
   * Where they set out: this far ahead of the Core, this far in from the map's edge, and by turns at one side of the
   * map and the other. As the Team faces, so that both Teams' are the same turned round.
   */
  from: { ahead: 960, edge: 60, sides: [-1, 1] },
  /** They stand in rows as they set out. */
  rows: { across: 6, spacing: 38 },

  /** They turn on people and Units this near, */
  notice: 150,
  /** on buildings this near that they can walk straight to, when there are none, */
  noticeBuildings: 130,
  /** and on whoever hit them, if it's this near. */
  hitBack: 330,
  hitWithin: 2,
  /**
   * They follow no further than this from where they turned aside, then go on their way for this long before they'll
   * turn again: long enough that they always come nearer. */
  leash: 300,
  leashRest: 5,
} as const

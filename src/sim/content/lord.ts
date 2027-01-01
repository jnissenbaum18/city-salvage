// The monster lord, who owns the land both Teams crashed in (Peter, 31 Dec): the minions he sends, his little boss, and himself. Only in matches
// with Roles on a map with crossings: every other match keeps its waves and its big monster (waves.ts, tuning.ts).
// All of these numbers are provisional. Times are seconds, and distances pixels, but on the map tiles.

import type { BodyKind } from './kinds.ts'

export const LORD = {
  /** Steady and weak, out of each Team's Lair: something for a Hero to level on, until the lord comes himself. */
  minions: {
    first: 60, every: 30, count: 4,
    /** No more set out for a base while this many are on their way to it. */
    atOnce: 16,
    spacing: 30,
    /** In this long their health grows by as much as it began with. Their damage grows as every monster's does. */
    growOver: 900,
  },

  /** Once, in the land between the rivers. It leaves when the lord comes. */
  little: {
    at: 480, warning: 60,
    /** For each Player past the first in the bigger Team, this much more health. */
    forEachTeammate: 0.7,
    /** What each Player of the Team that kills it gets, as a share of what the big monster gives at first. */
    share: 0.35,
  },

  /** He's the big monster, by its rules (tuning.ts), but he keeps his own time and place, and beating him gives more. */
  lord: {
    /** This long after his little boss falls, or at `latest` whether or not it has. */
    after: 300, latest: 1080, warning: 60, back: 360,
    /** Damage to everyone, and on top of that to buildings. */
    buff: { seconds: 180, times: 1.4 },
    breaking: { seconds: 180, times: 1.43 },
  },

  /** How many tiles a Lair takes up, to click on and where nothing is built. It's no wall: anyone may walk there. */
  lairAcross: 7,

  /** Where the map puts them, in tiles. */
  places: {
    /** On a Team's own side of its line: out of the way, so that it has to be found. `walk` is how far its minions have to go. */
    lair: { walk: { from: 48, to: 85 }, fromCore: 42, fromCrossings: 16, fromCamps: 6, room: 4 },
    /** As far for both Teams to walk to, within `walkApart`, and as the crow flies within `apart`. Out of sight of the crossings, and away from the middle, where finds land. */
    spot: { walkApart: 4, apart: 14, fromMiddle: 20, fromCrossings: 18, fromCamps: 8, betweenThem: 30, room: 3 },
  },
} as const

/** What comes out of a Lair every half minute. */
export const MINION: BodyKind = 'minion'

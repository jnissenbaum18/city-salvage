// What the generator makes. Only it reads this: everything else takes sizes from the GameMap it's given.
// The shape of every map, in two sizes. Written for the first Team: everything is turned around for the second, so it's always fair.
// Positions and sizes are in tiles. All of it is provisional: change a size here, and nowhere else.

import type { Area, Point } from '../basics.ts'

export type NodeKind = 'gold' | 'rock' | 'forest' | 'iron' | 'coal'
export type CampKind = 'beasts2' | 'beasts3' | 'brute'
type Piece = Area & { kind: NodeKind }
/** A Node somewhere this far from the Core. On a map with rivers, `beyond` is on the far side of its Team's own, and the rest is on the near side. */
type Ring = { kind: NodeKind; w: number; h: number; from: number; to: number; beyond?: true }
type Between = { from: number; to: number }
type Count = { fewest: number; most: number }

/** Mountains and rivers (map/relief.ts). Everything is in tiles, or a share of the map. */
export type ReliefPlan = {
  /** The line between a Team's home and the middle, from the top of the map to the bottom: how far across, how much it leans, and how far it winds how often. */
  line: { across: Between; lean: Between; winds: number; every: number }
  /** Half as wide as the river is. */
  river: Between
  /** On some maps a range takes one end of the line. This much of it, and half as thick as this. It ends this far from any crossing. */
  range: { chance: number; share: Between; thick: Between; clear: number }
  /** The ways through each line: how many, how wide along it, how much their places differ, and how far they stay from the map's edges. */
  crossings: { count: Count; wide: Between; spread: number; fromEdge: number }
  /** Ranges that stand by themselves on each half, this many of them beyond the line and this many at home. `apart` is the open ground there always is round one. */
  ridges: { beyond: Count; atHome: Count; long: Between; thick: Between; turn: number; apart: number; fromEdge: number; fromCore: number; fromMiddle: number; fromCrossings: number; tries: number }
  /** A map with more open ground than this that nobody can get to is thrown away. */
  pocket: number
  /** What's put on the map stays this far from the middle of a crossing, */
  clearOfCrossings: number
  /** but for one contested Node a side, which lies this far beyond one. */
  guardedBy: Between
}

export type MapPlan = {
  width: number
  height: number
  tile: number
  core: Area
  home: Area
  flipAround: number
  homeGold: readonly Point[]
  homeForest: readonly Area[]
  found: readonly Ring[]
  contested: readonly (readonly Piece[])[]
  expansion: { from: number; to: number; miniCoreFrom: number; miniCoreTo: number; miniCoreNearest: number; miniCoreFurthest: number }
  outer: readonly Ring[]
  extra: readonly Ring[]
  camps: readonly CampKind[]
  moreCamps: readonly CampKind[]
  campFromCore: number
  campsNeeded: number
  rockCount: { fewest: number; most: number; needed: number }
  rockShapes: readonly { w: number; h: number }[]
  furthestX: number
  miniCoreFurthestX: number
  middleClear: number
  edge: number
  lane: number
  campRoom: number
  ownSide: number
  emptiestOf: number
  foundEmptiestOf: number
  /** Without it a map is flat, and its contested Nodes are one of the sets in `contested`. */
  relief: ReliefPlan | null
  /** With it they're somewhere this far from the middle, and the first of them just beyond a crossing. */
  contestedRings: readonly Ring[]
}

/** For Teams of up to two. */
export const MAP: MapPlan = {
  width: 96,
  height: 60,
  tile: 40,

  core: { x: 14, y: 38, w: 4, h: 4 },
  /** Kept free of random pieces: room to build at home. */
  home: { x: 0, y: 27, w: 31, h: 26 },
  /** Home may be flipped top to bottom around the Core: y becomes this minus y and the height. */
  flipAround: 80,
  /** One vein, all of it, and one forest are in sight from the start, 6 to 8 tiles from the Core: near enough to reach, with room to build between. */
  homeGold: [{ x: 5, y: 33 }, { x: 8, y: 29 }, { x: 5, y: 31 }, { x: 10, y: 49 }, { x: 7, y: 48 }, { x: 11, y: 50 }],
  homeForest: [{ x: 24, y: 48, w: 4, h: 3 }, { x: 26, y: 33, w: 4, h: 3 }],
  /** The rest has to be found: just out of the Core's sight, somewhere else each match, and in reach of a Mini-Core at the most (Peter, 30 Dec). */
  found: [
    { kind: 'rock', w: 4, h: 3, from: 17, to: 21.6 },
    { kind: 'gold', w: 2, h: 2, from: 16, to: 21.6 },
    { kind: 'iron', w: 4, h: 3, from: 17, to: 21.6 },
    { kind: 'coal', w: 4, h: 3, from: 17, to: 21.6 },
  ],

  /** One of these sets of Contested nodes is picked for each map. */
  contested: [
    [{ kind: 'gold', x: 47, y: 20, w: 2, h: 2 }, { kind: 'forest', x: 39, y: 22, w: 5, h: 4 }, { kind: 'rock', x: 40, y: 33, w: 4, h: 3 }],
    [{ kind: 'gold', x: 39, y: 29, w: 2, h: 2 }, { kind: 'forest', x: 46, y: 17, w: 5, h: 4 }, { kind: 'rock', x: 38, y: 39, w: 4, h: 3 }],
    [{ kind: 'gold', x: 44, y: 22, w: 2, h: 2 }, { kind: 'forest', x: 37, y: 28, w: 5, h: 4 }, { kind: 'rock', x: 46, y: 41, w: 4, h: 3 }],
  ],

  /** A gold vein to expand to, with room for a Mini-Core that reaches it from inside the first build area. */
  expansion: { from: 19, to: 21.6, miniCoreFrom: 11, miniCoreTo: 14.9, miniCoreNearest: 3, miniCoreFurthest: 7.2 },

  /** Every map has these, this many tiles from the Core. */
  outer: [
    { kind: 'gold', w: 2, h: 2, from: 25, to: 34 },
    { kind: 'rock', w: 4, h: 3, from: 19, to: 31 },
    { kind: 'forest', w: 4, h: 3, from: 19, to: 31 },
  ],
  /** More to expand to, where they fit. */
  extra: [
    { kind: 'gold', w: 2, h: 2, from: 28, to: 40 },
    { kind: 'rock', w: 4, h: 3, from: 22, to: 38 },
    { kind: 'forest', w: 5, h: 4, from: 20, to: 38 },
    { kind: 'forest', w: 4, h: 3, from: 26, to: 40 },
    { kind: 'iron', w: 4, h: 3, from: 19, to: 38 },
    { kind: 'coal', w: 4, h: 3, from: 19, to: 38 },
    { kind: 'forest', w: 5, h: 4, from: 24, to: 46 },
    { kind: 'rock', w: 4, h: 3, from: 24, to: 46 },
  ],

  /** Every map has these on each side. */
  camps: ['beasts3', 'beasts3', 'beasts2', 'beasts2', 'brute'],
  /** And these where they fit, so that there's always something to hunt. */
  moreCamps: ['beasts3', 'brute', 'beasts3', 'beasts2'],
  campFromCore: 18.5,
  /** A side. A map without room for this many is thrown away. */
  campsNeeded: 8,

  rockCount: { fewest: 5, most: 9, needed: 4 },
  rockShapes: [{ w: 3, h: 5 }, { w: 2, h: 4 }, { w: 6, h: 2 }, { w: 2, h: 3 }, { w: 3, h: 3 }, { w: 4, h: 2 }],

  /** Random pieces start no further across than this, and the expansion's Mini-Core than this. */
  furthestX: 52,
  miniCoreFurthestX: 38,

  /** Random pieces stay this far from the middle, where the Big monster will be, */
  middleClear: 7,
  /** this far from the map's edge, */
  edge: 3,
  /** this far from each other and from everything else: nothing walks through any of it, and an army has to get by in its rows, */
  lane: 3,
  /** but a Camp, which is open ground itself, only this far. */
  campRoom: 2,
  /** and at least this much nearer their own Core than the other. */
  ownSide: 3,
  /** Each goes in the emptiest of this many places found for it. More spreads them out more evenly. */
  emptiestOf: 8,
  /** Fewer for what's found near home, or it would be in the same few places every match. */
  foundEmptiestOf: 4,
  relief: null,
  contestedRings: [],
}

/** Everything at home is where it is on the other map, this much further from the corner. */
const HOME = { x: 6, y: 58 }
const movedBy = (by: Point) => <T extends Point>(at: T): T => ({ ...at, x: at.x + by.x, y: at.y + by.y })
const inward = movedBy(HOME)

/** Matches get the bigger map once the bigger Team has this many Players. */
export const BIG_FROM = 3

/**
 * Two and a half times as long each way as the usual one, so that crossing it takes time and an army can't be everywhere (Peter, 31 Dec). A line of
 * river and mountains in front of each home, open at two or three crossings, makes some places worth holding. Keep it 8 by 5, as the minimap is.
 */
export const BIG_MAP: MapPlan = {
  ...MAP,
  width: 240,
  height: 150,

  core: inward(MAP.core),
  // to the edge, as on the other map
  home: { x: 0, y: MAP.home.y + HOME.y, w: MAP.home.w + HOME.x, h: MAP.home.h },
  flipAround: MAP.flipAround + 2 * HOME.y,
  homeGold: MAP.homeGold.map(inward),
  homeForest: MAP.homeForest.map(inward),

  relief: {
    line: { across: { from: 0.29, to: 0.35 }, lean: { from: -0.02, to: 0.16 }, winds: 9, every: 17 },
    river: { from: 2.1, to: 3.3 },
    range: { chance: 0.65, share: { from: 0.28, to: 0.42 }, thick: { from: 3.2, to: 5.2 }, clear: 11 },
    crossings: { count: { fewest: 2, most: 3 }, wide: { from: 6, to: 7 }, spread: 0.6, fromEdge: 12 },
    ridges: {
      beyond: { fewest: 2, most: 3 }, atHome: { fewest: 1, most: 2 }, long: { from: 20, to: 36 }, thick: { from: 3.2, to: 5.4 }, turn: 1.6, apart: 6,
      fromEdge: 6, fromCore: 32, fromMiddle: 11, fromCrossings: 9, tries: 160,
    },
    pocket: 30,
    clearOfCrossings: 8,
    guardedBy: { from: 8, to: 17 },
  },
  contested: [[]],
  // the best of it: twice the size, so there's room for twice as many to dig
  contestedRings: [
    { kind: 'gold', w: 4, h: 2, from: 0, to: 75 },
    { kind: 'gold', w: 4, h: 2, from: 11, to: 32 },
    { kind: 'forest', w: 6, h: 4, from: 9, to: 36 },
    { kind: 'rock', w: 5, h: 4, from: 9, to: 40 },
  ],

  // a little of everything on the near side
  outer: [
    { kind: 'gold', w: 2, h: 2, from: 25, to: 38 },
    { kind: 'rock', w: 4, h: 3, from: 19, to: 34 },
    { kind: 'forest', w: 4, h: 3, from: 19, to: 34 },
    { kind: 'iron', w: 4, h: 3, from: 24, to: 60 },
    { kind: 'coal', w: 4, h: 3, from: 24, to: 60 },
    // and richer beyond the river
    { kind: 'gold', w: 4, h: 2, from: 45, to: 130, beyond: true },
    { kind: 'iron', w: 6, h: 4, from: 45, to: 130, beyond: true },
    { kind: 'coal', w: 6, h: 4, from: 45, to: 130, beyond: true },
  ],
  extra: [
    { kind: 'gold', w: 2, h: 2, from: 38, to: 90 },
    { kind: 'forest', w: 5, h: 4, from: 30, to: 90 },
    { kind: 'forest', w: 4, h: 3, from: 40, to: 100 },
    { kind: 'rock', w: 4, h: 3, from: 38, to: 100 },
    { kind: 'gold', w: 4, h: 2, from: 45, to: 130, beyond: true },
    { kind: 'rock', w: 6, h: 4, from: 45, to: 130, beyond: true },
    { kind: 'forest', w: 6, h: 5, from: 45, to: 130, beyond: true },
    { kind: 'forest', w: 6, h: 4, from: 45, to: 130, beyond: true },
    { kind: 'iron', w: 5, h: 4, from: 45, to: 130, beyond: true },
    { kind: 'coal', w: 5, h: 4, from: 45, to: 130, beyond: true },
  ],

  // about 1.4 times as many as on the map of 136 by 85 before it, on three times the ground: it's to be crossed as well, not only cleared
  camps: [
    'beasts3', 'beasts3', 'beasts2', 'beasts2', 'brute', 'beasts3', 'beasts3', 'beasts2', 'beasts2', 'brute', 'brute', 'beasts3',
    'beasts3', 'brute', 'beasts2', 'beasts3', 'brute',
  ],
  moreCamps: ['beasts3', 'brute', 'beasts3', 'beasts2', 'brute'],
  campsNeeded: 19,

  rockCount: { fewest: 9, most: 15, needed: 7 },

  furthestX: 134,
  miniCoreFurthestX: MAP.miniCoreFurthestX + HOME.x,
  emptiestOf: 6,
}

const OPEN_HOME = { x: 4, y: 16 }
const inOpen = movedBy(OPEN_HOME)

/** The bigger map of 30 Dec, with nothing on it to go round: for a Lobby that picks open land. Half as long again each way as the usual one, and 8 by 5. */
export const OPEN_MAP: MapPlan = {
  ...MAP,
  width: 136,
  height: 85,

  core: inOpen(MAP.core),
  // to the edge, as on the other map
  home: { x: 0, y: MAP.home.y + OPEN_HOME.y, w: MAP.home.w + OPEN_HOME.x, h: MAP.home.h },
  flipAround: MAP.flipAround + 2 * OPEN_HOME.y,
  homeGold: MAP.homeGold.map(inOpen),
  homeForest: MAP.homeForest.map(inOpen),

  // round the middle as on the other map but wider apart, and one more gold vein on each side of it, out toward the map's edge
  contested: [
    [{ kind: 'gold', x: 67, y: 29, w: 2, h: 2 }, { kind: 'forest', x: 55, y: 31, w: 5, h: 4 }, { kind: 'rock', x: 57, y: 48, w: 4, h: 3 }, { kind: 'gold', x: 72, y: 65, w: 2, h: 2 }],
    [{ kind: 'gold', x: 55, y: 41, w: 2, h: 2 }, { kind: 'forest', x: 66, y: 23, w: 5, h: 4 }, { kind: 'rock', x: 54, y: 56, w: 4, h: 3 }, { kind: 'gold', x: 74, y: 70, w: 2, h: 2 }],
    [{ kind: 'gold', x: 63, y: 30, w: 2, h: 2 }, { kind: 'forest', x: 52, y: 41, w: 5, h: 4 }, { kind: 'rock', x: 66, y: 60, w: 4, h: 3 }, { kind: 'gold', x: 61, y: 14, w: 2, h: 2 }],
  ],

  outer: [
    { kind: 'gold', w: 2, h: 2, from: 25, to: 34 },
    { kind: 'rock', w: 4, h: 3, from: 19, to: 31 },
    { kind: 'forest', w: 4, h: 3, from: 19, to: 31 },
    { kind: 'gold', w: 2, h: 2, from: 34, to: 49 },
    { kind: 'iron', w: 4, h: 3, from: 24, to: 49 },
    { kind: 'coal', w: 4, h: 3, from: 24, to: 49 },
  ],
  extra: [
    { kind: 'gold', w: 2, h: 2, from: 40, to: 60 },
    { kind: 'gold', w: 2, h: 2, from: 28, to: 60 },
    { kind: 'rock', w: 4, h: 3, from: 29, to: 60 },
    { kind: 'rock', w: 4, h: 3, from: 29, to: 60 },
    { kind: 'forest', w: 5, h: 4, from: 20, to: 44 },
    { kind: 'forest', w: 6, h: 4, from: 29, to: 60 },
    { kind: 'forest', w: 5, h: 4, from: 29, to: 60 },
    { kind: 'forest', w: 4, h: 3, from: 26, to: 60 },
    { kind: 'iron', w: 4, h: 3, from: 19, to: 60 },
    { kind: 'coal', w: 4, h: 3, from: 19, to: 60 },
  ],

  camps: ['beasts3', 'beasts3', 'beasts2', 'beasts2', 'brute', 'beasts3', 'beasts3', 'beasts2', 'beasts2', 'brute', 'brute', 'beasts3'],
  moreCamps: ['beasts3', 'brute', 'beasts3', 'beasts2'],
  campsNeeded: 14,

  rockCount: { fewest: 8, most: 14, needed: 6 },

  furthestX: 74,
  miniCoreFurthestX: MAP.miniCoreFurthestX + OPEN_HOME.x,
  emptiestOf: 6,
}

// What the generator makes. Only it reads this: everything else takes sizes from the GameMap it's given.
// The shape of every map, in two sizes. Written for the first Team: everything is turned around for the second, so it's always fair.
// Positions and sizes are in tiles. All of it is provisional: change a size here, and nowhere else.

import type { Area, Point } from '../basics.ts'

export type NodeKind = 'gold' | 'rock' | 'forest' | 'iron' | 'coal'
export type CampKind = 'beasts2' | 'beasts3' | 'brute'
type Piece = Area & { kind: NodeKind }
/** A Node somewhere this far from the Core. */
type Ring = { kind: NodeKind; w: number; h: number; from: number; to: number }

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
  expansion: { from: number; to: number; storageFrom: number; storageTo: number; storageNearest: number; storageFurthest: number }
  outer: readonly Ring[]
  extra: readonly Ring[]
  camps: readonly CampKind[]
  moreCamps: readonly CampKind[]
  campFromCore: number
  campsNeeded: number
  rockCount: { fewest: number; most: number; needed: number }
  rockShapes: readonly { w: number; h: number }[]
  furthestX: number
  storageFurthestX: number
  middleClear: number
  edge: number
  lane: number
  campRoom: number
  ownSide: number
  emptiestOf: number
  foundEmptiestOf: number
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
  /** The rest has to be found: just out of the Core's sight, somewhere else each match, and in reach of a Storage at the most (Peter, 30 Dec). */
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

  /** A gold vein to expand to, with room for a Storage that reaches it from inside the first build area. */
  expansion: { from: 19, to: 21.6, storageFrom: 11, storageTo: 14.9, storageNearest: 3, storageFurthest: 7.2 },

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

  /** Random pieces start no further across than this, and the expansion's Storage than this. */
  furthestX: 52,
  storageFurthestX: 38,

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
}

/** Everything at home is where it is on the other map, this much further from the corner. */
const HOME = { x: 4, y: 16 }
const inward = <T extends Point>(at: T): T => ({ ...at, x: at.x + HOME.x, y: at.y + HOME.y })

/** Matches get the bigger map once the bigger Team has this many Players. */
export const BIG_FROM = 3

/** Half as long again each way: room for three Roles a Team, and for a Hero to go looking. Keep it 8 by 5, as the minimap is. */
export const BIG_MAP: MapPlan = {
  ...MAP,
  width: 136,
  height: 85,

  core: inward(MAP.core),
  // to the edge, as on the other map
  home: { x: 0, y: MAP.home.y + HOME.y, w: MAP.home.w + HOME.x, h: MAP.home.h },
  flipAround: MAP.flipAround + 2 * HOME.y,
  homeGold: MAP.homeGold.map(inward),
  homeForest: MAP.homeForest.map(inward),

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
  storageFurthestX: MAP.storageFurthestX + HOME.x,
  emptiestOf: 6,
}

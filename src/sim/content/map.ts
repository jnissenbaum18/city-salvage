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
  homeGold: readonly (readonly Point[])[]
  homeRock: Area
  homeForest: Area
  homeIron: Area
  homeCoal: Area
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
}

/** For Teams of up to two. */
export const MAP: MapPlan = {
  width: 80,
  height: 50,
  tile: 40,

  core: { x: 10, y: 30, w: 4, h: 4 },
  /** Kept free of random pieces: room to build at home. */
  home: { x: 0, y: 19, w: 25, h: 26 },
  /** Home may be flipped top to bottom around the Core: y becomes this minus y and the height. */
  flipAround: 64,
  homeGold: [
    [{ x: 5, y: 26 }, { x: 7, y: 23 }, { x: 4, y: 25 }],
    [{ x: 6, y: 38 }, { x: 4, y: 37 }, { x: 10, y: 40 }],
  ],
  homeRock: { x: 17, y: 38, w: 4, h: 3 },
  homeForest: { x: 19, y: 25, w: 4, h: 3 },
  homeIron: { x: 12, y: 21, w: 4, h: 3 },
  /** Behind the Core, so that a raid has to come all the way in for it. */
  homeCoal: { x: 3, y: 31, w: 4, h: 3 },

  /** One of these sets of Contested nodes is picked for each map. */
  contested: [
    [{ kind: 'gold', x: 39, y: 15, w: 2, h: 2 }, { kind: 'forest', x: 31, y: 17, w: 5, h: 4 }, { kind: 'rock', x: 32, y: 28, w: 4, h: 3 }],
    [{ kind: 'gold', x: 31, y: 24, w: 2, h: 2 }, { kind: 'forest', x: 38, y: 12, w: 5, h: 4 }, { kind: 'rock', x: 30, y: 34, w: 4, h: 3 }],
    [{ kind: 'gold', x: 36, y: 17, w: 2, h: 2 }, { kind: 'forest', x: 29, y: 23, w: 5, h: 4 }, { kind: 'rock', x: 38, y: 36, w: 4, h: 3 }],
  ],

  /** A gold vein to expand to, with room for a Storage that reaches it from inside the first build area. */
  expansion: { from: 15, to: 17.6, storageFrom: 10.5, storageTo: 12.7, storageNearest: 3, storageFurthest: 5.9 },

  /** Every map has these, this many tiles from the Core. */
  outer: [
    { kind: 'gold', w: 2, h: 2, from: 21, to: 30 },
    { kind: 'rock', w: 4, h: 3, from: 15, to: 27 },
    { kind: 'forest', w: 4, h: 3, from: 15, to: 27 },
  ],
  /** More to expand to, where they fit. */
  extra: [
    { kind: 'gold', w: 2, h: 2, from: 24, to: 36 },
    { kind: 'rock', w: 4, h: 3, from: 18, to: 34 },
    { kind: 'forest', w: 5, h: 4, from: 16, to: 34 },
    { kind: 'forest', w: 4, h: 3, from: 22, to: 36 },
    { kind: 'iron', w: 4, h: 3, from: 15, to: 34 },
    { kind: 'coal', w: 4, h: 3, from: 15, to: 34 },
  ],

  /** Every map has these on each side. */
  camps: ['beasts3', 'beasts3', 'beasts2', 'beasts2', 'brute'],
  /** And these where they fit, so that there's always something to hunt. */
  moreCamps: ['beasts3', 'brute', 'beasts3', 'beasts2'],
  campFromCore: 14.5,
  /** A side. A map without room for this many is thrown away. */
  campsNeeded: 8,

  rockCount: { fewest: 3, most: 6, needed: 2 },
  rockShapes: [{ w: 3, h: 5 }, { w: 2, h: 4 }, { w: 6, h: 2 }, { w: 2, h: 3 }, { w: 3, h: 3 }, { w: 4, h: 2 }],

  /** Random pieces start no further across than this, and the expansion's Storage than this. */
  furthestX: 44,
  storageFurthestX: 32,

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
  emptiestOf: 1,
}

/** Everything at home is where it is on the other map, this much further from the corner. */
const HOME = { x: 4, y: 16 }
const inward = <T extends Point>(at: T): T => ({ ...at, x: at.x + HOME.x, y: at.y + HOME.y })

/** Matches get the bigger map once the bigger Team has this many Players. */
export const BIG_FROM = 3

/** Half as long again each way: room for three Roles a Team, and for a Hero to go looking. Keep it 8 by 5, as the minimap is. */
export const BIG_MAP: MapPlan = {
  ...MAP,
  width: 120,
  height: 75,

  core: inward(MAP.core),
  // to the edge, as on the other map
  home: { x: 0, y: MAP.home.y + HOME.y, w: MAP.home.w + HOME.x, h: MAP.home.h },
  flipAround: MAP.flipAround + 2 * HOME.y,
  homeGold: MAP.homeGold.map((choices) => choices.map(inward)),
  homeRock: inward(MAP.homeRock),
  homeForest: inward(MAP.homeForest),
  homeIron: inward(MAP.homeIron),
  homeCoal: inward(MAP.homeCoal),

  // round the middle as on the other map but wider apart, and one more gold vein on each side of it, out toward the map's edge
  contested: [
    [{ kind: 'gold', x: 59, y: 24, w: 2, h: 2 }, { kind: 'forest', x: 47, y: 26, w: 5, h: 4 }, { kind: 'rock', x: 49, y: 43, w: 4, h: 3 }, { kind: 'gold', x: 64, y: 60, w: 2, h: 2 }],
    [{ kind: 'gold', x: 47, y: 36, w: 2, h: 2 }, { kind: 'forest', x: 58, y: 18, w: 5, h: 4 }, { kind: 'rock', x: 46, y: 51, w: 4, h: 3 }, { kind: 'gold', x: 66, y: 65, w: 2, h: 2 }],
    [{ kind: 'gold', x: 55, y: 25, w: 2, h: 2 }, { kind: 'forest', x: 44, y: 36, w: 5, h: 4 }, { kind: 'rock', x: 58, y: 55, w: 4, h: 3 }, { kind: 'gold', x: 53, y: 9, w: 2, h: 2 }],
  ],

  outer: [
    { kind: 'gold', w: 2, h: 2, from: 21, to: 30 },
    { kind: 'rock', w: 4, h: 3, from: 15, to: 27 },
    { kind: 'forest', w: 4, h: 3, from: 15, to: 27 },
    { kind: 'gold', w: 2, h: 2, from: 30, to: 45 },
    { kind: 'iron', w: 4, h: 3, from: 20, to: 45 },
    { kind: 'coal', w: 4, h: 3, from: 20, to: 45 },
  ],
  extra: [
    { kind: 'gold', w: 2, h: 2, from: 36, to: 56 },
    { kind: 'gold', w: 2, h: 2, from: 24, to: 56 },
    { kind: 'rock', w: 4, h: 3, from: 25, to: 56 },
    { kind: 'rock', w: 4, h: 3, from: 25, to: 56 },
    { kind: 'forest', w: 5, h: 4, from: 16, to: 40 },
    { kind: 'forest', w: 6, h: 4, from: 25, to: 56 },
    { kind: 'forest', w: 5, h: 4, from: 25, to: 56 },
    { kind: 'forest', w: 4, h: 3, from: 22, to: 56 },
    { kind: 'iron', w: 4, h: 3, from: 15, to: 56 },
    { kind: 'coal', w: 4, h: 3, from: 15, to: 56 },
  ],

  camps: ['beasts3', 'beasts3', 'beasts2', 'beasts2', 'brute', 'beasts3', 'beasts3', 'beasts2', 'beasts2', 'brute', 'brute', 'beasts3'],
  moreCamps: ['beasts3', 'brute', 'beasts3', 'beasts2'],
  campsNeeded: 14,

  rockCount: { fewest: 8, most: 14, needed: 6 },

  furthestX: 66,
  storageFurthestX: MAP.storageFurthestX + HOME.x,
  emptiestOf: 6,
}

// What the generator makes. Only it reads this: everything else takes sizes from the GameMap it's given.
// The shape of every map. Written for the first Team: everything is turned around for the second, so it's always fair.
// Positions and sizes are in tiles.

import type { Area } from '../basics.ts'

export type NodeKind = 'gold' | 'rock' | 'forest' | 'iron' | 'coal'
type Piece = Area & { kind: NodeKind }

export const MAP = {
  width: 80,
  height: 50,
  tile: 40,

  core: { x: 10, y: 30, w: 4, h: 4 },
  /** Kept free of random pieces: room to build at home. */
  home: { x: 0, y: 19, w: 25, h: 26 },
  /** Home may be flipped top to bottom around the Core: y becomes this minus y and the height. */
  flipAround: 64,
  homeGold: [
    [{ x: 5, y: 26 }, { x: 8, y: 22 }, { x: 3, y: 28 }],
    [{ x: 6, y: 38 }, { x: 2, y: 36 }, { x: 10, y: 41 }],
  ],
  homeRock: { x: 17, y: 38, w: 4, h: 3 },
  homeForest: { x: 16, y: 24, w: 4, h: 3 },
  homeIron: { x: 11, y: 21, w: 4, h: 3 },
  /** Behind the Core, so that a raid has to come all the way in for it. */
  homeCoal: { x: 2, y: 31, w: 4, h: 4 },

  /** One of these sets of Contested nodes is picked for each map. */
  contested: [
    [{ kind: 'gold', x: 39, y: 15, w: 2, h: 2 }, { kind: 'forest', x: 31, y: 17, w: 5, h: 4 }, { kind: 'rock', x: 32, y: 28, w: 4, h: 3 }],
    [{ kind: 'gold', x: 31, y: 24, w: 2, h: 2 }, { kind: 'forest', x: 38, y: 12, w: 5, h: 4 }, { kind: 'rock', x: 30, y: 34, w: 4, h: 3 }],
    [{ kind: 'gold', x: 36, y: 17, w: 2, h: 2 }, { kind: 'forest', x: 29, y: 23, w: 5, h: 4 }, { kind: 'rock', x: 38, y: 36, w: 4, h: 3 }],
  ] satisfies Piece[][],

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

  rockCount: { fewest: 6, most: 9, needed: 4 },
  rockShapes: [{ w: 3, h: 5 }, { w: 2, h: 4 }, { w: 6, h: 2 }, { w: 2, h: 3 }, { w: 3, h: 3 }, { w: 4, h: 2 }],

  /** Random pieces start no further across than this, and the expansion's Storage than this. */
  furthestX: 44,
  storageFurthestX: 32,

  /** Random pieces stay this far from the middle, where the Big monster will be, */
  middleClear: 7,
  /** this far from the map's edge, */
  edge: 3,
  /** and at least this much nearer their own Core than the other. */
  ownSide: 3,
} as const

export type CampKind = (typeof MAP.camps | typeof MAP.moreCamps)[number]

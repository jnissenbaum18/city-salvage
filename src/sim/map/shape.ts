// Sizes, worked out from whatever map is given. The browser uses these too.

import type { Area, Point } from '../basics.ts'

/** A map's tiles: how many, and how big. Every GameMap is one. */
export type Grid = { width: number; height: number; tile: number }

export const worldSize = (grid: Grid): { width: number; height: number } => ({ width: grid.width * grid.tile, height: grid.height * grid.tile })

export const areaCentre = (grid: Grid, area: Area): Point => ({ x: (area.x + area.w / 2) * grid.tile, y: (area.y + area.h / 2) * grid.tile })

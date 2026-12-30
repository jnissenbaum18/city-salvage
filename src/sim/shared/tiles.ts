// Footprints, Ports and what each tile of a map is. The browser works them out the same way, of the map its Team knows.

import type { Area, Point } from '../basics.ts'
import { buildingOf, type BuildingKind } from '../content/kinds.ts'
import type { Grid } from '../map/shape.ts'
import type { GameMap, MapNode } from '../map/types.ts'

/** A whole tile, by its column and row. */
export type Tile = { x: number; y: number }

/** Right, down, left, up. */
export type Dir = 0 | 1 | 2 | 3
export const DIRS: readonly Dir[] = [0, 1, 2, 3]
const STEP_X = [1, 0, -1, 0] as const
const STEP_Y = [0, 1, 0, -1] as const

export const stepFrom = ({ x, y }: Tile, dir: Dir, far = 1): Tile => ({ x: x + STEP_X[dir] * far, y: y + STEP_Y[dir] * far })
export const opposite = (dir: Dir): Dir => ((dir + 2) % 4) as Dir
export const clockwise = (dir: Dir): Dir => ((dir + 1) % 4) as Dir
export const sameTile = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y

export const onGrid = (grid: Grid, { x, y }: Tile): boolean => x >= 0 && y >= 0 && x < grid.width && y < grid.height
export const indexOf = (grid: Grid, { x, y }: Tile): number => y * grid.width + x
export const tileUnder = (grid: Grid, { x, y }: Point): Tile => ({ x: Math.floor(x / grid.tile), y: Math.floor(y / grid.tile) })

/** A building's tiles, from its centre. */
export function areaOf(grid: Grid, kind: BuildingKind, centre: Point): Area {
  const { size } = buildingOf(kind)
  return { x: Math.round(centre.x / grid.tile - size / 2), y: Math.round(centre.y / grid.tile - size / 2), w: size, h: size }
}

/** A building's centre, from its first tile. */
export function centreOf(grid: Grid, kind: BuildingKind, first: Tile): Point {
  const { size } = buildingOf(kind)
  return { x: (first.x + size / 2) * grid.tile, y: (first.y + size / 2) * grid.tile }
}

export function tilesOf({ x, y, w, h }: Area): Tile[] {
  const tiles: Tile[] = []
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) tiles.push({ x: x + i, y: y + j })
  return tiles
}

export const hasTile = (area: Area, { x, y }: Tile): boolean => x >= area.x && y >= area.y && x < area.x + area.w && y < area.y + area.h

export type Ports = { in: Tile[]; out: Tile | null }

/**
 * The tiles outside a building where Belts have to be. Items go straight through, turned by `dir`.
 * Turned half round, the Ports are too: that's what keeps the two Teams' factories the same.
 */
export function portsOf(kind: BuildingKind, first: Tile, dir: Dir): Ports {
  const { size, makes, takes } = buildingOf(kind)
  const turnedBy = (x: number, y: number): Tile => {
    let at = { x, y }
    for (let i = 0; i < dir; i++) at = { x: size - 1 - at.y, y: at.x }
    return { x: first.x + at.x, y: first.y + at.y }
  }
  const into: Tile[] = []
  if (takes) {
    into.push(turnedBy(-1, 0))
    for (let i = 1; i < takes.items.length; i++) into.push(turnedBy(-1, i))
  }
  return { in: into, out: makes ? turnedBy(size, 0) : null }
}

export const hasPorts = (kind: BuildingKind): boolean => {
  const { makes, takes } = buildingOf(kind)
  return makes !== undefined || takes !== undefined
}

export type Survey = {
  /** What node each tile is part of. */
  node: (MapNode['kind'] | null)[]
  /** 1 where there's rock nobody can use. */
  rock: Uint8Array
}

const surveys = new WeakMap<GameMap, { rocks: Area[]; survey: Survey }>()

/** For a map put together from what has been seen of it, tile by tile. */
export function setSurvey(map: GameMap, survey: Survey): void {
  surveys.set(map, { rocks: map.rocks, survey })
}

export function surveyOf(map: GameMap): Survey {
  const known = surveys.get(map)
  if (known && known.rocks === map.rocks) return known.survey
  const node = new Array<MapNode['kind'] | null>(map.width * map.height).fill(null)
  const rock = new Uint8Array(map.width * map.height)
  for (const area of map.nodes) for (const tile of tilesOf(area)) if (onGrid(map, tile)) node[indexOf(map, tile)] = area.kind
  for (const area of map.rocks) for (const tile of tilesOf(area)) if (onGrid(map, tile)) rock[indexOf(map, tile)] = 1
  const survey = { node, rock }
  surveys.set(map, { rocks: map.rocks, survey })
  return survey
}

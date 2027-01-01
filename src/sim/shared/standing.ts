// Where a body can stand, and the nearest place to a point that it can. Rocks, mountains, rivers, thorns, Nodes and buildings are solid.

import { distance, type Area, type Point } from '../basics.ts'
import { worldSize, type Grid } from '../map/shape.ts'
import type { GameMap } from '../map/types.ts'

const SAME = 1e-6

export type Terrain = Grid & {
  /** 1 where nothing can stand, by tile index. */
  solid: Uint8Array
  /** 1 where there's nothing solid or off the map in any tile round this one, so any body can stand. */
  roomy: Uint8Array
}

export const tileCount = (grid: Grid): number => grid.width * grid.height
export const inMap = (grid: Grid, tx: number, ty: number): boolean => tx >= 0 && ty >= 0 && tx < grid.width && ty < grid.height
export const tileIndex = (grid: Grid, tx: number, ty: number): number => ty * grid.width + tx

export function tileAt(grid: Grid, { x, y }: Point): number {
  const tx = Math.min(grid.width - 1, Math.max(0, Math.floor(x / grid.tile)))
  const ty = Math.min(grid.height - 1, Math.max(0, Math.floor(y / grid.tile)))
  return tileIndex(grid, tx, ty)
}

export const tileCentre = (grid: Grid, tile: number): Point => ({
  x: ((tile % grid.width) + 0.5) * grid.tile,
  y: (Math.floor(tile / grid.width) + 0.5) * grid.tile,
})

/** `buildings` are the ones standing on it besides the Cores, whose places are part of the map. */
export function createTerrain(map: GameMap, buildings: readonly Area[] = []): Terrain {
  const solid = new Uint8Array(tileCount(map))
  for (const areas of [map.rocks, map.mountains, map.rivers, map.thorns, map.nodes, map.cores, buildings])
    for (const { x, y, w, h } of areas) {
      const [left, right] = [Math.max(0, x), Math.min(map.width, x + w)]
      if (left >= right) continue
      for (let row = Math.max(0, y); row < Math.min(map.height, y + h); row++) solid.fill(1, row * map.width + left, row * map.width + right)
    }
  return { width: map.width, height: map.height, tile: map.tile, solid, roomy: roomyTiles(map, solid) }
}

function roomyTiles(grid: Grid, solid: Uint8Array): Uint8Array {
  const { width, height } = grid
  const roomy = new Uint8Array(tileCount(grid))
  // three across first, then three of those down
  const rows = new Uint8Array(tileCount(grid))
  for (let i = 1; i < rows.length - 1; i++) rows[i] = solid[i - 1]! | solid[i]! | solid[i + 1]!
  for (let y = 1; y < height - 1; y++)
    for (let i = y * width + 1; i < (y + 1) * width - 1; i++) if (!(rows[i - width]! | rows[i]! | rows[i + width]!)) roomy[i] = 1
  return roomy
}

/** Whether a round body can be here without overlapping anything solid or leaving the map. */
export function canStand(terrain: Terrain, { x, y }: Point, radius: number): boolean {
  const { width, height, tile: size } = terrain
  // most of the map, answered at once. Straight-line checks ask this thousands of times a tick
  if (x >= 0 && y >= 0 && x < width * size && y < height * size && radius <= size && terrain.roomy[Math.floor(y / size) * width + Math.floor(x / size)]) return true
  if (x < radius || y < radius || x > width * size - radius || y > height * size - radius) return false
  for (let ty = Math.floor((y - radius) / size); ty <= Math.floor((y + radius) / size); ty++) {
    for (let tx = Math.floor((x - radius) / size); tx <= Math.floor((x + radius) / size); tx++) {
      if (!inMap(terrain, tx, ty) || !terrain.solid[tileIndex(terrain, tx, ty)]) continue
      const dx = x - Math.max(tx * size, Math.min(x, (tx + 1) * size))
      const dy = y - Math.max(ty * size, Math.min(y, (ty + 1) * size))
      if (dx * dx + dy * dy < radius * radius) return false
    }
  }
  return true
}

// Every tie is broken as seen by the walker, so that mirrored Orders give mirrored walks: one heading
// backwards across the map is worked out on the map turned half round, and turned back.
export const backwards = (from: Point, to: Point): boolean => to.x < from.x || (to.x === from.x && to.y < from.y)
const turnedOnes = new WeakMap<Terrain, Terrain>()
/** A Terrain is never changed, only made anew, so each is turned once. */
export function turnedTerrain(terrain: Terrain): Terrain {
  let turned = turnedOnes.get(terrain)
  if (!turned) turnedOnes.set(terrain, (turned = { ...terrain, solid: terrain.solid.slice().reverse(), roomy: terrain.roomy.slice().reverse() }))
  return turned
}
export const turner = (terrain: Terrain) => {
  const { width, height } = worldSize(terrain)
  return ({ x, y }: Point): Point => ({ x: width - x, y: height - y })
}

/** The nearest place to `wanted` that a body can stand. Of equally near ones, the nearest to the walker. */
export function standingSpot(terrain: Terrain, wanted: Point, radius: number, walker: Point): Point {
  if (backwards(walker, wanted)) {
    const turn = turner(terrain)
    return turn(spotForwards(turnedTerrain(terrain), turn(wanted), radius, turn(walker)))
  }
  return spotForwards(terrain, wanted, radius, walker)
}

function spotForwards(terrain: Terrain, wanted: Point, radius: number, walker: Point): Point {
  const point = {
    x: Math.min(worldSize(terrain).width - radius, Math.max(radius, wanted.x)),
    y: Math.min(worldSize(terrain).height - radius, Math.max(radius, wanted.y)),
  }
  if (canStand(terrain, point, radius)) return point
  let best = point
  let bestAway = Infinity
  let bestWalk = Infinity
  for (let tile = 0; tile < tileCount(terrain); tile++) {
    if (terrain.solid[tile]) continue
    const centre = tileCentre(terrain, tile)
    // most are too far along one axis alone, which is much cheaper to tell
    if (Math.abs(centre.x - point.x) > bestAway + SAME || Math.abs(centre.y - point.y) > bestAway + SAME) continue
    const away = distance(centre, point)
    if (away > bestAway + SAME) continue
    const walk = distance(centre, walker)
    if (away >= bestAway - SAME && walk >= bestWalk - SAME) continue
    best = centre
    bestAway = away
    bestWalk = walk
  }
  return best
}

/**
 * The nearest place to the walker right beside something, for when the side it comes from is taken up by the Node a
 * digger stands in, say. Null if there's none at all.
 */
export function spotBeside(terrain: Terrain, area: Area, radius: number, walker: Point): Point | null {
  const middle = { x: (area.x + area.w / 2) * terrain.tile, y: (area.y + area.h / 2) * terrain.tile }
  if (!backwards(walker, middle)) return besideForwards(terrain, area, radius, walker)
  const turn = turner(terrain)
  const turned = { ...area, x: terrain.width - area.x - area.w, y: terrain.height - area.y - area.h }
  const spot = besideForwards(turnedTerrain(terrain), turned, radius, turn(walker))
  return spot && turn(spot)
}

function besideForwards(terrain: Terrain, area: Area, radius: number, walker: Point): Point | null {
  let best: Point | null = null
  let bestAway = Infinity
  for (let y = area.y - 1; y <= area.y + area.h; y++) {
    for (let x = area.x - 1; x <= area.x + area.w; x++) {
      if (!inMap(terrain, x, y)) continue
      const spot = tileCentre(terrain, tileIndex(terrain, x, y))
      const away = distance(spot, walker)
      if (away >= bestAway - SAME || !canStand(terrain, spot, radius)) continue
      best = spot
      bestAway = away
    }
  }
  return best
}

const FINE = 1024 // places in a pixel

/**
 * Onto a very fine grid that is the same turned half round. Without it a rounding error in the last digit of a
 * float grows in a jostling crowd until mirrored fights come out different, and a Team is favored by arithmetic.
 */
export function snap(grid: Grid, point: Point): void {
  const { width, height } = worldSize(grid)
  point.x = width / 2 + evenly(point.x - width / 2)
  point.y = height / 2 + evenly(point.y - height / 2)
}

const evenly = (value: number): number => (Math.sign(value) * Math.round(Math.abs(value) * FINE)) / FINE

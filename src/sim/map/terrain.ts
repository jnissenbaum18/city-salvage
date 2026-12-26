// Where a body can stand. Rocks and buildings are solid. Nodes aren't: you walk through forests.

import type { Area, Point } from '../basics.ts'
import { areaCentre, worldSize, type Grid } from './shape.ts'
import type { GameMap } from './types.ts'

export { areaCentre, worldSize }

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
  for (const area of [...map.rocks, ...map.cores, ...buildings])
    for (let y = area.y; y < area.y + area.h; y++)
      for (let x = area.x; x < area.x + area.w; x++)
        if (inMap(map, x, y)) solid[tileIndex(map, x, y)] = 1
  return { width: map.width, height: map.height, tile: map.tile, solid, roomy: roomyTiles(map, solid) }
}

function roomyTiles(grid: Grid, solid: Uint8Array): Uint8Array {
  const roomy = new Uint8Array(tileCount(grid))
  for (let y = 1; y < grid.height - 1; y++) {
    for (let x = 1; x < grid.width - 1; x++) {
      let free = true
      for (let ny = y - 1; ny <= y + 1 && free; ny++)
        for (let nx = x - 1; nx <= x + 1 && free; nx++) if (solid[tileIndex(grid, nx, ny)]) free = false
      if (free) roomy[tileIndex(grid, x, y)] = 1
    }
  }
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

/** Whether every Node, Camp and the ground by both Cores can be walked to from the first Core. */
export function connected(map: GameMap, terrain: Terrain): boolean {
  const first = map.cores[0]
  if (!first) return false
  const start = tileIndex(map, first.x + first.w, first.y)
  const reached = new Uint8Array(tileCount(map))
  const todo = [start]
  reached[start] = 1
  while (todo.length) {
    const tile = todo.pop()!
    const x = tile % map.width
    const y = Math.floor(tile / map.width)
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
      if (!inMap(map, nx, ny)) continue
      const next = tileIndex(map, nx, ny)
      if (reached[next] || terrain.solid[next]) continue
      reached[next] = 1
      todo.push(next)
    }
  }
  const touched = (area: Area): boolean => {
    for (let y = area.y - 1; y <= area.y + area.h; y++)
      for (let x = area.x - 1; x <= area.x + area.w; x++)
        if (inMap(map, x, y) && reached[tileIndex(map, x, y)]) return true
    return false
  }
  return map.cores.every(touched) && map.nodes.every(touched) && map.camps.every((c) => reached[tileIndex(map, c.x, c.y)] === 1)
}

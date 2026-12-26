// Where a body can stand. Rocks and buildings are solid. Nodes aren't: you walk through forests.

import type { Area, Point } from '../basics.ts'
import { MAP, WORLD } from '../content/map.ts'
import type { GameMap } from './types.ts'

export type Terrain = {
  /** 1 where nothing can stand, by tile index. */
  solid: Uint8Array
}

export const TILES = MAP.width * MAP.height
export const inMap = (tx: number, ty: number): boolean => tx >= 0 && ty >= 0 && tx < MAP.width && ty < MAP.height
export const tileIndex = (tx: number, ty: number): number => ty * MAP.width + tx

export function tileAt({ x, y }: Point): number {
  const tx = Math.min(MAP.width - 1, Math.max(0, Math.floor(x / MAP.tile)))
  const ty = Math.min(MAP.height - 1, Math.max(0, Math.floor(y / MAP.tile)))
  return tileIndex(tx, ty)
}

export const tileCentre = (tile: number): Point => ({
  x: ((tile % MAP.width) + 0.5) * MAP.tile,
  y: (Math.floor(tile / MAP.width) + 0.5) * MAP.tile,
})

export const areaCentre = (a: Area): Point => ({ x: (a.x + a.w / 2) * MAP.tile, y: (a.y + a.h / 2) * MAP.tile })

export function createTerrain(map: GameMap): Terrain {
  const solid = new Uint8Array(TILES)
  for (const area of [...map.rocks, ...map.cores])
    for (let y = area.y; y < area.y + area.h; y++)
      for (let x = area.x; x < area.x + area.w; x++)
        if (inMap(x, y)) solid[tileIndex(x, y)] = 1
  return { solid }
}

/** Whether a round body can be here without overlapping anything solid or leaving the map. */
export function canStand(terrain: Terrain, { x, y }: Point, radius: number): boolean {
  if (x < radius || y < radius || x > WORLD.width - radius || y > WORLD.height - radius) return false
  const size = MAP.tile
  for (let ty = Math.floor((y - radius) / size); ty <= Math.floor((y + radius) / size); ty++) {
    for (let tx = Math.floor((x - radius) / size); tx <= Math.floor((x + radius) / size); tx++) {
      if (!inMap(tx, ty) || !terrain.solid[tileIndex(tx, ty)]) continue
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
  const start = tileIndex(first.x + first.w, first.y)
  const reached = new Uint8Array(TILES)
  const todo = [start]
  reached[start] = 1
  while (todo.length) {
    const tile = todo.pop()!
    const x = tile % MAP.width
    const y = Math.floor(tile / MAP.width)
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
      if (!inMap(nx, ny)) continue
      const next = tileIndex(nx, ny)
      if (reached[next] || terrain.solid[next]) continue
      reached[next] = 1
      todo.push(next)
    }
  }
  const touched = (area: Area): boolean => {
    for (let y = area.y - 1; y <= area.y + area.h; y++)
      for (let x = area.x - 1; x <= area.x + area.w; x++)
        if (inMap(x, y) && reached[tileIndex(x, y)]) return true
    return false
  }
  return map.cores.every(touched) && map.nodes.every(touched) && map.camps.every((c) => reached[tileIndex(c.x, c.y)] === 1)
}

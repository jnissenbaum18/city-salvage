// The ground of a whole map.

import type { Area } from '../basics.ts'
import { inMap, tileCount, tileIndex, type Terrain } from '../shared/standing.ts'
import type { GameMap } from './types.ts'

export { areaCentre, worldSize } from './shape.ts'
export { canStand, createTerrain, inMap, tileAt, tileCentre, tileCount, tileIndex, type Terrain } from '../shared/standing.ts'

/** Whether every bit of open ground, and so every Camp, and the edge of every Node and Core, can be walked to from the first Core. */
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
  if (reached.some((it, tile) => !it && !terrain.solid[tile])) return false
  return map.cores.every(touched) && map.nodes.every(touched) && map.camps.every((c) => reached[tileIndex(map, c.x, c.y)] === 1)
}

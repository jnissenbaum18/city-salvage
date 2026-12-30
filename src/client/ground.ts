// The ground as this Team knows it: bare at the start of a match, and what's found is painted on as it's found. Only round
// what's new, since all of it takes a quarter of a second. Whatever was there already is painted the same again, so nothing jumps.

import { worldSize } from '../sim/map/shape.ts'
import type { GameMap } from '../sim/map/types.ts'
import type { View } from '../sim/view.ts'
import { isNode } from '../sim/shared/land.ts'
import type { Terrain } from './deposits.ts'
import { paintBareLand, paintFound, type Find } from './land.ts'
import { paintBareSimpleLand, paintSimpleFound } from './land-simple.ts'
import { SLANT } from './look.ts'

/** Nothing on a tile is painted further from it than this, in map pixels. */
const REACH = 90
/** What's new is painted in blocks this many tiles wide, so that two finds far apart don't cost all between them. */
const BLOCK = 8

export function createGround(map: GameMap, simple: boolean, style: Terrain) {
  const world = worldSize(map)
  const layer = (): { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D } => {
    const canvas = document.createElement('canvas')
    canvas.width = world.width
    canvas.height = world.height * SLANT
    return { canvas, g: canvas.getContext('2d')! }
  }
  const bare = layer()
  const { canvas, g } = layer()
  ;(simple ? paintBareSimpleLand : paintBareLand)(bare.g, map)
  g.drawImage(bare.canvas, 0, 0)
  const finds = new Map<number, Find>()
  let learned: readonly number[] | null = null
  let version = 0

  function paintBlock(column: number, row: number): void {
    const size = BLOCK * map.tile
    const left = Math.max(0, column * size - REACH)
    const top = Math.max(0, Math.floor(row * size * SLANT) - REACH)
    const right = Math.min(canvas.width, (column + 1) * size + REACH)
    const bottom = Math.min(canvas.height, Math.ceil((row + 1) * size * SLANT) + REACH)
    const near = [...finds.values()].filter(({ x, y }) =>
      (x + 1) * map.tile > left - REACH && x * map.tile < right + REACH && (y + 1) * map.tile * SLANT > top - REACH && y * map.tile * SLANT < bottom + REACH)
    g.save()
    g.beginPath()
    g.rect(left, top, right - left, bottom - top)
    g.clip()
    g.drawImage(bare.canvas, left, top, right - left, bottom - top, left, top, right - left, bottom - top)
    ;(simple ? paintSimpleFound : paintFound)(g, near, map.tile, style)
    g.restore()
  }

  return {
    canvas,
    /** Goes up whenever it looks different. */
    version: (): number => version,
    learn(view: View): void {
      if (view.explored === learned) return
      learned = view.explored
      const explored = new Set(view.explored)
      const land = new Map(view.land.map((it) => [it.tile, it]))
      const blocks = new Set<number>()
      const across = Math.ceil(map.width / BLOCK)
      for (const it of view.land) {
        const old = finds.get(it.tile)
        if (old && (!isNode(it.is) || old.edges.every(Boolean))) continue
        const x = it.tile % map.width
        const y = Math.floor(it.tile / map.width)
        const endsAt = (dx: number, dy: number): boolean => {
          const beside = it.tile + dx + dy * map.width
          return isNode(it.is) && explored.has(beside) && land.get(beside)?.is !== it.is
        }
        const edges = [endsAt(1, 0), endsAt(0, 1), endsAt(-1, 0), endsAt(0, -1)]
        if (old && edges.every((edge, i) => edge === old.edges[i])) continue
        finds.set(it.tile, { ...it, x, y, edges })
        blocks.add(Math.floor(y / BLOCK) * across + Math.floor(x / BLOCK))
      }
      for (const block of blocks) paintBlock(block % across, Math.floor(block / across))
      if (blocks.size) version++
    },
  }
}

export type Ground = ReturnType<typeof createGround>

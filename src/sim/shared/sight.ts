// Mountains hide what's behind them (Peter, 31 Dec). A line from whoever looks to the middle of a tile is clear unless it comes out
// of a mountain again: the mountain itself is seen, all the way through, and the ground past it isn't.

import type { Point } from '../basics.ts'
import type { GameMap } from '../map/types.ts'
import { BARRIERS, surveyOf, type Survey, type Tile } from './tiles.ts'

const MOUNTAIN = BARRIERS.indexOf('mountain') + 1
/** Two sides of a tile crossed this near each other is its corner, which hides nothing: so it's the same from both ends, and turned half round. */
const CORNER = 1e-9

/** How many mountain tiles there are above and to the left of each corner, so that any rectangle is counted at once. */
const counts = new WeakMap<Survey, Uint32Array | null>()

function countOf(map: GameMap, survey: Survey): Uint32Array | null {
  const known = counts.get(survey)
  if (known !== undefined) return known
  const wide = map.width + 1
  const count = new Uint32Array(wide * (map.height + 1))
  for (let y = 0; y < map.height; y++)
    for (let x = 0; x < map.width; x++)
      count[(y + 1) * wide + x + 1] = count[y * wide + x + 1]! + count[(y + 1) * wide + x]! - count[y * wide + x]! + (survey.barrier[y * map.width + x] === MOUNTAIN ? 1 : 0)
  const some = count.at(-1)! > 0 ? count : null
  counts.set(survey, some)
  return some
}

/** Whether tiles can be seen from this place, or null where no mountain is near enough to matter. */
export function sightFrom(map: GameMap, from: Point, radius: number): ((tile: Tile) => boolean) | null {
  const survey = surveyOf(map)
  const count = countOf(map, survey)
  if (!count) return null
  const wide = map.width + 1
  const across = (x: number): number => Math.max(0, Math.min(map.width - 1, x))
  const down = (y: number): number => Math.max(0, Math.min(map.height - 1, y))
  const anyIn = (left: number, top: number, right: number, bottom: number): boolean => {
    const [x0, y0, x1, y1] = [across(left), down(top), across(right) + 1, down(bottom) + 1]
    return count[y1 * wide + x1]! - count[y0 * wide + x1]! - count[y1 * wide + x0]! + count[y0 * wide + x0]! > 0
  }
  const x = from.x / map.tile
  const y = from.y / map.tile
  const far = radius / map.tile
  if (!anyIn(Math.floor(x - far), Math.floor(y - far), Math.floor(x + far), Math.floor(y + far))) return null

  return (tile) => {
    const dx = tile.x + 0.5 - x
    const dy = tile.y + 0.5 - y
    // on the line between two tiles, it starts in the one it's going into
    let column = dx < 0 ? Math.ceil(x) - 1 : Math.floor(x)
    let row = dy < 0 ? Math.ceil(y) - 1 : Math.floor(y)
    if (!anyIn(Math.min(column, tile.x), Math.min(row, tile.y), Math.max(column, tile.x), Math.max(row, tile.y))) return true
    const stepX = dx < 0 ? -1 : 1
    const stepY = dy < 0 ? -1 : 1
    const eachX = dx === 0 ? Infinity : Math.abs(1 / dx)
    const eachY = dy === 0 ? Infinity : Math.abs(1 / dy)
    let nextX = dx === 0 ? Infinity : (dx < 0 ? x - column : column + 1 - x) * eachX
    let nextY = dy === 0 ? Infinity : (dy < 0 ? y - row : row + 1 - y) * eachY
    let inside = false
    // every step gets nearer, and there are no more than this
    for (let left = Math.abs(tile.x - column) + Math.abs(tile.y - row); left >= 0; left--) {
      if (column >= 0 && row >= 0 && column < map.width && row < map.height) {
        const mountain = survey.barrier[row * map.width + column] === MOUNTAIN
        if (inside && !mountain) return false
        inside = mountain
      }
      if (column === tile.x && row === tile.y) return true
      const gap = nextX - nextY
      if (gap <= CORNER) {
        column += stepX
        nextX += eachX
      }
      if (gap >= -CORNER) {
        row += stepY
        nextY += eachY
      }
    }
    return true
  }
}

/** Whether no mountain is between a place and another. */
export function clearBetween(map: GameMap, from: Point, to: Point): boolean {
  const clear = sightFrom(map, from, Math.hypot(to.x - from.x, to.y - from.y) + map.tile)
  if (clear === null) return true
  // on the line between two tiles it's on both, as in `canSeePoint`
  const [right, bottom] = [Math.floor(to.x / map.tile), Math.floor(to.y / map.tile)]
  for (let y = Math.ceil(to.y / map.tile) - 1; y <= bottom; y++) for (let x = Math.ceil(to.x / map.tile) - 1; x <= right; x++) if (clear({ x, y })) return true
  return false
}

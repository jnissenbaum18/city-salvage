// Which Belts are one line: everything an item on it could have come along, or could go on to.

import { buildingOf } from '../content/kinds.ts'
import { standingAt, type LineWorld, type Standing } from './routes.ts'
import { DIRS, indexOf, opposite, stepFrom, type Dir, type Tile } from './tiles.ts'

/** The tiles of the line through this one, or none if no Belt of the Team's, nor a piece like one, is on it. */
export function beltsThrough(world: LineWorld, tile: Tile): number[] {
  const pieceAt = (at: Tile): Standing | null => {
    const thing = standingAt(world, at)
    return thing && thing.team === world.team && buildingOf(thing.kind).flat ? thing : null
  }
  /** Whether what's on `from` would be handed that way. An Underpass hands on along either of its lanes. */
  const gives = (from: Standing, to: Standing, way: Dir): boolean => {
    if (from.kind === 'belt') return from.dir === way && !(to.kind === 'belt' && to.dir === opposite(way))
    return !(to.kind === 'belt' && to.dir === opposite(way))
  }
  const start = pieceAt(tile)
  if (!start) return []
  const found = new Set<number>()
  // two lines cross in an Underpass without being one, so each of its lanes is a place of its own
  const seen = new Set<string>()
  const next: { at: Tile; lane: number | null }[] = []
  const add = (at: Tile, kind: Standing['kind'], way: Dir): void => {
    const lane = kind === 'underpass' ? way % 2 : null
    const key = `${at.x},${at.y},${lane}`
    if (seen.has(key)) return
    seen.add(key)
    found.add(indexOf(world.map, at))
    next.push({ at, lane })
  }
  add(tile, start.kind, 0)
  if (start.kind === 'underpass') add(tile, start.kind, 1)
  for (let here = next.pop(); here; here = next.pop()) {
    const { at, lane } = here
    const piece = pieceAt(at)!
    for (const way of DIRS) {
      if (lane !== null && way % 2 !== lane) continue
      const beside = stepFrom(at, way)
      const other = pieceAt(beside)
      if (other && (gives(piece, other, way) || gives(other, piece, opposite(way)))) add(beside, other.kind, way)
    }
  }
  return [...found].sort((a, b) => a - b)
}

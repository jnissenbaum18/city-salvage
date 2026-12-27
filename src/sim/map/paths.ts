// Finding a way round rocks and buildings.

import { distance, type Point } from '../basics.ts'
import { MAP, WORLD } from '../content/map.ts'
import { canStand, inMap, TILES, tileAt, tileCentre, tileIndex, type Terrain } from './terrain.ts'

const AROUND = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]] as const
const SAME = 1e-6
const SAMPLE = 4 // pixels between checks along a straight line

/** Whether a body can walk straight from one point to the other. */
export function clearWalk(terrain: Terrain, from: Point, to: Point, radius: number): boolean {
  const steps = Math.max(1, Math.ceil(distance(from, to) / SAMPLE))
  for (let i = 1; i <= steps; i++) {
    const at = { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps }
    if (!canStand(terrain, at, radius)) return false
  }
  return true
}

// Every tie is broken as seen by the walker, so that mirrored Orders give mirrored walks: one heading
// backwards across the map is worked out on the map turned half round, and turned back.
const backwards = (from: Point, to: Point): boolean => to.x < from.x || (to.x === from.x && to.y < from.y)
const turnedPoint = ({ x, y }: Point): Point => ({ x: WORLD.width - x, y: WORLD.height - y })
const turnedTerrain = (terrain: Terrain): Terrain => ({ solid: terrain.solid.slice().reverse() })

/** The nearest place to `wanted` that a body can stand. Of equally near ones, the nearest to the walker. */
export function standingSpot(terrain: Terrain, wanted: Point, radius: number, walker: Point): Point {
  if (backwards(walker, wanted)) return turnedPoint(spotForwards(turnedTerrain(terrain), turnedPoint(wanted), radius, turnedPoint(walker)))
  return spotForwards(terrain, wanted, radius, walker)
}

function spotForwards(terrain: Terrain, wanted: Point, radius: number, walker: Point): Point {
  const point = {
    x: Math.min(WORLD.width - radius, Math.max(radius, wanted.x)),
    y: Math.min(WORLD.height - radius, Math.max(radius, wanted.y)),
  }
  if (canStand(terrain, point, radius)) return point
  let best = point
  let bestAway = Infinity
  let bestWalk = Infinity
  for (let tile = 0; tile < TILES; tile++) {
    if (terrain.solid[tile]) continue
    const centre = tileCentre(tile)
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
 * The corners to walk through, ending at `to`. If there's no way there, they end as near as it's possible to get.
 * A body must be no wider than a tile, so that every tile centre is safe to stand on.
 */
export function findPath(terrain: Terrain, from: Point, to: Point, radius: number): Point[] {
  if (backwards(from, to)) return pathForwards(turnedTerrain(terrain), turnedPoint(from), turnedPoint(to), radius).map(turnedPoint)
  return pathForwards(terrain, from, to, radius)
}

function pathForwards(terrain: Terrain, from: Point, to: Point, radius: number): Point[] {
  if (clearWalk(terrain, from, to, radius)) return [to]

  const start = tileAt(from)
  const goal = tileAt(to)
  const target = tileCentre(goal)
  const cost = new Float64Array(TILES).fill(Infinity)
  const before = new Int32Array(TILES).fill(-1)
  const settled = new Uint8Array(TILES)
  const open = createQueue()
  cost[start] = 0
  open.push(start, 0)

  let end = start
  let endAway = Infinity
  for (let tile = open.pop(); tile !== undefined; tile = open.pop()) {
    if (settled[tile]) continue
    settled[tile] = 1
    const away = distance(tileCentre(tile), target)
    if (away < endAway) { end = tile; endAway = away }
    if (tile === goal) break

    const x = tile % MAP.width
    const y = Math.floor(tile / MAP.width)
    for (const [dx, dy] of AROUND) {
      if (!inMap(x + dx, y + dy)) continue
      const next = tileIndex(x + dx, y + dy)
      if (settled[next] || terrain.solid[next]) continue
      // never cut a corner
      if (dx && dy && (terrain.solid[tileIndex(x + dx, y)] || terrain.solid[tileIndex(x, y + dy)])) continue
      const total = cost[tile]! + MAP.tile * Math.hypot(dx, dy)
      if (total >= cost[next]!) continue
      cost[next] = total
      before[next] = tile
      open.push(next, total + distance(tileCentre(next), target))
    }
  }

  const points: Point[] = []
  for (let tile = end; tile !== -1; tile = before[tile]!) points.push(tileCentre(tile))
  points.reverse()
  const last = points[points.length - 1]!
  if (end === goal && clearWalk(terrain, last, to, radius)) points.push(to)

  // keep only the corners
  const corners: Point[] = []
  let here = from
  let next = 0
  while (next < points.length) {
    let furthest = next
    for (let i = points.length - 1; i > next; i--)
      if (clearWalk(terrain, here, points[i]!, radius)) { furthest = i; break }
    here = points[furthest]!
    corners.push(here)
    next = furthest + 1
  }
  return corners
}

/** Lowest priority first. */
function createQueue() {
  const items: { value: number; priority: number }[] = []
  return {
    push(value: number, priority: number) {
      let i = items.length
      items.push({ value, priority })
      while (i > 0) {
        const parent = (i - 1) >> 1
        if (items[parent]!.priority <= priority) break
        items[i] = items[parent]!
        i = parent
      }
      items[i] = { value, priority }
    },
    pop(): number | undefined {
      const top = items[0]
      const last = items.pop()
      if (!top || !last) return undefined
      if (items.length > 0) {
        let i = 0
        for (;;) {
          let child = i * 2 + 1
          if (child >= items.length) break
          if (child + 1 < items.length && items[child + 1]!.priority < items[child]!.priority) child++
          if (items[child]!.priority >= last.priority) break
          items[i] = items[child]!
          i = child
        }
        items[i] = last
      }
      return top.value
    },
  }
}

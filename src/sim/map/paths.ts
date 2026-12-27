// Finding a way round rocks and buildings.

import { distance, type Point } from '../basics.ts'
import { canStand, inMap, tileAt, tileCentre, tileCount, tileIndex, worldSize, type Terrain } from './terrain.ts'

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
const turnedTerrain = (terrain: Terrain): Terrain => ({ ...terrain, solid: terrain.solid.slice().reverse(), roomy: terrain.roomy.slice().reverse() })
const turner = (terrain: Terrain) => {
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
 * The corners to walk through, ending at `to`. If there's no way there, they end as near as it's possible to get.
 * A body must be no wider than a tile, so that every tile centre is safe to stand on.
 */
export function findPath(terrain: Terrain, from: Point, to: Point, radius: number): Point[] {
  if (backwards(from, to)) {
    const turn = turner(terrain)
    return pathForwards(turnedTerrain(terrain), turn(from), turn(to), radius).map(turn)
  }
  return pathForwards(terrain, from, to, radius)
}

function pathForwards(terrain: Terrain, from: Point, to: Point, radius: number): Point[] {
  if (clearWalk(terrain, from, to, radius)) return [to]

  const tiles = tileCount(terrain)
  const start = tileAt(terrain, from)
  const goal = tileAt(terrain, to)
  const target = tileCentre(terrain, goal)
  const cost = new Float64Array(tiles).fill(Infinity)
  const before = new Int32Array(tiles).fill(-1)
  const settled = new Uint8Array(tiles)
  const open = createQueue()
  cost[start] = 0
  open.push(start, 0)

  let end = start
  let endAway = Infinity
  for (let tile = open.pop(); tile !== undefined; tile = open.pop()) {
    if (settled[tile]) continue
    settled[tile] = 1
    const away = distance(tileCentre(terrain, tile), target)
    if (away < endAway) { end = tile; endAway = away }
    if (tile === goal) break

    const x = tile % terrain.width
    const y = Math.floor(tile / terrain.width)
    for (const [dx, dy] of AROUND) {
      if (!inMap(terrain, x + dx, y + dy)) continue
      const next = tileIndex(terrain, x + dx, y + dy)
      if (settled[next] || terrain.solid[next]) continue
      // never cut a corner
      if (dx && dy && (terrain.solid[tileIndex(terrain, x + dx, y)] || terrain.solid[tileIndex(terrain, x, y + dy)])) continue
      const total = cost[tile]! + terrain.tile * Math.hypot(dx, dy)
      if (total >= cost[next]!) continue
      cost[next] = total
      before[next] = tile
      open.push(next, total + distance(tileCentre(terrain, next), target))
    }
  }

  const points: Point[] = []
  for (let tile = end; tile !== -1; tile = before[tile]!) points.push(tileCentre(terrain, tile))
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

export type Walker = { from: Point; to: Point; radius: number }

/**
 * Paths for one Order to many bodies: one search outward from where they're all going, which each then follows in.
 * A body alone gets findPath's own search.
 */
export function findPaths(terrain: Terrain, walkers: readonly Walker[]): Point[][] {
  const first = walkers[0]
  if (!first) return []
  if (walkers.length === 1) return [findPath(terrain, first.from, first.to, first.radius)]

  const middle = { x: 0, y: 0 }
  const goal = { x: 0, y: 0 }
  for (const { from, to } of walkers) {
    middle.x += from.x / walkers.length
    middle.y += from.y / walkers.length
    goal.x += to.x / walkers.length
    goal.y += to.y / walkers.length
  }
  if (!backwards(middle, goal)) return groupForwards(terrain, walkers)
  const turn = turner(terrain)
  const turned = walkers.map(({ from, to, radius }) => ({ from: turn(from), to: turn(to), radius }))
  return groupForwards(turnedTerrain(terrain), turned).map((path) => path.map(turn))
}

function groupForwards(terrain: Terrain, walkers: readonly Walker[]): Point[][] {
  // averaged here, after any turning: an average turned can differ from the turned average in its last bit,
  // and on the line between two tiles that bit picks the tile
  const goal = { x: 0, y: 0 }
  for (const { to } of walkers) {
    goal.x += to.x / walkers.length
    goal.y += to.y / walkers.length
  }
  let field: Field | null = null
  return walkers.map(({ from, to, radius }) => {
    if (clearWalk(terrain, from, to, radius)) return [to]
    field ??= createField(terrain, standingSpot(terrain, goal, radius, from))
    // walled off from where the others are going: it gets as near as it can by itself
    return followField(terrain, field, from, to, radius) ?? findPath(terrain, from, to, radius)
  })
}

/** The next tile toward the goal from every tile that can reach it, or -1. */
type Field = { goal: number; next: Int32Array }

/** How many searches have shared a field, so scenarios can check that a group makes one. */
export const searches = { fields: 0 }

function createField(terrain: Terrain, at: Point): Field {
  searches.fields++
  const tiles = tileCount(terrain)
  const goal = tileAt(terrain, at)
  const cost = new Float64Array(tiles).fill(Infinity)
  const next = new Int32Array(tiles).fill(-1)
  const settled = new Uint8Array(tiles)
  const open = createQueue()
  cost[goal] = 0
  open.push(goal, 0)
  for (let tile = open.pop(); tile !== undefined; tile = open.pop()) {
    if (settled[tile]) continue
    settled[tile] = 1
    const x = tile % terrain.width
    const y = Math.floor(tile / terrain.width)
    for (const [dx, dy] of AROUND) {
      if (!inMap(terrain, x + dx, y + dy)) continue
      const from = tileIndex(terrain, x + dx, y + dy)
      if (settled[from] || terrain.solid[from]) continue
      if (dx && dy && (terrain.solid[tileIndex(terrain, x + dx, y)] || terrain.solid[tileIndex(terrain, x, y + dy)])) continue
      const total = cost[tile]! + terrain.tile * (dx && dy ? Math.SQRT2 : 1)
      if (total >= cost[from]!) continue
      cost[from] = total
      next[from] = tile
      open.push(from, total)
    }
  }
  return { goal, next }
}

/** Null if the field doesn't reach. */
function followField(terrain: Terrain, field: Field, from: Point, to: Point, radius: number): Point[] | null {
  let tile = tileAt(terrain, from)
  if (tile !== field.goal && field.next[tile] === -1) return null

  // only where it turns, which is few, so pulling it straight stays cheap for a whole army
  const turns: Point[] = [tileCentre(terrain, tile)]
  let step = 0
  while (tile !== field.goal) {
    const next = field.next[tile]!
    if (step !== 0 && next - tile !== step) turns.push(tileCentre(terrain, tile))
    step = next - tile
    tile = next
  }
  turns.push(tileCentre(terrain, tile))

  // peel off toward its own place as soon as that's in a straight line
  const peel = turns.findIndex((point) => clearWalk(terrain, point, to, radius))
  // or, if its place is round a corner from where they're all going, it finishes with a short search of its own
  const end = turns[turns.length - 1]!
  const points = peel < 0 ? [...turns, ...findPath(terrain, end, to, radius)] : [...turns.slice(0, peel + 1), to]
  if (distance(points[points.length - 1]!, to) > SAME) return null
  const corners: Point[] = []
  let here = from
  let next = 0
  while (next < points.length) {
    let furthest = next
    for (let i = points.length - 1; i > next; i--)
      if (clearWalk(terrain, here, points[i]!, radius)) {
        furthest = i
        break
      }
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

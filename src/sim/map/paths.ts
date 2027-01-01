// Finding a way round rocks and buildings.

import { distance, type Point } from '../basics.ts'
import { backwards, canStand, inMap, standingSpot, tileAt, tileCentre, tileCount, tileIndex, turnedTerrain, turner, type Terrain } from '../shared/standing.ts'

export { standingSpot }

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
  emptyQueue()
  cost[start] = 0
  push(start, 0)

  let end = start
  let endAway = Infinity
  for (let tile = pop(); tile !== -1; tile = pop()) {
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
      push(next, total + distance(tileCentre(terrain, next), target))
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
    field ??= createField(terrain, standingSpot(terrain, goal, radius, from), walkers.map((walker) => walker.from))
    // walled off from where the others are going: it gets as near as it can by itself
    return followField(terrain, field, from, to, radius) ?? findPath(terrain, from, to, radius)
  })
}

/** The next tile toward the goal from every tile that can reach it and is no further than whoever sets out, or -1. */
type Field = { goal: number; next: Int32Array }

/** How many searches have shared a field, so scenarios can check that a group makes one. */
export const searches = { fields: 0 }

/** `froms` is everywhere anyone sets out from. */
function createField(terrain: Terrain, at: Point, froms: readonly Point[]): Field {
  searches.fields++
  const waiting = new Set(froms.map((from) => tileAt(terrain, from)))
  const { width, height, solid, tile: size } = terrain
  const tiles = tileCount(terrain)
  const goal = tileAt(terrain, at)
  const cost = new Float64Array(tiles).fill(Infinity)
  const next = new Int32Array(tiles).fill(-1)
  const settled = new Uint8Array(tiles)
  // toward where they are first, or an army on the move would have the whole map searched each time it learns something
  const middle = { x: 0, y: 0 }
  for (const { x, y } of froms) {
    middle.x += x / size / froms.length
    middle.y += y / size / froms.length
  }
  /** No more than the way there can be, so whatever is settled has its shortest. */
  const atLeast = (x: number, y: number): number => {
    const [dx, dy] = [Math.abs(x + 0.5 - middle.x), Math.abs(y + 0.5 - middle.y)]
    return size * (Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy))
  }
  const slant = size * Math.SQRT2
  emptyQueue()
  cost[goal] = 0
  push(goal, 0)
  for (let tile = pop(); tile !== -1; tile = pop()) {
    if (settled[tile]) continue
    settled[tile] = 1
    // that's everyone's way: the rest of the map is nobody's
    if (waiting.delete(tile) && waiting.size === 0) break
    const x = tile % width
    const y = Math.floor(tile / width)
    for (let i = 0; i < AROUND.length; i++) {
      const around = AROUND[i]!
      const [dx, dy] = [around[0], around[1]]
      const [fx, fy] = [x + dx, y + dy]
      if (fx < 0 || fy < 0 || fx >= width || fy >= height) continue
      const from = fy * width + fx
      if (settled[from] || solid[from]) continue
      const across = dx !== 0 && dy !== 0
      if (across && (solid[y * width + fx] || solid[fy * width + x])) continue
      const total = cost[tile]! + (across ? slant : size)
      if (total >= cost[from]!) continue
      cost[from] = total
      next[from] = tile
      push(from, total + atLeast(fx, fy))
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

/** Lowest priority first. Kept between searches, as there are thousands a match and each looks at most of a map. */
const queue = { values: new Int32Array(1024), priorities: new Float64Array(1024), size: 0 }

function emptyQueue(): typeof queue {
  queue.size = 0
  return queue
}

function push(value: number, priority: number): void {
  if (queue.size === queue.values.length) {
    const [values, priorities] = [new Int32Array(queue.size * 2), new Float64Array(queue.size * 2)]
    values.set(queue.values)
    priorities.set(queue.priorities)
    Object.assign(queue, { values, priorities })
  }
  const { values, priorities } = queue
  let i = queue.size++
  while (i > 0) {
    const parent = (i - 1) >> 1
    if (priorities[parent]! <= priority) break
    values[i] = values[parent]!
    priorities[i] = priorities[parent]!
    i = parent
  }
  values[i] = value
  priorities[i] = priority
}

/** -1 when there are none left. */
function pop(): number {
  if (queue.size === 0) return -1
  const { values, priorities } = queue
  const top = values[0]!
  const size = --queue.size
  if (size > 0) {
    const [value, priority] = [values[size]!, priorities[size]!]
    let i = 0
    for (;;) {
      let child = i * 2 + 1
      if (child >= size) break
      if (child + 1 < size && priorities[child + 1]! < priorities[child]!) child++
      if (priorities[child]! >= priority) break
      values[i] = values[child]!
      priorities[i] = priorities[child]!
      i = child
    }
    values[i] = value
    priorities[i] = priority
  }
  return top
}

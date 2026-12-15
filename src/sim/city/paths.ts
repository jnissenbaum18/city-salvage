// Finding a way round buildings and through doorways, for anything that moves on the ground.

import { vec, type Vec3 } from '../basics.ts'
import type { City } from './plan.ts'
import { boxesNear, groundHeight, overlap, type Shape } from './geometry.ts'

const MARGIN = 0.05
const SEARCH = 6 // if you click on a wall, how far to look for somewhere reachable, in metres

/**
 * Points to head for in turn, ending at the goal or the nearest place it can stand. Null if there's no way.
 * Costs a few milliseconds across the whole city: call it when an order is given, not every tick.
 */
export function findPath(city: City, from: Vec3, to: Vec3, shape: Shape): Vec3[] | null {
  const n = city.half * 2 // one-metre squares
  const open = walkableFor(city, shape)
  const start = nearestOpen(from)
  const goal = nearestOpen(to)
  if (start === null || goal === null) return null

  // A*: always extend the route that looks shortest overall.
  const best = new Float32Array(n * n).fill(Infinity)
  const cameFrom = new Int32Array(n * n).fill(-1)
  const done = new Uint8Array(n * n)
  const queue = new Heap()
  const guess = (c: number) => {
    const [dx, dz] = [Math.abs(Math.floor(c / n) - Math.floor(goal / n)), Math.abs((c % n) - (goal % n))]
    return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz)
  }
  best[start] = 0
  queue.push(start, guess(start))
  for (let c = queue.pop(); c !== undefined; c = queue.pop()) {
    if (c === goal) return straighten(route(c))
    if (done[c]) continue
    done[c] = 1
    const [i, j] = [Math.floor(c / n), c % n]
    for (let di = -1; di <= 1; di++)
      for (let dj = -1; dj <= 1; dj++) {
        if ((di === 0 && dj === 0) || !isOpen(i + di, j + dj)) continue
        if (di !== 0 && dj !== 0 && (!isOpen(i + di, j) || !isOpen(i, j + dj))) continue // don't cut corners
        const next = (i + di) * n + j + dj
        const cost = best[c]! + (di !== 0 && dj !== 0 ? Math.SQRT2 : 1)
        if (cost >= best[next]!) continue
        best[next] = cost
        cameFrom[next] = c
        queue.push(next, cost + guess(next))
      }
  }
  return null

  function isOpen(i: number, j: number): boolean {
    return i >= 0 && j >= 0 && i < n && j < n && open[i * n + j] === 1
  }
  function centre(c: number): Vec3 {
    const [x, z] = [Math.floor(c / n) + 0.5 - city.half, (c % n) + 0.5 - city.half]
    return vec(x, groundHeight(city, x, z), z)
  }
  function nearestOpen(p: Vec3): number | null {
    const [i, j] = [Math.floor(p.x + city.half), Math.floor(p.z + city.half)]
    let found: number | null = null
    let closest = SEARCH
    for (let di = -SEARCH; di <= SEARCH; di++)
      for (let dj = -SEARCH; dj <= SEARCH; dj++) {
        const d = Math.hypot(i + di + 0.5 - city.half - p.x, j + dj + 0.5 - city.half - p.z)
        if (d < closest && isOpen(i + di, j + dj)) [found, closest] = [(i + di) * n + j + dj, d]
      }
    return found
  }
  function route(c: number): Vec3[] {
    const points: Vec3[] = []
    for (; c !== -1; c = cameFrom[c]!) points.push(centre(c))
    return points.reverse()
  }
  /** Drops every point that can be skipped by going straight to a later one. */
  function straighten(points: Vec3[]): Vec3[] {
    const kept: Vec3[] = []
    let at = points[0]!
    for (let i = 1; i < points.length; i++)
      if (i + 1 === points.length || !clearBetween(at, points[i + 1]!)) kept.push((at = points[i]!))
    return kept.length > 0 ? kept : [at]
  }
  function clearBetween(a: Vec3, b: Vec3): boolean {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 4)
    for (let s = 0; s <= steps; s++) {
      const t = s / steps
      if (!isOpen(Math.floor(a.x + (b.x - a.x) * t + city.half), Math.floor(a.z + (b.z - a.z) * t + city.half))) return false
    }
    return true
  }
}

/** Which one-metre squares something this big can stand in. Worked out once per size. */
function walkableFor(city: City, shape: Shape): Uint8Array {
  const known = city.walkable.get(shape.radius)
  if (known) return known
  const n = city.half * 2
  const open = new Uint8Array(n * n)
  const r = shape.radius + MARGIN
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const [x, z] = [i + 0.5 - city.half, j + 0.5 - city.half]
      if (Math.max(Math.abs(x), Math.abs(z)) > city.half - r) continue
      const y = groundHeight(city, x, z)
      let clear = true
      for (const box of boxesNear(city, x, z, r))
        if (box.min.y < y + shape.height && box.max.y > y + 0.4 && overlap(box, x, z, r) > 0) { clear = false; break }
      if (clear) open[i * n + j] = 1
    }
  city.walkable.set(shape.radius, open)
  return open
}

/** Hands back the lowest-cost entry first. */
class Heap {
  items: number[] = []
  costs: number[] = []
  push(item: number, cost: number): void {
    let i = this.items.length
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (this.costs[parent]! <= cost) break
      this.items[i] = this.items[parent]!
      this.costs[i] = this.costs[parent]!
      i = parent
    }
    this.items[i] = item
    this.costs[i] = cost
  }
  pop(): number | undefined {
    const top = this.items[0]
    const item = this.items.pop()
    const cost = this.costs.pop()
    if (item === undefined || cost === undefined || this.items.length === 0) return top
    let i = 0
    for (;;) {
      let child = 2 * i + 1
      if (child >= this.items.length) break
      if (child + 1 < this.items.length && this.costs[child + 1]! < this.costs[child]!) child++
      if (this.costs[child]! >= cost) break
      this.items[i] = this.items[child]!
      this.costs[i] = this.costs[child]!
      i = child
    }
    this.items[i] = item
    this.costs[i] = cost
    return top
  }
}

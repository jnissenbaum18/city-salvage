// Bumping into things and seeing things. The client uses the same functions to predict its own movement.

import { distance, vec, type SurfaceId, type Vec3 } from '../basics.ts'
import { CELL, GROUND_STEP, type Box, type City, type Surface } from './plan.ts'

export type Shape = { radius: number; height: number }

const STEP_UP = 0.4 // the tallest thing you can walk up without jumping
const SNAP_DOWN = 0.3 // keeps you on the ground when walking downhill

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

export function groundHeight(city: City, x: number, z: number): number {
  const n = (city.half * 2) / GROUND_STEP + 1
  const fx = clamp((x + city.half) / GROUND_STEP, 0, n - 1.001)
  const fz = clamp((z + city.half) / GROUND_STEP, 0, n - 1.001)
  const [i, j] = [Math.floor(fx), Math.floor(fz)]
  const [u, v] = [fx - i, fz - j]
  const h = city.heights
  return (h[i * n + j]! * (1 - v) + h[i * n + j + 1]! * v) * (1 - u) + (h[(i + 1) * n + j]! * (1 - v) + h[(i + 1) * n + j + 1]! * v) * u
}

export function boxesNear(city: City, x: number, z: number, radius: number): Set<Box> {
  return near(city, city.boxesIn, x, z, radius)
}

function near<T>(city: City, grid: T[][], x: number, z: number, radius: number): Set<T> {
  const n = Math.ceil((city.half * 2) / CELL)
  const index = (v: number) => clamp(Math.floor((v + city.half) / CELL), 0, n - 1)
  const found = new Set<T>()
  for (let i = index(x - radius); i <= index(x + radius); i++)
    for (let j = index(z - radius); j <= index(z + radius); j++) for (const it of grid[i * n + j]!) found.add(it)
  return found
}

/** How far a circle at x,z overlaps the box, seen from above. Zero or less means it doesn't. */
export function overlap(box: Box, x: number, z: number, radius: number): number {
  return radius - Math.hypot(x - clamp(x, box.min.x, box.max.x), z - clamp(z, box.min.z, box.max.z))
}

// ---------- Moving ----------

/**
 * Moves something standing at `from` (its feet), sliding along walls and staying on top of the ground.
 * `step` includes falling or jumping in y.
 */
export function moveBody(city: City, from: Vec3, step: Vec3, shape: Shape): { position: Vec3; grounded: boolean; hitWall: boolean } {
  // Long steps are split up so nothing can pass through a thin wall.
  const parts = Math.max(1, Math.ceil(Math.hypot(step.x, step.z) / (shape.radius * 0.9)))
  let { x, y, z } = from
  let [grounded, hitWall] = [false, false]
  for (let i = 0; i < parts; i++) {
    x += step.x / parts
    z += step.z / parts
    const boxes = boxesNear(city, x, z, shape.radius)
    // Twice, because being pushed out of one wall can push you into another at a corner.
    for (let pass = 0; pass < 2; pass++)
      for (const box of boxes) {
        if (box.max.y <= y + STEP_UP || box.min.y >= y + shape.height) continue
        const depth = overlap(box, x, z, shape.radius)
        if (depth <= 0) continue
        hitWall = true
        ;[x, z] = pushOut(box, x, z, shape.radius)
      }
    const edge = city.half - shape.radius
    if (Math.abs(x) > edge || Math.abs(z) > edge) hitWall = true
    x = clamp(x, -edge, edge)
    z = clamp(z, -edge, edge)

    const dy = step.y / parts
    let floor = groundHeight(city, x, z)
    let ceiling = Infinity
    for (const box of boxes) {
      if (overlap(box, x, z, shape.radius) <= 0) continue
      if (box.max.y <= y + STEP_UP) floor = Math.max(floor, box.max.y)
      else if (box.min.y >= y + shape.height - 0.01) ceiling = Math.min(ceiling, box.min.y)
    }
    y = Math.min(y + dy, ceiling - shape.height)
    grounded = y <= floor || (dy <= 0 && y - floor < SNAP_DOWN)
    if (grounded) y = floor
  }
  return { position: vec(x, y, z), grounded, hitWall }
}

function pushOut(box: Box, x: number, z: number, radius: number): [number, number] {
  const [cx, cz] = [clamp(x, box.min.x, box.max.x), clamp(z, box.min.z, box.max.z)]
  const d = Math.hypot(x - cx, z - cz)
  if (d > 0) return [cx + ((x - cx) / d) * radius, cz + ((z - cz) / d) * radius]
  // The centre is inside the wall: leave by the nearest face.
  const exits: [number, number, number][] = [
    [x - box.min.x, box.min.x - radius, z], [box.max.x - x, box.max.x + radius, z],
    [z - box.min.z, x, box.min.z - radius], [box.max.z - z, x, box.max.z + radius],
  ]
  const [, ex, ez] = exits.reduce((a, b) => (b[0] < a[0] ? b : a))
  return [ex, ez]
}

export function fits(city: City, at: Vec3, shape: Shape): boolean {
  if (Math.abs(at.x) > city.half - shape.radius || Math.abs(at.z) > city.half - shape.radius) return false
  for (const box of boxesNear(city, at.x, at.z, shape.radius))
    if (box.max.y > at.y + STEP_UP && box.min.y < at.y + shape.height && overlap(box, at.x, at.z, shape.radius) > 0) return false
  return true
}

/** Somewhere to stand about this far from a point, and never on the other side of a wall. `nth` gives different spots. */
export function freeSpotNear(city: City, centre: Vec3, away: number, shape: Shape, nth = 0): Vec3 {
  for (let i = 0; i < 48; i++) {
    const turn = ((i + nth) * Math.PI) / 8 // 16 directions, then the same again further out
    const out = away + Math.floor((i + nth) / 16) * 1.5
    const [x, z] = [centre.x + Math.cos(turn) * out, centre.z - Math.sin(turn) * out]
    const spot = vec(x, groundHeight(city, x, z), z)
    if (fits(city, spot, shape) && hasLineOfSight(city, vec(centre.x, centre.y + 1, centre.z), vec(x, spot.y + 1, z))) return spot
  }
  return centre
}

// ---------- Seeing ----------

/** The first solid thing on the line between two points, or null if it's clear. */
export function raycast(city: City, from: Vec3, to: Vec3): Vec3 | null {
  let first = groundHit(city, from, to)
  const d = vec(to.x - from.x, to.y - from.y, to.z - from.z)

  // Walk the squares the line crosses, seen from above.
  const n = Math.ceil((city.half * 2) / CELL)
  let i = Math.floor((from.x + city.half) / CELL)
  let j = Math.floor((from.z + city.half) / CELL)
  const [si, sj] = [Math.sign(d.x), Math.sign(d.z)]
  const edge = (index: number, s: number) => (index + (s > 0 ? 1 : 0)) * CELL - city.half
  let ti = si === 0 ? Infinity : (edge(i, si) - from.x) / d.x
  let tj = sj === 0 ? Infinity : (edge(j, sj) - from.z) / d.z
  for (let entered = 0; entered <= Math.min(1, first); ) {
    if (i >= 0 && j >= 0 && i < n && j < n) for (const box of city.boxesIn[i * n + j]!) first = Math.min(first, boxHit(box, from, d))
    entered = Math.min(ti, tj)
    if (ti < tj) { i += si; ti += CELL / Math.abs(d.x) } else { j += sj; tj += CELL / Math.abs(d.z) }
  }
  return first > 1 ? null : vec(from.x + d.x * first, from.y + d.y * first, from.z + d.z * first)
}

export const hasLineOfSight = (city: City, from: Vec3, to: Vec3): boolean => raycast(city, from, to) === null

/** How far along the line it meets the box, as a fraction, or Infinity. */
function boxHit(box: Box, from: Vec3, d: Vec3): number {
  let [enter, leave] = [0, 1]
  for (const axis of ['x', 'y', 'z'] as const) {
    if (d[axis] === 0) {
      if (from[axis] < box.min[axis] || from[axis] > box.max[axis]) return Infinity
      continue
    }
    const a = (box.min[axis] - from[axis]) / d[axis]
    const b = (box.max[axis] - from[axis]) / d[axis]
    enter = Math.max(enter, Math.min(a, b))
    leave = Math.min(leave, Math.max(a, b))
  }
  return enter <= leave ? enter : Infinity
}

function groundHit(city: City, from: Vec3, to: Vec3): number {
  if (Math.min(from.y, to.y) > city.highestGround) return Infinity
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / GROUND_STEP))
  const above = (t: number) => from.y + (to.y - from.y) * t - groundHeight(city, from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t)
  for (let s = 1; s <= steps; s++) {
    if (above(s / steps) >= 0) continue
    let [clear, buried] = [(s - 1) / steps, s / steps]
    for (let k = 0; k < 8; k++) {
      const middle = (clear + buried) / 2
      if (above(middle) >= 0) clear = middle
      else buried = middle
    }
    return clear
  }
  return Infinity
}

/** Every surface an eye can see within the radius. A surface counts if its middle or either side is visible. */
export function surfacesSeenFrom(city: City, eye: Vec3, radius: number): SurfaceId[] {
  const seen: SurfaceId[] = []
  for (const s of near(city, city.surfacesIn, eye.x, eye.z, radius)) {
    if (distance(s.centre, eye) > radius) continue
    const facing = (eye.x - s.centre.x) * s.normal.x + (eye.y - s.centre.y) * s.normal.y + (eye.z - s.centre.z) * s.normal.z
    if (facing <= 0 && s.kind !== 'ground') continue
    if (pointsOn(city, s).some((p) => hasLineOfSight(city, eye, p))) seen.push(s.id)
  }
  return seen
}

function pointsOn(city: City, { kind, centre: c, normal: n, width }: Surface): Vec3[] {
  const third = width / 3
  const out = 0.05 // just in front of the surface, so it doesn't hide itself
  if (kind === 'wall') return [0, -third, third].map((s) => vec(c.x + n.x * out + n.z * s, c.y, c.z + n.z * out + n.x * s))
  if (kind === 'roof') return [vec(c.x, c.y + out, c.z)]
  return [[0, 0], [third, third], [-third, -third], [third, -third], [-third, third]]
    .map(([x, z]) => vec(c.x + x!, groundHeight(city, c.x + x!, c.z + z!) + 0.2, c.z + z!))
}

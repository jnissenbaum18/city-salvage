// Turns a map file into solid ground, walls and roofs.

import { vec, type SurfaceId, type Vec3 } from '../basics.ts'
import { CELL, GROUND_STEP, type Box, type BuildingPlan, type City, type CityPlan, type Side, type Surface } from './plan.ts'
import { groundHeight } from './geometry.ts'

const WALL = 0.4 // thickness
const DOOR = 2.4 // width
const PANEL = 4 // longest a wall panel gets

export function buildCity(plan: CityPlan): City {
  const half = plan.size / 2
  const cells = Math.ceil(plan.size / CELL) ** 2
  const heights = shapeGround(plan)
  const city: City = {
    plan, half, heights, highestGround: heights.reduce((a, b) => Math.max(a, b), 0),
    boxes: [], surfaces: [],
    boxesIn: Array.from({ length: cells }, () => []), surfacesIn: Array.from({ length: cells }, () => []),
    truckStart: vec(0, 0, 0), lootSpots: [], rocketPartSpots: [], wreckageSpots: [], walkable: new Map(),
  }
  const onGround = ({ x, z }: { x: number; z: number }): Vec3 => vec(x, groundHeight(city, x, z), z)

  for (let x = -half + CELL / 2; x < half; x += CELL)
    for (let z = -half + CELL / 2; z < half; z += CELL) addSurface(city, 'ground', onGround({ x, z }), vec(0, 1, 0), CELL, CELL)
  for (const building of plan.buildings) addBuilding(city, building)

  city.truckStart = onGround(plan.truckStart)
  city.wreckageSpots = plan.wreckage.map(onGround)
  city.lootSpots.push(...plan.streetLoot.map((s) => ({ at: onGround(s), spot: 'street' as const })))
  return city
}

// ---------- Ground ----------

function shapeGround(plan: CityPlan): Float64Array {
  const natural = (x: number, z: number) => plan.hills.reduce((sum, hill) => {
    const d = Math.hypot(x - hill.x, z - hill.z) / hill.radius
    return d >= 1 ? sum : sum + hill.height * Math.cos((d * Math.PI) / 2) ** 2
  }, 0)
  const pads = plan.buildings.map((b) => ({ ...b, level: natural(b.x, b.z) }))
  const n = plan.size / GROUND_STEP + 1
  const heights = new Float64Array(n * n)
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const x = i * GROUND_STEP - plan.size / 2
      const z = j * GROUND_STEP - plan.size / 2
      heights[i * n + j] = levelled(x, z)
    }
  return heights

  /** Flat under each building, blending back to the natural ground a few metres out. */
  function levelled(x: number, z: number): number {
    let weight = 1
    let sum = natural(x, z)
    for (const pad of pads) {
      const out = Math.max(Math.abs(x - pad.x) - pad.width / 2, Math.abs(z - pad.z) - pad.depth / 2)
      const t = (out - GROUND_STEP) / 12
      if (t <= 0) return pad.level
      if (t >= 1) continue
      const w = (1 - t) / t
      weight += w
      sum += w * pad.level
    }
    return sum / weight
  }
}

// ---------- Buildings ----------

function addBuilding(city: City, b: BuildingPlan): void {
  const floor = groundHeight(city, b.x, b.z)
  const top = floor + b.height
  const [west, east] = [b.x - b.width / 2, b.x + b.width / 2]
  const [south, north] = [b.z - b.depth / 2, b.z + b.depth / 2]
  const has = (side: Side) => b.doors.includes(side)

  wall('x', west, east, north - WALL / 2, has('north'))
  wall('x', west, east, south + WALL / 2, has('south'))
  wall('z', south + WALL, north - WALL, west + WALL / 2, has('west'))
  wall('z', south + WALL, north - WALL, east - WALL / 2, has('east'))
  if (b.rooms === 2) {
    // Across the longer direction, and off-centre so it never blocks a door.
    if (b.width >= b.depth) wall('z', south + WALL, north - WALL, b.x + 4, true)
    else wall('x', west + WALL, east - WALL, b.z + 4, true)
  }

  addBox(city, { min: vec(west, top, south), max: vec(east, top + 0.3, north) })
  forEachPiece(west, east, CELL, (x, w) => forEachPiece(south, north, CELL, (z, d) =>
    addSurface(city, 'roof', vec(x, top + 0.3, z), vec(0, 1, 0), w, d)))

  const corners = [[west + 2.5, south + 2.5], [east - 2, north - 2], [west + 2.5, north - 2], [east - 2, south + 2.5]]
  b.inside.forEach((spot, i) => {
    const at = vec(corners[i]![0]!, floor, corners[i]![1]!)
    if (spot === 'rocketPart') city.rocketPartSpots.push(at)
    else city.lootSpots.push({ at, spot })
  })

  /** A wall running along x or z, with a door-sized gap in the middle if asked. */
  function wall(along: 'x' | 'z', from: number, to: number, at: number, door: boolean): void {
    const middle = (from + to) / 2
    const pieces = door ? [[from, middle - DOOR / 2], [middle + DOOR / 2, to]] : [[from, to]]
    for (const [a, z] of pieces as [number, number][]) {
      const [lo, hi] = [at - WALL / 2, at + WALL / 2]
      addBox(city, along === 'x'
        ? { min: vec(a, floor - 1, lo), max: vec(z, top, hi) }
        : { min: vec(lo, floor - 1, a), max: vec(hi, top, z) })
      const y = floor + b.height / 2
      forEachPiece(a, z, PANEL, (centre, length) => {
        for (const side of [-1, 1])
          addSurface(city, 'wall', along === 'x' ? vec(centre, y, at + (side * WALL) / 2) : vec(at + (side * WALL) / 2, y, centre),
            along === 'x' ? vec(0, 0, side) : vec(side, 0, 0), length, b.height)
      })
    }
  }
}

function forEachPiece(from: number, to: number, longest: number, use: (centre: number, length: number) => void): void {
  const count = Math.ceil((to - from) / longest)
  const length = (to - from) / count
  for (let i = 0; i < count; i++) use(from + (i + 0.5) * length, length)
}

function addSurface(city: City, kind: Surface['kind'], centre: Vec3, normal: Vec3, width: number, height: number): void {
  const surface: Surface = { id: city.surfaces.length as SurfaceId, kind, centre, normal, width, height }
  city.surfaces.push(surface)
  const n = Math.ceil((city.half * 2) / CELL)
  city.surfacesIn[Math.floor((centre.x + city.half) / CELL) * n + Math.floor((centre.z + city.half) / CELL)]!.push(surface)
}

function addBox(city: City, box: Box): void {
  city.boxes.push(box)
  const n = Math.ceil((city.half * 2) / CELL)
  const index = (v: number) => Math.floor((v + city.half) / CELL)
  for (let i = index(box.min.x); i <= index(box.max.x); i++)
    for (let j = index(box.min.z); j <= index(box.max.z); j++) city.boxesIn[i * n + j]!.push(box)
}

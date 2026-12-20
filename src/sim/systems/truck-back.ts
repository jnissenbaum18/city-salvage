// The back of the Truck, where players can walk among the Modules (OPEN 6: it still needs a name).
//
// The Truck is a box: the Cab at the front, solid; behind it the Module grid, with solid sides and a roof,
// open only at the rear end. Every built Module fills its slots solidly. Every empty slot is open space.
// A player can stand wherever two slots, one above the other, are empty: that's 2 m of headroom.
//
// Players (and the Stranded) walk in at the open rear end and walk out the same way. While inside, their spot is kept relative
// to the Truck, so it carries them along as it drives and turns. They are still on foot in every other way:
// they can shoot, reload, use items and be hurt.
//
// Directions are the Truck's own: x to its right, z forwards, y up from the ground under it.

import { vec, type Vec3 } from '../basics.ts'
import { fits, groundHeight } from '../city/index.ts'
import { MODULES, SHAPES, TRUCK_SIZES } from '../content/index.ts'
import { besideTruck, type Body, type Target, type World } from '../world.ts'

export const SLOT = 1.4 // metres wide and long, 1 high
export const CHASSIS = 1 // the floor of the back is this far off the ground
export const CAB = 1.4 // how far the Cab sticks out in front of the Module grid
const WALL = 0.1 // the sides and roof
const STEP_IN = 1 // how far behind the open end you can be and still climb in

type Spot = { x: number; z: number }

/** The size of the back of the Truck right now. `rear` and `front` are where it ends, in z. */
export function back(world: World) {
  const { grid } = TRUCK_SIZES[world.truck.size]!
  const [width, length] = [grid.x * SLOT, grid.z * SLOT]
  return { grid, width, rear: -length / 2, front: length / 2, top: CHASSIS + grid.y }
}

// ---------- The Truck's own directions ----------

export function toTruck(world: World, p: Vec3): Vec3 {
  const { position, heading } = world.truck
  const [dx, dz] = [p.x - position.x, p.z - position.z]
  return vec(dx * Math.cos(heading) - dz * Math.sin(heading), p.y - position.y, dx * Math.sin(heading) + dz * Math.cos(heading))
}

export function fromTruck(world: World, l: Vec3): Vec3 {
  const { position, heading } = world.truck
  return vec(
    position.x + l.x * Math.cos(heading) + l.z * Math.sin(heading),
    position.y + l.y,
    position.z - l.x * Math.sin(heading) + l.z * Math.cos(heading),
  )
}

// ---------- What's solid ----------

/** The Module filling this slot, if any. A planned Module isn't there yet. */
function moduleIn(world: World, slot: Vec3) {
  return world.truck.modules.find((m) => m.state !== 'planned'
    && (['x', 'y', 'z'] as const).every((a) => slot[a] >= m.slot[a] && slot[a] < m.slot[a] + MODULES[m.kind].size[a]))
}

const column = (world: World, x: number) => Math.floor(x / SLOT + back(world).grid.x / 2)
const row = (world: World, z: number) => Math.floor(z / SLOT + back(world).grid.z / 2)

/** Room to stand: the bottom two slots of that column and row are both empty. */
function standable(world: World, i: number, j: number): boolean {
  const { grid } = back(world)
  if (i < 0 || j < 0 || i >= grid.x || j >= grid.z) return false
  return !moduleIn(world, vec(i, 0, j)) && !moduleIn(world, vec(i, 1, j))
}

/** Whether a player standing here, inside the back, touches nothing solid. */
function roomAt(world: World, { x, z }: Spot): boolean {
  const { width, front, grid } = back(world)
  const r = SHAPES.player.radius
  if (Math.abs(x) > width / 2 - WALL - r || z > front - r) return false
  for (let i = 0; i < grid.x; i++)
    for (let j = 0; j < grid.z; j++) {
      if (standable(world, i, j)) continue
      const [x0, z0] = [(i - grid.x / 2) * SLOT, (j - grid.z / 2) * SLOT]
      const [cx, cz] = [Math.max(x0, Math.min(x0 + SLOT, x)), Math.max(z0, Math.min(z0 + SLOT, z))]
      if (Math.hypot(x - cx, z - cz) < r) return false
    }
  // Behind the last row is the open end, and the ground beyond.
  return z < back(world).rear || standable(world, column(world, x), row(world, z))
}

// ---------- Walking in, about and out ----------

/** Called for a player on the ground who just moved by `step`. True if that took them in at the open end. */
export function climbIn(world: World, body: Body, step: Vec3): boolean {
  const { rear, width } = back(world)
  const at = toTruck(world, body.position)
  const towards = toTruck(world, vec(world.truck.position.x + step.x, world.truck.position.y, world.truck.position.z + step.z)).z
  if (towards <= 0 || at.z < rear - STEP_IN || at.z > rear + SLOT || Math.abs(at.x) > width / 2) return false
  const spot = { x: at.x, z: Math.max(at.z, rear + SHAPES.player.radius) }
  if (!roomAt(world, spot) || !standable(world, column(world, spot.x), row(world, spot.z))) return false
  body.aboard = spot
  body.falling = 0
  body.grounded = true
  body.position = fromTruck(world, vec(spot.x, CHASSIS, spot.z))
  return true
}

/** One step for a player inside. Sliding along Modules and walls; out at the open end. */
export function walkInBack(world: World, body: Body & { aboard: Spot }, step: Vec3): void {
  const { heading } = world.truck
  const dx = step.x * Math.cos(heading) - step.z * Math.sin(heading)
  const dz = step.x * Math.sin(heading) + step.z * Math.cos(heading)
  const spot = { ...body.aboard }
  spot.x += asFarAs(world, (f) => ({ x: spot.x + dx * f, z: spot.z })) * dx
  spot.z += asFarAs(world, (f) => ({ x: spot.x, z: spot.z + dz * f })) * dz
  if (spot.z < back(world).rear && dz < 0) return climbOut(world, body, spot.x)
  body.aboard = spot
  body.position = fromTruck(world, vec(spot.x, CHASSIS, spot.z))
}

/** How much of a step (0 to 1) can be taken before touching something: so players walk right up to walls. */
function asFarAs(world: World, at: (fraction: number) => Spot): number {
  if (roomAt(world, at(1))) return 1
  let [ok, blocked] = [0, 1]
  for (let k = 0; k < 8; k++) {
    const mid = (ok + blocked) / 2
    if (roomAt(world, at(mid))) ok = mid
    else blocked = mid
  }
  return ok
}

/** Onto the ground just behind the open end, or beside the Truck if a wall is in the way. */
function climbOut(world: World, body: Body, x: number): void {
  const behind = fromTruck(world, vec(x, 0, back(world).rear - SHAPES.player.radius - 0.6))
  const ground = vec(behind.x, groundHeight(world.city, behind.x, behind.z), behind.z)
  delete body.aboard
  body.position = fits(world.city, ground, SHAPES.player) ? ground : besideTruck(world)
  body.falling = 0
  body.grounded = true
}

/**
 * After the Truck moves: everyone inside moves with it. If a Module has been built where someone stands,
 * or there's no room any more, they're moved to the nearest place there is, or out of the Truck.
 */
export function carryRiders(world: World): void {
  const bodies: Body[] = []
  for (const { place } of world.players.values()) if (place.at === 'foot' || place.at === 'downed') bodies.push(place.body)
  for (const e of world.entities.values()) if (e.kind === 'stranded') bodies.push(e.body) // the Stranded can board too
  for (const body of bodies) {
    if (!body.aboard) continue
    if (!roomAt(world, body.aboard)) {
      const free = nearestRoom(world, body.aboard as Spot)
      if (!free) {
        climbOut(world, body, 0)
        continue
      }
      body.aboard = free
    }
    body.position = fromTruck(world, vec(body.aboard.x, CHASSIS, body.aboard.z))
  }
  for (const e of world.entities.values()) if (e.kind === 'stranded') e.position = e.body.position
}

function nearestRoom(world: World, from: Spot): Spot | null {
  const { grid } = back(world)
  let best: Spot | null = null
  for (let i = 0; i < grid.x; i++)
    for (let j = 0; j < grid.z; j++) {
      const spot = { x: (i + 0.5 - grid.x / 2) * SLOT, z: (j + 0.5 - grid.z / 2) * SLOT }
      if (!standable(world, i, j) || !roomAt(world, spot)) continue
      if (!best || Math.hypot(spot.x - from.x, spot.z - from.z) < Math.hypot(best.x - from.x, best.z - from.z)) best = spot
    }
  return best
}

// ---------- Shots ----------

const STEP = 0.1 // how finely a shot is checked through the Truck

/**
 * The first solid part of the Truck on a line, as a distance along it and what was hit: a Module, or the Truck.
 * Empty slots let shots through, so someone inside can shoot out the open end, and be shot through it.
 */
export function shotIntoTruck(world: World, eye: Vec3, direction: Vec3, range: number): { t: number; target: Target } | null {
  const { width, rear, front, top, grid } = back(world)
  const reach = Math.hypot(width / 2, front + CAB, top) // nothing of the Truck is further from its middle than this
  const from = toTruck(world, eye)
  const d = toTruck(world, vec(world.truck.position.x + direction.x, world.truck.position.y + direction.y, world.truck.position.z + direction.z))
  // Only look along the part of the line that comes near the Truck.
  const closest = Math.max(0, -(from.x * d.x + from.y * d.y + from.z * d.z))
  if (Math.hypot(from.x + d.x * closest, from.y + d.y * closest, from.z + d.z * closest) > reach) return null
  const start = Math.max(0, closest - reach)
  const end = Math.min(range, closest + reach)
  for (let t = start; t <= end; t += STEP) {
    const p = vec(from.x + d.x * t, from.y + d.y * t, from.z + d.z * t)
    if (Math.abs(p.x) > width / 2 || p.z < rear || p.z > front + CAB || p.y < 0 || p.y > top) continue
    if (p.y < CHASSIS || p.z > front || Math.abs(p.x) > width / 2 - WALL || p.y > top - WALL) return { t, target: { kind: 'truck' } }
    const module = moduleIn(world, vec(column(world, p.x), Math.floor(p.y - CHASSIS), row(world, p.z)))
    if (module) return { t, target: { kind: 'module', id: module.id } }
  }
  return null
}

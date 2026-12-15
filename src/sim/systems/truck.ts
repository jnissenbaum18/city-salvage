// Moving the Truck, and where things are on it. Damage and repairs are in repair.ts.

import { distance, TICK, vec, type Vec3 } from '../basics.ts'
import { moveBody } from '../city/index.ts'
import { BALANCE, MODULES, SHAPES, TRUCK_SIZES, UNITS } from '../content/index.ts'
import { positionOf, truckShape, type Module, type Player, type Target, type World } from '../world.ts'
import { inSeat } from './cab.ts'
import { expansionUnderWay } from './queues.ts'

/** Close enough to get in, use a Module or make repairs. */
export function isNearTruck(world: World, player: Player): boolean {
  const at = positionOf(world, player)
  return at !== null && distance(at, world.truck.position) <= truckShape(world).radius + BALANCE.reach
}

/** The Truck can stop on top of something. Then you reach it from beside the Truck, so it's never out of reach. */
export const isUnderTruck = (world: World, at: Vec3): boolean =>
  Math.hypot(at.x - world.truck.position.x, at.z - world.truck.position.z) < truckShape(world).radius + 0.5

/** What is deciding the Truck's movement right now. */
export function control(world: World): 'immobile' | 'driver' | 'order' | 'coasting' {
  if (world.phase.name !== 'field' || expansionUnderWay(world)) return 'immobile'
  if (inSeat(world, 'driver')) return 'driver'
  // From the Operator in Scanner Mode, or from the Standing Order (autopilot.ts) with an empty Cab. Both drive the same.
  if (world.truck.route) return 'order'
  return 'coasting'
}

export function tickTruck(world: World): void {
  const { truck } = world
  switch (control(world)) {
    case 'immobile':
      truck.speed = 0
      bumpOutOfTheWay(world)
      return
    case 'driver': {
      const { forward, right } = inSeat(world, 'driver')!.input
      truck.heading += right * BALANCE.truckTurnRate * TICK * Math.min(1, Math.abs(truck.speed) / 5) * Math.sign(truck.speed)
      approachSpeed(world, forward * BALANCE.truckTopSpeed, BALANCE.truckAcceleration)
      break
    }
    case 'order':
      followRoute(world, BALANCE.truckTopSpeed / 2)
      break
    case 'coasting':
      approachSpeed(world, 0, BALANCE.truckCoastBraking)
  }
  const step = truck.speed * TICK
  const before = truck.position
  const moved = moveBody(world.city, before, vec(Math.sin(truck.heading) * step, 0, Math.cos(truck.heading) * step), truckShape(world))
  truck.position = moved.position
  // Scraping along a wall slows it to the speed it really went.
  if (moved.hitWall) truck.speed = Math.sign(truck.speed) * Math.min(Math.abs(truck.speed), Math.hypot(moved.position.x - before.x, moved.position.z - before.z) / TICK)
  bumpOutOfTheWay(world)
}

/** Drives through the route's points in turn, no faster than `cruising`. */
function followRoute(world: World, cruising: number): void {
  const { truck } = world
  const [next, after] = truck.route!
  if (!next) {
    truck.route = null
    return
  }
  const bearing = (from: Vec3, to: Vec3) => Math.atan2(to.x - from.x, to.z - from.z)
  const away = Math.hypot(next.x - truck.position.x, next.z - truck.position.z)
  if (away < 0.5) {
    truck.route!.shift()
    return
  }
  // It turns on the spot if it has to, and slows for corners, so it follows the route it was given.
  const off = turnBetween(truck.heading, bearing(truck.position, next))
  truck.heading += Math.max(-BALANCE.truckTurnRate * TICK, Math.min(BALANCE.truckTurnRate * TICK, off))
  const corner = after ? cruising * Math.max(0, Math.cos(turnBetween(bearing(truck.position, next), bearing(next, after)))) ** 2 : 0
  const stoppable = Math.sqrt(corner ** 2 + 2 * BALANCE.truckCoastBraking * away)
  approachSpeed(world, Math.min(cruising, stoppable) * Math.max(0, Math.cos(off)) ** 4, BALANCE.truckAcceleration)
}

/** The smallest turn from one heading to another: negative is left. */
const turnBetween = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from))

/** Nothing can be inside the Truck's outline. Being pushed doesn't hurt. */
function bumpOutOfTheWay(world: World): void {
  const { truck } = world
  const { radius, height } = truckShape(world)
  const bumped = (at: Vec3, shape: { radius: number; height: number }, aside: number): Vec3 => {
    const [x, z] = [at.x - truck.position.x, at.z - truck.position.z]
    const depth = radius + shape.radius - Math.hypot(x, z)
    if (depth <= 0 || at.y > truck.position.y + height) return at
    const way = Math.atan2(x, z) + aside
    return moveBody(world.city, at, vec(Math.sin(way) * depth, 0, Math.cos(way) * depth), shape).position
  }
  for (const { place } of world.players.values())
    if (place.at === 'foot') place.body.position = bumped(place.body.position, SHAPES.player, 0)
  // Slightly to one side, so a Robot walking straight at the Truck goes round it instead of pushing for ever.
  for (const e of world.entities.values())
    if (e.kind === 'enemy' || e.kind === 'unit') {
      const { x, y, z } = bumped(e.position, SHAPES.robot, 0.4)
      e.position = e.kind === 'unit' && UNITS[e.unit].flies ? vec(x, e.position.y, z) : vec(x, y, z)
    }
}

function approachSpeed(world: World, wanted: number, rate: number): void {
  const { truck } = world
  const change = rate * TICK
  truck.speed += Math.max(-change, Math.min(change, wanted - truck.speed))
}

// ---------- Where Modules are ----------

const SLOT = 1.4 // metres wide and long, 1 high
const CHASSIS = 1 // the Modules start this far off the ground

/** What a shot that reaches the Truck hits: the Module at that spot, or the Truck itself anywhere else. */
export function partHit(world: World, at: Vec3): Target {
  const { position, heading } = world.truck
  const { grid } = TRUCK_SIZES[world.truck.size]!
  const [x, z] = [at.x - position.x, at.z - position.z]
  const within = (metres: number, slots: number) => Math.max(0, Math.min(slots - 1, Math.floor(metres / SLOT + slots / 2)))
  const slot = vec(
    within(x * Math.cos(heading) - z * Math.sin(heading), grid.x),
    Math.min(grid.y - 1, Math.floor(at.y - position.y - CHASSIS)), // below zero is the wheels
    within(x * Math.sin(heading) + z * Math.cos(heading), grid.z),
  )
  const module = world.truck.modules.find((m) => m.state !== 'planned'
    && (['x', 'y', 'z'] as const).every((a) => slot[a] >= m.slot[a] && slot[a] < m.slot[a] + MODULES[m.kind].size[a]))
  return module ? { kind: 'module', id: module.id } : { kind: 'truck' }
}

/** The end of a turret's gun: on the roof, above its Turret Mount. */
export function turretPosition(world: World, turret: Module): Vec3 {
  const { position, heading } = world.truck
  const { grid } = TRUCK_SIZES[world.truck.size]!
  const x = (turret.slot.x + 0.5 - grid.x / 2) * SLOT
  const z = (turret.slot.z + 0.5 - grid.z / 2) * SLOT
  return vec(
    position.x + x * Math.cos(heading) + z * Math.sin(heading),
    position.y + truckShape(world).height + 0.5,
    position.z - x * Math.sin(heading) + z * Math.cos(heading),
  )
}

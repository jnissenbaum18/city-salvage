// The Truck's Standing Order: what it does by itself while nobody is in the Cab.
//
//   hold     stay put, and send idle armed Drones after enemies that come near (the default)
//   gather   drive to the nearest Wreckage the team can see, park beside it, and send idle Robots to break it down
//   patrol   drive round a loop of points, again and again
//
// The Truck drives, fights and takes damage exactly as it does with a player aboard. Only its decisions are simpler:
// a fixed command flow that only goes for Wreckage someone can see right now, and never Fabricates, builds or Researches. Anyone who sits in the Cab takes over at once, and it carries on
// when they leave. The Operator sets it from Scanner Mode.

import { distance, seconds, type EntityId, type Vec3 } from '../basics.ts'
import type { HandlersFor } from '../commands.ts'
import { findPath } from '../city/index.ts'
import { AUTOPILOT } from '../content/index.ts'
import { truckShape, type StandingOrder, type Unit, type World, type Wreckage, isHostile } from '../world.ts'
import { inSeat } from './cab.ts'
import { isRobot } from './units.ts'

/** True while the Standing Order is in charge: nobody in the Cab. */
export const onAutopilot = (world: World): boolean => !inSeat(world, 'driver') && !inSeat(world, 'passenger')

/** Decides where to go and what Units to send, once a second. Driving along the route is truck.ts's job. */
export function tickAutopilot(world: World): void {
  if (!onAutopilot(world) || world.tick % seconds(1) !== 0) return
  const { standing } = world.truck
  switch (standing.do) {
    case 'hold': return secure(world)
    case 'gather': return gather(world, standing)
    case 'patrol': return patrol(world, standing)
  }
}

// ---------- Hold ----------

/** Idle Combat Drones and Gunships go after the nearest enemy the team can see near the Truck. */
function secure(world: World): void {
  const near = AUTOPILOT.secureRadius + truckShape(world).radius
  let closest: { id: EntityId; d: number } | null = null
  for (const id of world.knowledge.observedEntities) {
    const e = world.entities.get(id)
    if (!isHostile(e) || e.kind === 'barricade' || (e.kind === 'stranded' && e.downed)) continue
    const d = distance(e.position, world.truck.position)
    if (d <= near && (!closest || d < closest.d)) closest = { id, d }
  }
  if (!closest) return
  for (const unit of idle(world)) if (unit.unit === 'combatDrone' || unit.unit === 'gunship') unit.order = { do: 'attack', target: closest.id }
}

// ---------- Gather ----------

function gather(world: World, standing: Extract<StandingOrder, { do: 'gather' }>): void {
  const current = standing.wreckage === null ? undefined : world.entities.get(standing.wreckage)
  const wreckage = current?.kind === 'wreckage' ? current : nearestSeenWreckage(world)
  standing.wreckage = wreckage?.id ?? null
  if (!wreckage) return

  const away = distance(wreckage.position, world.truck.position)
  if (away > AUTOPILOT.parkWithin) {
    // Drive over, unless it's already on the way.
    if (!world.truck.route) world.truck.route = findPath(world.city, world.truck.position, wreckage.position, truckShape(world))
    return
  }
  world.truck.route = null
  for (const robot of idle(world)) if (isRobot(robot) && robot.carrying.length === 0) robot.order = { do: 'gather', wreckage: wreckage.id }
}

/** Only what someone can see right now: a player would remember more. */
function nearestSeenWreckage(world: World): Wreckage | null {
  let best: Wreckage | null = null
  for (const id of world.knowledge.observedEntities) {
    const e = world.entities.get(id)
    if (e?.kind !== 'wreckage' || e.contents.length === 0) continue
    const d = distance(e.position, world.truck.position)
    if (d <= AUTOPILOT.gatherRange && (!best || d < distance(best.position, world.truck.position))) best = e
  }
  return best
}

// ---------- Patrol ----------

function patrol(world: World, standing: Extract<StandingOrder, { do: 'patrol' }>): void {
  if (world.truck.route) return
  const next = standing.points[standing.next]!
  if (distance(next, world.truck.position) < AUTOPILOT.parkWithin / 2) {
    standing.next = (standing.next + 1) % standing.points.length
    return
  }
  world.truck.route = findPath(world.city, world.truck.position, next, truckShape(world))
}

// ---------- Shared ----------

const idle = (world: World): Unit[] =>
  [...world.entities.values()].filter((e): e is Unit => e.kind === 'unit' && e.crew === null && e.order.do === 'idle')

export const autopilotCommands: HandlersFor<'setStandingOrder'> = {
  setStandingOrder(world, _player, { order }) {
    world.truck.route = null
    if (order.do !== 'patrol') {
      world.truck.standing = order.do === 'gather' ? { do: 'gather', wreckage: null } : { do: 'hold' }
      return null
    }
    if (order.points.length < 2) return 'A patrol needs at least two points'
    const shape = truckShape(world)
    const loop = [...order.points, order.points[0]!]
    for (let i = 1; i < loop.length; i++) if (!findPath(world.city, loop[i - 1]!, loop[i]!, shape)) return "The Truck can't get there"
    world.truck.standing = { do: 'patrol', points: order.points.map((p: Vec3) => ({ ...p })), next: 0 }
    return null
  },
}

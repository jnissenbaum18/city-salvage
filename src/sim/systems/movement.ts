// Bodies walking their paths, and not standing inside each other.

import { distance, TICK, ticks, type Point } from '../basics.ts'
import { bodyOf } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import { clearWalk, findPath, findPaths, standingSpot } from '../map/paths.ts'
import { canStand } from '../map/terrain.ts'
import { footingFor, groundFor, type Body, type Errand, type World } from '../world.ts'
import { snap } from './geometry.ts'
import { speedOf } from './stats.ts'

export type Trip = {
  body: Body
  to: Point
  errand: Errand
  /** Trips with the same key share one search. */
  shared: string
}

/** Finds paths, on the ground each body's Team knows. */
export function setOff(world: World, trips: readonly Trip[]): void {
  const groups = new Map<string, Trip[]>()
  for (const trip of trips) {
    const key = `${trip.body.team}:${trip.shared}`
    const group = groups.get(key)
    if (group) group.push(trip)
    else groups.set(key, [trip])
  }
  for (const group of groups.values()) {
    const ground = groundFor(world, group[0]!.body)
    const walkers = group.map(({ body, to }) => {
      const { radius } = bodyOf(body.kind)
      const wanted = { x: to.x, y: to.y }
      snap(world.map, wanted)
      return { from: body, radius, to: standingSpot(ground, wanted, radius, body) }
    })
    const paths = findPaths(ground, walkers)
    group.forEach(({ body, errand }, i) => {
      body.path = paths[i]!
      body.destination = body.path[body.path.length - 1] ?? null
      body.errand = errand
      body.heldUp = 0
    })
  }
}

export function halt(body: Body): void {
  body.path = []
  body.destination = null
  body.errand = null
  body.heldUp = 0
}

/** The end of the path: the errand stays, so that whoever sent it can tell it's over. */
function arrive(body: Body): void {
  body.path = []
  body.destination = null
  body.heldUp = 0
}

export function tickMovement(world: World): void {
  const bodies: Body[] = []
  for (const entity of world.entities.values()) if (entity.shape === 'body') bodies.push(entity)

  const before = bodies.map(({ x, y }) => ({ x, y }))
  for (const body of bodies) walk(world, body)
  separate(world, bodies)
  for (const body of bodies) snap(world.map, body)
  bodies.forEach((body, i) => noticeHeldUp(world, body, before[i]!))
}

export { speedOf }

function walk(world: World, body: Body): void {
  let left = speedOf(world, body) * TICK
  while (left > 1e-6 && body.path.length > 0) {
    const next = body.path[0]!
    const away = distance(body, next)
    const step = Math.min(left, away)
    if (away > 1e-6) {
      const to = { x: body.x + ((next.x - body.x) / away) * step, y: body.y + ((next.y - body.y) / away) * step }
      body.facing = Math.atan2(next.y - body.y, next.x - body.x)
      if (!slide(world, body, to)) return
    }
    left -= step
    const last = body.path.length === 1
    if (distance(body, next) > (last ? TUNING.arriveWithin : 1)) return
    body.path.shift()
    if (last) arrive(body)
  }
}

/** Moves there, or along whatever is in the way. */
function slide(world: World, body: Body, to: Point): boolean {
  const { radius } = bodyOf(body.kind)
  const footing = footingFor(world, body)
  for (const option of [to, { x: to.x, y: body.y }, { x: body.x, y: to.y }]) {
    if (!canStand(footing, option, radius)) continue
    body.x = option.x
    body.y = option.y
    return true
  }
  return false
}

/** Which way `b` goes from exactly on top of `a`: each back the way its Team came, and a monster the other way. */
function apart(world: World, a: Body, b: Body): number {
  if (a.team !== null) return world.teams[a.team].forward
  if (b.team !== null) return -world.teams[b.team].forward
  return a.post.x * 2 < world.map.width * world.map.tile ? 1 : -1
}

/**
 * Overlapping bodies push each other apart, a little sideways too so that head-on walkers get past. The bigger
 * moves less. Every push is worked out before any is made, so the order bodies are listed in changes nothing.
 */
function separate(world: World, bodies: Body[]): void {
  const radii = bodies.map((body) => bodyOf(body.kind).radius)
  const px = new Float64Array(bodies.length)
  const py = new Float64Array(bodies.length)
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i]!
    const ra = radii[i]!
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j]!
      const rb = radii[j]!
      const room = ra + rb
      const dx = b.x - a.x
      if (dx >= room || dx <= -room) continue
      const dy = b.y - a.y
      if (dy >= room || dy <= -room) continue
      const away = Math.hypot(dx, dy)
      if (away >= room) continue
      const ux = away > 0.01 ? dx / away : apart(world, a, b)
      const uy = away > 0.01 ? dy / away : 0
      const forA = (rb * rb) / (ra * ra + rb * rb)
      const x = (room - away) * (ux + uy * TUNING.pushSideways)
      const y = (room - away) * (uy - ux * TUNING.pushSideways)
      px[i]! -= x * forA
      py[i]! -= y * forA
      px[j]! += x * (1 - forA)
      py[j]! += y * (1 - forA)
    }
  }
  bodies.forEach((body, i) => {
    const x = px[i]!
    const y = py[i]!
    if ((!x && !y) || bodyOf(body.kind).speed === 0) return
    // in a crowd the pushes add up: never more than its own width in a tick
    const scale = Math.min(1, radii[i]! / Math.hypot(x, y))
    slide(world, body, { x: body.x + x * scale, y: body.y + y * scale })
  })
}

function noticeHeldUp(world: World, body: Body, before: Point): void {
  const goal = body.destination
  if (!goal) return
  const next = body.path[0] ?? goal
  const gained = distance(before, next) - distance(body, next)
  const step = speedOf(world, body) * TICK
  body.heldUp = gained < step * TUNING.heldUpBelow ? body.heldUp + TICK : Math.max(0, body.heldUp - TICK * TUNING.heldUpRecovers)
  if (body.heldUp < TUNING.heldUpSeconds) return
  if (distance(body, goal) < TUNING.heldUpWithin && body.path.length <= 1) arrive(body)
  else findAnother(world, body, goal) // pushed off its path
}

function findAnother(world: World, body: Body, goal: Point): void {
  const ground = groundFor(world, body)
  const { radius } = bodyOf(body.kind)
  body.path = findPath(ground, body, standingSpot(ground, goal, radius, body), radius)
  body.destination = body.path[body.path.length - 1] ?? null
  body.heldUp = 0
  body.searchAt = world.tick + ticks(TUNING.fight.retry)
}

/** After a Team learns of a building: whoever was about to walk through it finds a way round. */
export function reroute(world: World, team: number): void {
  for (const body of world.entities.values()) {
    if (body.shape !== 'body' || body.team !== team || !body.destination) continue
    const ground = groundFor(world, body)
    const { radius } = bodyOf(body.kind)
    let here: Point = body
    for (const corner of body.path) {
      if (!clearWalk(ground, here, corner, radius)) {
        findAnother(world, body, body.destination)
        break
      }
      here = corner
    }
  }
}

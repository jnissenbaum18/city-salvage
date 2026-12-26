// Bodies walking where they're told, and not standing inside each other.

import { distance, TICK, type Point } from '../basics.ts'
import { bodyOf } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import { findPaths, standingSpot } from '../map/paths.ts'
import { canStand } from '../map/terrain.ts'
import type { Body, World } from '../world.ts'

/** One Order to any number of bodies is one search. */
export function moveTo(world: World, bodies: readonly Body[], wanted: Point): void {
  const walkers = bodies.map((body) => {
    const { radius } = bodyOf(body.kind)
    return { from: body, radius, to: standingSpot(world.terrain, wanted, radius, body) }
  })
  const paths = findPaths(world.terrain, walkers)
  bodies.forEach((body, i) => {
    body.path = paths[i]!
    body.destination = body.path[body.path.length - 1] ?? null
    body.heldUp = 0
  })
}

export function stop(body: Body): void {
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
  bodies.forEach((body, i) => noticeHeldUp(world, body, before[i]!))
}

function walk(world: World, body: Body): void {
  let left = bodyOf(body.kind).speed * TICK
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
    if (last) stop(body)
  }
}

/** Moves there, or along whatever is in the way. */
function slide(world: World, body: Body, to: Point): boolean {
  const { radius } = bodyOf(body.kind)
  for (const option of [to, { x: to.x, y: body.y }, { x: body.x, y: to.y }]) {
    if (!canStand(world.terrain, option, radius)) continue
    body.x = option.x
    body.y = option.y
    return true
  }
  return false
}

/** Overlapping bodies push each other apart, a little sideways too so that head-on walkers get past. */
function separate(world: World, bodies: Body[]): void {
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i]!
      const b = bodies[j]!
      const room = bodyOf(a.kind).radius + bodyOf(b.kind).radius
      const away = distance(a, b)
      if (away >= room) continue
      const ux = away > 0.01 ? (b.x - a.x) / away : 1
      const uy = away > 0.01 ? (b.y - a.y) / away : 0
      const push = (room - away) / 2
      const px = push * (ux + uy * TUNING.pushSideways)
      const py = push * (uy - ux * TUNING.pushSideways)
      slide(world, a, { x: a.x - px, y: a.y - py })
      slide(world, b, { x: b.x + px, y: b.y + py })
    }
  }
}

function noticeHeldUp(world: World, body: Body, before: Point): void {
  const goal = body.destination
  if (!goal) return
  const next = body.path[0] ?? goal
  const gained = distance(before, next) - distance(body, next)
  const step = bodyOf(body.kind).speed * TICK
  body.heldUp = gained < step * TUNING.heldUpBelow ? body.heldUp + TICK : Math.max(0, body.heldUp - TICK * TUNING.heldUpRecovers)
  if (body.heldUp < TUNING.heldUpSeconds) return
  if (distance(body, goal) < TUNING.heldUpWithin && body.path.length <= 1) stop(body)
  else moveTo(world, [body], goal) // pushed off its path: find another
}

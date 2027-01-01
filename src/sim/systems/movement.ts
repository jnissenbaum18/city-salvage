// Bodies walking their paths, and not standing inside each other.

import { distance, TICK, ticks, type Point } from '../basics.ts'
import { bodyOf } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import { clearWalk, findPath, findPaths, standingSpot } from '../map/paths.ts'
import { canStand } from '../map/terrain.ts'
import { footingFor, groundFor, type Body, type Errand, type World } from '../world.ts'
import { snap } from './geometry.ts'
import { pacesOf } from './marching.ts'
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
  const paces = pacesOf(world, bodies)
  const paceOf = (body: Body): number => paces.get(body) ?? speedOf(world, body)
  for (const body of bodies) walk(world, body, paceOf(body))
  separate(world, bodies)
  for (const body of bodies) snap(world.map, body)
  bodies.forEach((body, i) => noticeHeldUp(world, body, before[i]!, paceOf(body)))
}

export { speedOf }

function walk(world: World, body: Body, speed: number): void {
  let left = speed * TICK
  while (left > 1e-6 && body.path.length > 0) {
    const next = body.path[0]!
    const away = distance(body, next)
    const step = Math.min(left, away)
    if (away > 1e-6) {
      const to = { x: body.x + ((next.x - body.x) / away) * step, y: body.y + ((next.y - body.y) / away) * step }
      body.facing = Math.atan2(next.y - body.y, next.x - body.x)
      const toward = (from: number, wanted: number): number => from + Math.max(-step, Math.min(step, wanted - from))
      if (!slide(world, body, to, { x: toward(body.x, next.x), y: toward(body.y, next.y) })) return
    }
    left -= step
    const last = body.path.length === 1
    if (distance(body, next) > (last ? TUNING.arriveWithin : 1)) return
    body.path.shift()
    if (last) arrive(body)
  }
}

/**
 * Moves there, or along whatever is in the way: as far as `along`. A walker goes along it with its whole step, as a body
 * as wide as a gap has to get right to its middle, and would take forever with only the sideways part of one.
 */
function slide(world: World, body: Body, to: Point, along: Point = to): boolean {
  const { radius } = bodyOf(body.kind)
  const footing = footingFor(world, body)
  for (const option of [to, { x: along.x, y: body.y }, { x: body.x, y: along.y }]) {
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
 * moves less, but nobody shoves an enemy that stands its ground. Every push is worked out before any is made, so the order bodies are listed in changes nothing.
 */
function separate(world: World, bodies: Body[]): void {
  const radii = bodies.map((body) => bodyOf(body.kind).radius)
  const near = closePairs(bodies, radii)
  for (let push = 0; push < TUNING.pushes; push++) pushApart(world, bodies, radii, near, push === 0)
}

/** Who could touch whom this tick, by place in the list, so that pushing more than once costs little more. */
function closePairs(bodies: readonly Body[], radii: readonly number[]): number[] {
  const { elbowRoom, pushes } = TUNING
  const pairs: number[] = []
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i]!
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j]!
      // each push moves neither of them further than its own width
      const room = (radii[i]! + radii[j]!) * pushes + elbowRoom.above
      if (Math.abs(b.x - a.x) < room && Math.abs(b.y - a.y) < room) pairs.push(i, j)
    }
  }
  return pairs
}

/** Whether both are on their way somewhere, not after an enemy, and against each other. */
function passEachOther(a: Body, b: Body): boolean {
  if (a.errand === 'chase' || b.errand === 'chase') return false
  const toA = a.path[0]
  const toB = b.path[0]
  return !!toA && !!toB && (toA.x - a.x) * (toB.x - b.x) + (toA.y - a.y) * (toB.y - b.y) < 0
}

/**
 * Whether the first is walking into an enemy that stands still: it gets no further, and has to go round or fight. Only
 * abilities shove anyone out of the way, and a Breakthrough is one.
 */
const blockedBy = (walker: Body, other: Body, tick: number): boolean =>
  (walker.team === null || walker.team !== other.team) && walker.path.length > 0 && other.path.length === 0 && walker.under.breakthrough <= tick

/** Whether the first is on its way, not after an enemy, and the other stands still. Its elbow room would close the way past between it and a wall. */
const goesPast = (walker: Body, other: Body): boolean => walker.path.length > 0 && walker.errand !== 'chase' && other.path.length === 0

function pushApart(world: World, bodies: readonly Body[], radii: readonly number[], pairs: readonly number[], sideways: boolean): void {
  const px = new Float64Array(bodies.length)
  const py = new Float64Array(bodies.length)
  const { beside, above } = TUNING.elbowRoom
  for (let n = 0; n < pairs.length; n += 2) {
    const i = pairs[n]!
    const j = pairs[n + 1]!
    const a = bodies[i]!
    const b = bodies[j]!
    const ra = radii[i]!
    const rb = radii[j]!
    const team = a.team !== null && a.team === b.team
    const passing = team && passEachOther(a, b)
    // they squeeze past, or a lane one tile wide would jam
    if (passing && !sideways) continue
    const friends = team && !passing && !goesPast(a, b) && !goesPast(b, a)
    const most = ra + rb + (friends ? above : 0)
    const dx = b.x - a.x
    if (dx >= most || dx <= -most) continue
    const dy = b.y - a.y
    if (dy >= most || dy <= -most) continue
    const away = Math.hypot(dx, dy)
    const room = friends && away > 0.01 ? ra + rb + beside + (above - beside) * (Math.abs(dy) / away) : ra + rb
    if (away >= room) continue
    const ux = away > 0.01 ? dx / away : apart(world, a, b)
    const uy = away > 0.01 ? dy / away : 0
    const share = (rb * rb) / (ra * ra + rb * rb)
    // whoever is blocked gives way no faster than it would have, or it's pressed into the friends behind it
    const forA = blockedBy(b, a, world.tick) ? 0 : share
    const forB = blockedBy(a, b, world.tick) ? 0 : 1 - share
    const aside = sideways ? TUNING.pushSideways : 0
    const x = (room - away) * (ux + uy * aside)
    const y = (room - away) * (uy - ux * aside)
    px[i]! -= x * forA
    py[i]! -= y * forA
    px[j]! += x * forB
    py[j]! += y * forB
  }
  bodies.forEach((body, i) => {
    const x = px[i]!
    const y = py[i]!
    if ((!x && !y) || bodyOf(body.kind).speed === 0 || body.under.standFast > world.tick) return
    // in a crowd the pushes add up: never more than its own width in a tick
    const scale = Math.min(1, radii[i]! / Math.hypot(x, y))
    slide(world, body, { x: body.x + x * scale, y: body.y + y * scale })
  })
}

function noticeHeldUp(world: World, body: Body, before: Point, speed: number): void {
  const goal = body.destination
  if (!goal) return
  const next = body.path[0] ?? goal
  const gained = distance(before, next) - distance(body, next)
  const step = speed * TICK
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

/**
 * After a Team learns of a building, rocks or a Node: whoever was about to walk through finds a way round. Those sent
 * somewhere together look for it together, since an army going where nobody has been meets something new all the time.
 */
export function reroute(world: World, team: number): void {
  const trips: Trip[] = []
  for (const body of world.entities.values()) {
    if (body.shape !== 'body' || body.team !== team || !body.destination) continue
    const ground = groundFor(world, body)
    const { radius } = bodyOf(body.kind)
    let here: Point = body
    for (const corner of body.path) {
      if (!clearWalk(ground, here, corner, radius)) {
        trips.push(onward(body, body.destination))
        break
      }
      here = corner
    }
  }
  setOffAgain(world, trips)
}

/** After a Team sees that thorns are gone: whoever was on the way to somewhere behind them, and had to settle for less, goes all the way. */
export function goOn(world: World, team: number): void {
  const trips: Trip[] = []
  for (const body of world.entities.values()) {
    if (body.shape !== 'body' || body.team !== team || !body.destination || body.errand !== 'task') continue
    const { task } = body
    if ((task.do === 'move' || task.do === 'attackMove') && distance(body.destination, task.to) > world.map.tile) trips.push(onward(body, body.destination))
  }
  setOffAgain(world, trips)
}

function onward(body: Body, destination: Point): Trip {
  const { task } = body
  const marching = task.do === 'move' || task.do === 'attackMove' ? task : null
  const march = marching?.march
  // to where it was sent, and not to where it last had to settle for: seen bit by bit, rocks would push that along ahead of it
  const to = marching && body.errand === 'task' ? marching.to : destination
  return { body, to, errand: body.errand ?? 'task', shared: march === undefined ? `round${body.id}` : `march${march}` }
}

function setOffAgain(world: World, trips: readonly Trip[]): void {
  setOff(world, trips)
  for (const { body } of trips) body.searchAt = world.tick + ticks(TUNING.fight.retry)
}

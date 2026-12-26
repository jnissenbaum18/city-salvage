// Champions walking where they're told, and not standing inside each other.

import { distance, TICK, type Point } from '../basics.ts'
import { TUNING } from '../content/tuning.ts'
import { UNITS } from '../content/units.ts'
import { findPath, standingSpot } from '../map/paths.ts'
import { canStand } from '../map/terrain.ts'
import type { Champion, World } from '../world.ts'

const { speed, radius } = UNITS.champion

export function moveTo(world: World, champion: Champion, wanted: Point): void {
  const goal = standingSpot(world.terrain, wanted, radius, champion)
  champion.path = findPath(world.terrain, champion, goal, radius)
  champion.destination = champion.path[champion.path.length - 1] ?? null
  champion.heldUp = 0
}

export function stop(champion: Champion): void {
  champion.path = []
  champion.destination = null
  champion.heldUp = 0
}

export function tickMovement(world: World): void {
  const champions: Champion[] = []
  for (const entity of world.entities.values()) if (entity.kind === 'champion') champions.push(entity)

  const before = champions.map(({ x, y }) => ({ x, y }))
  for (const champion of champions) walk(world, champion)
  separate(world, champions)
  champions.forEach((champion, i) => noticeHeldUp(world, champion, before[i]!))
}

function walk(world: World, champion: Champion): void {
  let left = speed * TICK
  while (left > 1e-6 && champion.path.length > 0) {
    const next = champion.path[0]!
    const away = distance(champion, next)
    const step = Math.min(left, away)
    if (away > 1e-6) {
      const to = { x: champion.x + ((next.x - champion.x) / away) * step, y: champion.y + ((next.y - champion.y) / away) * step }
      champion.facing = Math.atan2(next.y - champion.y, next.x - champion.x)
      if (!slide(world, champion, to)) return
    }
    left -= step
    const last = champion.path.length === 1
    if (distance(champion, next) > (last ? TUNING.arriveWithin : 1)) return
    champion.path.shift()
    if (last) stop(champion)
  }
}

/** Moves there, or along whatever is in the way. */
function slide(world: World, champion: Champion, to: Point): boolean {
  for (const option of [to, { x: to.x, y: champion.y }, { x: champion.x, y: to.y }]) {
    if (!canStand(world.terrain, option, radius)) continue
    champion.x = option.x
    champion.y = option.y
    return true
  }
  return false
}

/** Overlapping bodies push each other apart, a little sideways too so that head-on walkers get past. */
function separate(world: World, champions: Champion[]): void {
  for (let i = 0; i < champions.length; i++) {
    for (let j = i + 1; j < champions.length; j++) {
      const a = champions[i]!
      const b = champions[j]!
      const away = distance(a, b)
      if (away >= radius * 2) continue
      const ux = away > 0.01 ? (b.x - a.x) / away : 1
      const uy = away > 0.01 ? (b.y - a.y) / away : 0
      const push = (radius * 2 - away) / 2
      const px = push * (ux + uy * TUNING.pushSideways)
      const py = push * (uy - ux * TUNING.pushSideways)
      slide(world, a, { x: a.x - px, y: a.y - py })
      slide(world, b, { x: b.x + px, y: b.y + py })
    }
  }
}

function noticeHeldUp(world: World, champion: Champion, before: Point): void {
  const goal = champion.destination
  if (!goal) return
  const next = champion.path[0] ?? goal
  const gained = distance(before, next) - distance(champion, next)
  champion.heldUp = gained < speed * TICK * TUNING.heldUpBelow ? champion.heldUp + TICK : Math.max(0, champion.heldUp - TICK * TUNING.heldUpRecovers)
  if (champion.heldUp < TUNING.heldUpSeconds) return
  if (distance(champion, goal) < TUNING.heldUpWithin && champion.path.length <= 1) stop(champion)
  else moveTo(world, champion, goal) // pushed off its path: find another
}

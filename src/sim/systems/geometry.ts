// Distances between things of either shape, and ties broken the same way for both Teams.

import { distance, type Point } from '../basics.ts'
import { bodyOf, buildingOf } from '../content/kinds.ts'
import type { Grid } from '../map/shape.ts'
import type { Entity } from '../world.ts'

export { snap } from '../shared/standing.ts'

/** Near enough to equal. */
export const SAME = 1e-6

/** From a point to the edge of a thing. */
export function gapTo(grid: Grid, from: Point, thing: Entity): number {
  if (thing.shape === 'body') {
    const { radius, girth = radius } = bodyOf(thing.kind)
    return distance(from, thing) - girth
  }
  const half = (buildingOf(thing.kind).size * grid.tile) / 2
  return Math.hypot(Math.max(0, Math.abs(from.x - thing.x) - half), Math.max(0, Math.abs(from.y - thing.y) - half))
}

/** Whether `a` wins a tie with `b` for someone facing `forward`. Turned half round, the answer is the same. */
export function wins(a: Point, b: Point, forward: number): boolean {
  const across = (a.x - b.x) * forward
  if (Math.abs(across) > SAME) return across > 0
  return (a.y - b.y) * forward > SAME
}

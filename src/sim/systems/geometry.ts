// Distances between things of either shape, and ties broken the same way for both Teams.

import { distance, type Point } from '../basics.ts'
import { bodyOf, buildingOf } from '../content/kinds.ts'
import type { Grid } from '../map/shape.ts'
import type { GameMap } from '../map/types.ts'
import { barrierAt, indexOf, onGrid, surveyOf, tileUnder } from '../shared/tiles.ts'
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

const STEP = 4 // pixels between looks along a throw

/** How far someone jumping or thrown from one point toward another gets before a mountain, a river or thorns stop it. Rocks and Nodes don't, nor thorns a monster. */
export function clearFlight(map: GameMap, from: Point, to: Point, monster = false): number {
  const length = distance(from, to)
  if (!map.mountains.length && !map.rivers.length && !map.thorns.length) return length
  const survey = surveyOf(map)
  for (let far = STEP; far < length + STEP; far += STEP) {
    const share = Math.min(1, far / length)
    const under = tileUnder(map, { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share })
    if (!onGrid(map, under)) return far - STEP
    const barrier = barrierAt(survey, indexOf(map, under))
    if (barrier === 'mountain' || barrier === 'river' || (barrier === 'thorns' && !monster)) return far - STEP
  }
  return length
}

/** Whether `a` wins a tie with `b` for someone facing `forward`. Turned half round, the answer is the same. */
export function wins(a: Point, b: Point, forward: number): boolean {
  const across = (a.x - b.x) * forward
  if (Math.abs(across) > SAME) return across > 0
  return (a.y - b.y) * forward > SAME
}

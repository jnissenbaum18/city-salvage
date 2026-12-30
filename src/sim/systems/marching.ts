// How a group sent to fight keeps its rows on the way: the front sets the pace, and whoever is ahead of its place slows down for the rest.

import { distance, type Point } from '../basics.ts'
import { TUNING } from '../content/tuning.ts'
import { frontOf, rowOf } from '../shared/formation.ts'
import type { Body, World } from '../world.ts'
import { SAME } from './geometry.ts'
import { speedOf } from './stats.ts'

/** Speeds for those on an attack-move with others. Nothing here depends on the order they're listed in. */
export function pacesOf(world: World, bodies: readonly Body[]): Map<Body, number> {
  const marches = new Map<number, Body[]>()
  for (const body of bodies) {
    // whoever has met something to fight goes its own way
    if (body.task.do !== 'attackMove' || body.task.march === undefined || body.errand !== 'task' || !body.destination) continue
    const group = marches.get(body.task.march)
    if (group) group.push(body)
    else marches.set(body.task.march, [body])
  }
  const paces = new Map<Body, number>()
  for (const group of marches.values()) if (group.length > 1) keepRows(world, group, paces)
  return paces
}

function keepRows(world: World, group: readonly Body[], paces: Map<Body, number>): void {
  const { waits, waitsWithin, straggler } = TUNING.rows
  // nobody waits for the slowed or stunned
  const able = group.filter((body) => body.slowUntil <= world.tick && body.stunUntil <= world.tick)
  const front = frontOf(able.map(({ kind }) => kind))
  if (!front) return
  const pace = Math.min(...able.filter(({ kind }) => rowOf(kind) === front).map((body) => speedOf(world, body)))
  // each has a place of its own to get to, so with as far to go as each other they're in their rows
  const left = new Map(group.map((body) => [body, stillToWalk(body)]))
  // siege engines are at the back, and slower than all the rest: they come after
  const keepsUp = able.filter((body) => speedOf(world, body) >= pace - SAME).map((body) => left.get(body)!)
  const first = Math.min(...keepsUp)
  const last = Math.max(...keepsUp.filter((far) => far <= first + straggler))
  const middle = (first + last) / 2
  for (const body of group) {
    const ahead = middle - left.get(body)!
    if (ahead < middle - last - SAME) continue
    // and whoever is behind hurries, if it can
    paces.set(body, Math.min(speedOf(world, body), pace * Math.max(waits, 1 + (ahead > 0 ? -1 : 1) * (Math.abs(ahead) / waitsWithin) * (1 - waits))))
  }
}

function stillToWalk(body: Body): number {
  let here: Point = body
  let far = 0
  for (const corner of body.path) {
    far += distance(here, corner)
    here = corner
  }
  return far
}

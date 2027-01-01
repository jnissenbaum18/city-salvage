// How a group marching Together keeps its rows on the way: the slowest sets the pace, and whoever is ahead of its place slows down for the rest.

import { distance, type Point } from '../basics.ts'
import { TUNING } from '../content/tuning.ts'
import { rowOf } from '../shared/formation.ts'
import type { Body, World } from '../world.ts'
import { isArmy } from './formations.ts'
import { SAME } from './geometry.ts'
import { speedOf } from './stats.ts'

/** Speeds for those marching Together with others. Nothing here depends on the order they're listed in. */
export function pacesOf(world: World, bodies: readonly Body[]): Map<Body, number> {
  const marches = new Map<string, Body[]>()
  for (const body of bodies) {
    const { task } = body
    if (!body.together || !body.destination || (task.do !== 'move' && task.do !== 'attackMove' && task.do !== 'attack') || task.march === undefined) continue
    // whoever has met something to fight, or nearly reached what it was sent after, goes its own way
    if (task.do === 'attack' ? task.lag === undefined || stillToWalk(body) < TUNING.rows.breaksOff : body.errand !== 'task' || task.facing === undefined) continue
    // nobody waits for those who stand fast, and those who rush leave the rest behind
    if (body.under.standFast > world.tick || body.under.breakthrough > world.tick) continue
    const key = `${task.march}${body.under.rush > world.tick ? ' rush' : ''}`
    const group = marches.get(key)
    if (group) group.push(body)
    else marches.set(key, [body])
  }
  const paces = new Map<Body, number>()
  for (const group of marches.values()) if (group.length > 1 && group.some(isArmy)) keepRows(world, group, paces)
  return paces
}

function keepRows(world: World, group: readonly Body[], paces: Map<Body, number>): void {
  const { waits, waitsWithin, straggler } = TUNING.rows
  // nobody waits for the slowed or stunned
  const able = group.filter((body) => body.slowUntil <= world.tick && body.stunUntil <= world.tick)
  if (!able.length) return
  // nor for siege engines, unless that's all they are: they're slower than all the rest, and come after
  const others = able.filter(({ kind }) => rowOf(kind) !== 'siege')
  const pace = Math.min(...(others.length ? others : able).map((body) => speedOf(world, body)))
  // each has a place of its own to get to, so with as far to go as each other they're in their rows
  const left = new Map(group.map((body) => [body, stillToWalk(body) - (body.task.do === 'attack' ? body.task.lag! : 0)]))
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

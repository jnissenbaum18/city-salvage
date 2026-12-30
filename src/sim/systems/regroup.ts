// Changing formation, and which way a group in rows faces when it's sent on.
//
// Nobody walks further than they have to: a new formation goes where the old one stands or is going, facing as it did,
// and whoever is fighting goes on fighting.

import { distance, ticks, type Point, type TeamId } from '../basics.ts'
import { FORMING, type FormationKind } from '../content/formations.ts'
import { TUNING } from '../content/tuning.ts'
import { gathered, standInRows } from '../shared/formation.ts'
import type { Body, Rows, World } from '../world.ts'
import { isArmy } from './formations.ts'
import { halt, setOff, type Trip } from './movement.ts'

/** Sums of these come out the same in any order, and opposite for the other Team. */
const even = (value: number): number => (Math.sign(value) * Math.round(Math.abs(value) * 1024)) / 1024

/** From the middle of a group to a place: how far, and which way. */
export function wayTo(bodies: readonly Body[], to: Point): { far: number; way: Point } {
  let x = 0
  let y = 0
  for (const body of bodies) {
    x += even(to.x - body.x)
    y += even(to.y - body.y)
  }
  const all = Math.hypot(x, y)
  return { far: all / bodies.length, way: all > 0 ? { x: x / all, y: y / all } : { x: 0, y: 0 } }
}

/** The way their rows face, if most of them stand in rows and those agree. */
function facing(bodies: readonly Body[]): Point | undefined {
  let x = 0
  let y = 0
  let count = 0
  for (const { rows } of bodies) {
    if (!rows) continue
    x += even(rows.ahead.x)
    y += even(rows.ahead.y)
    count++
  }
  const all = Math.hypot(x, y)
  return count * 2 > bodies.length && all > count * 0.9 ? { x: x / all, y: y / all } : undefined
}

/**
 * The way they go on facing, or nothing if they turn to where they're going. A nudge never turns them, and nor does
 * walking back: turning round would have everyone change places, and leave the shooters nearest whoever they're leaving.
 */
export function keepsFacing(bodies: readonly Body[], to: Point, fighting: boolean): Point | undefined {
  const ahead = facing(bodies)
  if (!ahead) return undefined
  const { far, way } = wayTo(bodies, to)
  return far <= FORMING.nudge || (!fighting && way.x * ahead.x + way.y * ahead.y < -0.2) ? ahead : undefined
}

export function changeFormation(world: World, team: TeamId, bodies: readonly Body[], formation: FormationKind | undefined, together: boolean | undefined): void {
  const army = bodies.filter(isArmy)
  let changed = false
  for (const body of army) {
    const next = { formation: formation ?? body.formation, together: together ?? body.together }
    if (next.formation === body.formation && next.together === body.together) continue
    Object.assign(body, next)
    body.formedUntil = 0
    body.formsAt = world.tick + ticks(FORMING.change)
    changed ||= next.together
  }
  if (changed) reform(world, team, army.filter((body) => body.together))
}

type Group = { bodies: Body[]; to: Point; from?: Point | undefined; ahead?: Point | undefined }

/** Everyone to a place in the new formation: along the way they were sent, or where they stand. */
function reform(world: World, team: TeamId, bodies: readonly Body[]): void {
  const sent = new Map<string, Body[]>()
  const standing: Body[] = []
  for (const body of bodies) {
    const { task, rows } = body
    const march = task.do === 'move' || task.do === 'attackMove' ? task.march : undefined
    const key = rows?.to ? `rows ${rows.march}` : march === undefined ? null : `march ${march}`
    if (key) sent.set(key, [...(sent.get(key) ?? []), body])
    else if (task.do === 'idle' || task.do === 'hold') standing.push(body)
  }
  const { forward, ground } = world.teams[team]
  const groups: Group[] = [...sent.values()].map((some) => {
    const { rows } = some[0]!
    if (rows?.to) return { bodies: some, to: rows.to, from: rows.from, ahead: rows.ahead }
    return { bodies: some, to: middleOf(world, some.map(({ task, post }) => (task.do === 'move' || task.do === 'attackMove' ? task.to : post))) }
  })
  for (const some of gathered(standing.map(({ post }) => post), FORMING.near)) {
    const group = some.map((i) => standing[i]!)
    groups.push({ bodies: group, to: middleOf(world, group.map(({ post }) => post)), ahead: facing(group) ?? { x: forward, y: 0 } })
  }

  const trips: Trip[] = []
  for (const group of groups) {
    if (group.bodies.length < 2) continue
    const { places, ahead, facing } = standInRows(ground, group.bodies, group.to, group.from, forward, group.ahead)
    const march = ++world.marches
    group.bodies.forEach((body, i) => {
      const place = places[i]!
      const { task } = body
      body.rows = { march, ahead, to: group.to, ...(group.from && { from: group.from }) } satisfies Rows
      if (task.do === 'move' || task.do === 'attackMove') {
        body.task = { do: task.do, to: place, march, facing }
        if (body.errand !== 'chase') trips.push({ body, to: place, errand: 'task', shared: `form ${march}` })
        return
      }
      if (task.do === 'idle') body.task = { do: 'idle', facing, tidyUntil: world.tick + ticks(TUNING.rows.tidyFor) }
      body.post = { x: place.x, y: place.y }
      body.searchAt = 0
      if (body.errand === 'home') halt(body)
    })
  }
  setOff(world, trips)
}

/** From the middle of the map, so that it rounds the same for both Teams. */
function middleOf({ map }: World, places: readonly Point[]): Point {
  const x0 = (map.width * map.tile) / 2
  const y0 = (map.height * map.tile) / 2
  return {
    x: x0 + places.reduce((sum, { x }) => sum + even(x - x0), 0) / places.length,
    y: y0 + places.reduce((sum, { y }) => sum + even(y - y0), 0) / places.length,
  }
}

/** For a group sent to attack one thing: how much further each has to go than the first, up to where nobody waits for it. */
export function lags(bodies: readonly Body[], target: Point): number[] {
  const far = bodies.map((body) => distance(body, target))
  const first = Math.min(...far)
  return far.map((it) => Math.min(it - first, TUNING.rows.straggler / 2))
}

// Changing formation.
//
// Nobody walks further than they have to: a new formation goes where the old one stands or is going, facing as it did,
// and whoever is fighting goes on fighting.

import { distance, ticks, type Point, type TeamId } from '../basics.ts'
import { FORMING, type FormationKind } from '../content/formations.ts'
import { TUNING } from '../content/tuning.ts'
import { gathered, standInRows } from '../shared/formation.ts'
import { even, facingOf, type Sent } from '../shared/sending.ts'
import type { Body, Rows, World } from '../world.ts'
import { isArmy } from './formations.ts'
import { halt, setOff, type Trip } from './movement.ts'

/** As the shared rules ask for it. */
export const asSent = (body: Body): Sent => ({ kind: body.kind, x: body.x, y: body.y, formation: body.formation, together: body.together, ahead: body.rows?.ahead ?? null })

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
    groups.push({ bodies: group, to: middleOf(world, group.map(({ post }) => post)), ahead: facingOf(group.map(asSent)) ?? { x: forward, y: 0 } })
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

// Waves, as a computer player knows them: from its View and the public map, like anybody.

import { distance, type Point } from '../sim/basics.ts'
import { kindOf } from '../sim/content/kinds.ts'
import { areaCentre } from '../sim/map/shape.ts'
import type { Known } from '../sim/shared/known.ts'
import type { Seen } from '../sim/view.ts'
import type { Atlas } from './atlas.ts'
import type { Look } from './mind.ts'
import { AI } from './tuning.ts'

/** Monsters this near its Core that aren't standing at a Camp are a wave's, or have followed somebody home. */
export function raidersNear({ view, map }: Known, core: Point, within: number): Seen[] {
  if (view.wave.number === 1) return []
  const camps = map.camps.map((camp) => areaCentre(map, { x: camp.x, y: camp.y, w: 1, h: 1 }))
  return view.entities.filter(
    (it) => it.team === null && it.kind !== 'bigMonster' && distance(it, core) < within && !camps.some((camp) => distance(it, camp) < AI.waves.atCamp),
  )
}

/** What one is worth in a fight, in population. */
export const raiderSize = (it: Seen): number => kindOf(it.kind).value / kindOf('grunt').value

/** While a wave is on its way: where to wait for it, between the Core and where it comes from. */
export function meetWave({ known, atlas }: { known: Known; atlas: Atlas }): Point | null {
  const { coming } = known.view.wave
  if (!coming) return null
  const { core } = atlas
  const away = Math.max(1, distance(coming.from, core))
  const out = Math.min(1, AI.waves.meet / away)
  return { x: core.x + (coming.from.x - core.x) * out, y: core.y + (coming.from.y - core.y) * out }
}

/** Whoever is at home and has nothing to do waits there. */
export function waitForWave({ send, idle }: Look, at: Point, resting: readonly Seen[]): void {
  const free = resting.filter((unit) => idle(unit) && distance(unit, at) > AI.waves.gathered)
  if (free.length) send({ type: 'attackMove', to: at, units: free.map((unit) => unit.id) })
}

// Waves, as a computer player knows them: from its View, like anybody.

import { distance, type Point } from '../sim/basics.ts'
import { buildingOf, isBossKind, kindOf } from '../sim/content/kinds.ts'
import { MINION } from '../sim/content/lord.ts'
import { areaCentre } from '../sim/map/shape.ts'
import type { Known } from '../sim/shared/known.ts'
import { isTower } from '../sim/shared/strength.ts'
import type { Seen } from '../sim/view.ts'
import { fromHome, type Atlas } from './atlas.ts'
import type { Look } from './mind.ts'
import { AI } from './tuning.ts'

/** Monsters this near its Core that aren't standing at a Camp are a wave's, or have followed somebody home. */
export function raidersNear({ view, map }: Known, core: Point, within: number): Seen[] {
  if (view.wave.number === 1 && !view.lord?.minions.sent) return []
  // nobody lives in a Camp with a flag any more
  const camps = map.camps.filter(({ x, y }) => !view.flags?.some((flag) => flag.tile === y * map.width + x)).map((camp) => areaCentre(map, { x: camp.x, y: camp.y, w: 1, h: 1 }))
  return view.entities.filter(
    (it) => it.team === null && !isBossKind(it.kind) && distance(it, core) < within && !camps.some((camp) => distance(it, camp) < AI.waves.atCamp),
  )
}

/** What one is worth in a fight, in population. */
export const raiderSize = (it: Seen): number => kindOf(it.kind).value / kindOf('grunt').value

/** While a wave is on its way: where to wait for it, between the Core and where it comes from. */
export function meetWave({ known, atlas }: { known: Known; atlas: Atlas }): Point | null {
  const { coming } = known.view.wave
  if (!coming) return null
  const { core } = atlas
  // nobody knows which way they'll come
  if (known.view.lord && distance(coming.from, core) < AI.waves.meet) return fromHome(atlas, AI.waves.meet, 0)
  const away = Math.max(1, distance(coming.from, core))
  const out = Math.min(1, AI.waves.meet / away)
  return { x: core.x + (coming.from.x - core.x) * out, y: core.y + (coming.from.y - core.y) * out }
}

/** Where an Army player with Roles waits for one: behind the Tower nearest to where it comes from, which does its part. */
export function behindTower({ atlas }: { atlas: Atlas }, from: Point): Point {
  const { core, ours, before } = atlas
  const towers = ours.filter((it) => it.built && isTower(it.kind)).sort((a, b) => distance(a, from) - distance(b, from) || before(a, b))
  const by = towers[0] ?? core
  const out = towers[0] ? -AI.strictArmy.behindTower : AI.waves.meet / 2
  const away = Math.max(1, distance(from, core))
  return { x: by.x + ((from.x - core.x) / away) * out, y: by.y + ((from.y - core.y) / away) * out }
}

/**
 * The minion nearest to a Hero, while it still has Levels to gain from them. Later it leaves them to the army and the Towers, unless one is right
 * there.
 */
export function minionToFight({ known, atlas }: { known: Known; atlas: Atlas }, champion: Seen, levels: number): Point | null {
  if (known.me.role !== 'hero') return null
  const within = known.me.level < levels ? AI.waves.minions : AI.waves.minionsLater
  let best: Seen | null = null
  for (const it of known.view.entities) {
    if (it.kind !== MINION || distance(it, champion) > within) continue
    const by = best ? distance(it, champion) - distance(best, champion) : -1
    if (by < 0 || (by === 0 && atlas.before(it, best!) < 0)) best = it
  }
  return best && { x: best.x, y: best.y }
}

/** Whether monsters at a place are in reach of its Team's Towers and Core, or of anything else it built. */
export const amongOurs = ({ atlas }: { atlas: Atlas }, at: Point): boolean =>
  atlas.ours.some((it) => it.built && !buildingOf(it.kind).flat && distance(it, at) < AI.strictArmy.guards)

/** Whoever is at home and has nothing to do waits there. */
export function waitForWave({ send, idle }: Look, at: Point, resting: readonly Seen[]): void {
  const free = resting.filter((unit) => idle(unit) && distance(unit, at) > AI.waves.gathered)
  if (free.length) send({ type: 'attackMove', to: at, units: free.map((unit) => unit.id) })
}

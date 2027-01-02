// Why a building isn't working: for the words over it on the map, and for its panel.

import { FUELS, ITEM_NAMES, type Item } from '../sim/content/items.ts'
import { buildingOf, inputsOf, recipeOf, type BuildingKind } from '../sim/content/kinds.ts'
import type { Seen } from '../sim/view.ts'
import { setupOf } from './commands.ts'

/** What it says, and which of its places want something. `fire` is one of coal or logs, and `out` is that nothing takes what it made. */
export type Stopped = { why: string; missing: readonly Item[]; fire?: true; out?: true }

export function whatsWrong(entity: Seen): Stopped | null {
  const { shoots, sets } = buildingOf(entity.kind as BuildingKind)
  const it = setupOf(entity)
  const [makes, takes] = [recipeOf(it), inputsOf(it)]
  const { inside } = entity
  if (sets && !entity.set && inside) return { why: 'Pick what it makes', missing: [] }
  if (shoots && inside && !inside.stock[shoots]) return { why: `No ${ITEM_NAMES[shoots]}`, missing: [shoots] }
  if (!makes || !inside || inside.busy) return null
  if (inside.ready + makes.amount > makes.holds) return { why: 'No Belt at its output, or it is full', missing: [], out: true }
  if (!takes) return null
  const spare = (item: Item): number => (inside.stock[item] ?? 0) - (makes.from[item] ?? 0)
  const missing = takes.items.filter((item) => spare(item) < 0)
  const cold = makes.burns !== undefined && inside.fuel === 0 && !FUELS.some(({ item }) => spare(item) > 0)
  const short = [...missing.map((item) => ITEM_NAMES[item]), ...(cold ? ['something to burn'] : [])]
  return short.length ? { why: `Waiting for ${short.join(' and ')}`, missing, ...(cold ? { fire: true } : {}) } : null
}

// Which boss comes next, where and when: the big monster in the middle, or in the monster lord's match his little boss, then himself.
// Read from the View, for the browser and the computer players alike.

import { ticks, type Point } from '../basics.ts'
import { LORD } from '../content/lord.ts'
import { TUNING } from '../content/tuning.ts'
import type { Grid } from '../map/shape.ts'
import type { View } from '../view.ts'

export type BossNews = {
  kind: 'bigMonster' | 'littleBoss'
  here: boolean
  /** The tick it comes. */
  at: number
  /** Null until both Teams are told. */
  where: Point | null
}

/** The one that's here, or else the next. While both could be, the lord once he's on his way. */
export function nextBoss({ tick, lord, bigMonster: { here, backAt } }: Pick<View, 'tick' | 'lord' | 'bigMonster'>, map: Grid): BossNews {
  if (!lord) return { kind: 'bigMonster', here, at: backAt, where: { x: (map.width * map.tile) / 2, y: (map.height * map.tile) / 2 } }
  const { little, spots } = lord
  if (little.done || (!here && tick >= backAt - ticks(LORD.lord.warning))) return { kind: 'bigMonster', here, at: backAt, where: spots.lord }
  return { kind: 'littleBoss', here: little.here, at: little.at, where: spots.little }
}

/** How long before it comes both Teams are told where, in seconds. */
export const warningOf = ({ lord }: Pick<View, 'lord'>, kind: BossNews['kind']): number =>
  lord ? (kind === 'littleBoss' ? LORD.little.warning : LORD.lord.warning) : TUNING.bigMonster.warning

/** The one that's on the map now, and where. Never more than one: the little boss leaves as the lord comes. */
export function bossHere(view: Pick<View, 'tick' | 'lord' | 'bigMonster'>, map: Grid): { kind: BossNews['kind']; where: Point } | null {
  if (view.lord?.little.here && view.lord.spots.little) return { kind: 'littleBoss', where: view.lord.spots.little }
  const { kind, here, where } = nextBoss(view, map)
  return here && where ? { kind, where } : null
}

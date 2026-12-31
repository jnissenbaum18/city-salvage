// What a kill pays, before the split. The server pays it, and the browser says it.

import { kindOf, type Kind } from '../content/kinds.ts'
import { LORD } from '../content/lord.ts'
import { TUNING } from '../content/tuning.ts'

export type Worth = { gold: number; xp: number }

/** `xpTimes` is a Camp's monster's: shared/camps.ts. */
export function worthOf(kind: Kind, xpTimes = 1): Worth {
  const { value } = kindOf(kind)
  return { gold: value * TUNING.income.killTimesValue, xp: value * TUNING.xp.killTimesValue * xpTimes }
}

/** The big monster's as well, for each Player of the Team that kills it. `fallen` is how many have before. */
export function bigMonsterBonus(fallen: number): Worth {
  const { gold, xp } = TUNING.bigMonster
  return { gold: gold.base + gold.each * fallen, xp: xp.base + xp.each * fallen }
}

/** The same for the little boss. */
export function littleBossBonus(): Worth {
  const { gold, xp } = bigMonsterBonus(0)
  return { gold: gold * LORD.little.share, xp: xp * LORD.little.share }
}

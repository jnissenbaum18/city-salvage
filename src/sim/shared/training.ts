// How fast Units train. The server counts it down, and the browser works out how far along it is.

import { TUNING } from '../content/tuning.ts'
import type { Picks } from './talents.ts'

/** Seconds of training done in one, for a Unit ordered by someone with these talents. */
export const trainingSpeed = (picks: Picks, overclocked: boolean): number =>
  (picks.includes('drill') ? TUNING.training.drill : 1) * (overclocked ? TUNING.growth.overclock.works : 1)

// How fast Units train. The server counts it down, and the browser works out how far along it is.

import { TUNING } from '../content/tuning.ts'
import { buildingOf, type BuildingKind } from '../content/kinds.ts'
import type { Picks } from './talents.ts'

/** Seconds of training done in one, there, for a Unit ordered by someone with these talents. */
export const trainingSpeed = (at: BuildingKind, picks: Picks, overclocked: boolean): number =>
  (buildingOf(at).trains === 'inTurn' ? TUNING.training.atMiniCore : 1) * (picks.includes('drill') ? TUNING.training.drill : 1) * (overclocked ? TUNING.growth.overclock.works : 1)

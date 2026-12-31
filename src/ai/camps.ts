// Camps as a computer player knows them: which have nobody in them, how strong they are, and the flags it goes for where they stay cleared.

import { distance, type Point } from '../sim/basics.ts'
import { FLAGS } from '../sim/content/camps.ts'
import { areaCentre } from '../sim/map/shape.ts'
import type { Camp, GameMap } from '../sim/map/types.ts'
import { campTimes, farOut } from '../sim/shared/camps.ts'
import { isTower } from '../sim/shared/strength.ts'
import type { SeenFlag } from '../sim/view.ts'
import { canGetTo } from './gates.ts'
import type { Look } from './mind.ts'
import { outnumbered } from './relics.ts'
import { AI } from './tuning.ts'

const RULES = AI.flags
const SAME = 1e-6

const centreOf = (map: GameMap, { x, y }: Camp): Point => areaCentre(map, { x, y, w: 1, h: 1 })

/** Whether it has nobody in it, as far as its Team knows: it saw nobody there lately, or a flag says so. */
export function isEmpty({ known: { map, view }, mind, seconds }: Pick<Look, 'known' | 'mind' | 'seconds'>, { x, y }: Camp): boolean {
  const tile = y * map.width + x
  return (view.flags?.some((flag) => flag.tile === tile) ?? false) || (mind.team.camps.get(tile) ?? 0) > seconds
}

/** How many Levels more, and how many times the army, one takes for being further out. */
export const levelsMore = ({ known: { map, view } }: Look, camp: Camp | null): number => (view.flags && camp ? Math.round(farOut(map, centreOf(map, camp)) * RULES.levelsMore) : 0)
export const strongerBy = (look: Look, camp: Camp | null): number => (look.known.view.flags && camp ? campTimes(look.known.map, centreOf(look.known.map, camp)).health : 1)

/**
 * The nearest flag worth a short detour from here: one that isn't its Team's, or that's being taken from it. Only where it can win, away from
 * their Towers.
 */
export function flagToTake(look: Look, from: Point, within: number): SeenFlag | null {
  const { known, atlas, mind, seconds } = look
  const { view } = known
  let best: SeenFlag | null = null
  let bestAway = Infinity
  for (const flag of view.flags ?? []) {
    const lost = flag.owner === view.you.team ? flag.taking !== null : true
    const away = distance(flag, from)
    if (!lost || away > within || (mind.team.flagsLeft.get(flag.tile) ?? 0) > seconds) continue
    if (away > bestAway + SAME || (best && away >= bestAway - SAME && atlas.before(flag, best) >= 0)) continue
    if (!canGetTo(look, flag) || outnumbered(look, flag, from)) continue
    if (known.buildings.some((it) => it.team !== view.you.team && isTower(it.kind) && distance(it, flag) < RULES.clear)) continue
    best = flag
    bestAway = away
  }
  return best
}

/** Goes after one for so long, and then leaves it for a while. */
export function goesFor({ mind, seconds }: Look, whose: 'champion' | 'army', flag: SeenFlag | null): boolean {
  const was = mind.flags[whose]
  if (!flag) {
    mind.flags[whose] = null
    return false
  }
  if (was?.tile !== flag.tile) mind.flags[whose] = { tile: flag.tile, since: seconds }
  else if (seconds - was.since > RULES.giveUpAfter) mind.team.flagsLeft.set(flag.tile, seconds + RULES.leaveFor)
  return true
}

/** Near enough to count, with room to be shoved. */
export const AT_FLAG = FLAGS.reach * 0.5

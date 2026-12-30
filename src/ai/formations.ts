// How a computer player's army marches: Together to a fight, Loose while something near it bursts, and Free to get away.

import { distance, type Point } from '../sim/basics.ts'
import { FORMATION_KINDS, STARTING_FORMATION, type FormationKind } from '../sim/content/formations.ts'
import { kindOf } from '../sim/content/kinds.ts'
import type { Known } from '../sim/shared/known.ts'
import type { Seen } from '../sim/view.ts'
import type { Look } from './mind.ts'
import { AI } from './tuning.ts'

/** Tells only those who aren't marching that way already. */
export function form({ send }: Pick<Look, 'send'>, units: readonly Seen[], formation: FormationKind | null, together: boolean): void {
  const change = units.filter((unit) => unit.together !== together || (formation !== null && unit.formation !== formation))
  if (change.length) send({ type: 'formation', ...(formation && { formation }), together, units: change.map((unit) => unit.id) })
}

/** Whether something of the other Team's that it knows of bursts what it shoots, this near. */
function burstsNear({ view, buildings }: Known, at: Point): boolean {
  const bursts = (kind: Seen['kind']): boolean => {
    const { attack } = kindOf(kind)
    return attack?.splash !== undefined && attack.reach >= AI.formations.burstsFrom
  }
  return view.entities.some((it) => it.team !== null && it.team !== view.you.team && kindOf(it.kind).shape === 'body' && bursts(it.kind) && distance(it, at) < AI.formations.burstsWithin) ||
    buildings.some((it) => it.team !== view.you.team && it.built && bursts(it.kind) && distance(it, at) < AI.formations.burstsWithin)
}

/** For those out to attack, looked at only now and then: changing takes a moment in which neither one counts. */
export function formOuting(look: Look, outing: readonly Seen[]): void {
  const { mind, known, seconds } = look
  if (!outing.length || seconds < mind.formAt) return
  const middle = {
    x: outing.reduce((sum, { x }) => sum + x, 0) / outing.length,
    y: outing.reduce((sum, { y }) => sum + y, 0) / outing.length,
  }
  const wanted = burstsNear(known, middle) ? 'loose' : STARTING_FORMATION
  // what most of them are in, so that a few new ones don't hurry it
  const now = FORMATION_KINDS.reduce((best, kind) => (countIn(outing, kind) > countIn(outing, best) ? kind : best))
  if (now !== wanted) mind.formAt = seconds + AI.formations.keepsFor
  form(look, outing, wanted, true)
}

const countIn = (units: readonly Seen[], formation: FormationKind): number => units.filter((unit) => unit.formation === formation).length

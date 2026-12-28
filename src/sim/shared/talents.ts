// What a Player's picks allow. The server and the browser ask the same questions here.

import { kindOf, type BuildingKind } from '../content/kinds.ts'
import { BRANCH_NAMES, talentOf, type Branch, type TalentId } from '../content/talents.ts'

export type Picks = readonly TalentId[]

/** How many Steps of a Branch are bought. */
export const stepsIn = (picks: Picks, branch: Branch): number => picks.filter((id) => talentOf(id).branch === branch).length

/** Why a Talent can't be bought now, or null. */
export function whyNotBuy(picks: Picks, points: number, id: TalentId): string | null {
  const { branch, step, talent, points: needed } = talentOf(id)
  const done = stepsIn(picks, branch)
  if (step < done) return picks.includes(id) ? 'Already bought' : 'You chose the other one in this match'
  if (step > done) return `Buy the row above it in ${BRANCH_NAMES[branch]} first`
  if (talent.soon) return `${talent.name} isn't built yet`
  if (points < needed) return `${talent.name} needs ${needed} point${needed > 1 ? 's' : ''}`
  return null
}

/** Why this kind of building is locked, or null. */
export function whyLocked(picks: Picks, kind: BuildingKind): string | null {
  const stats = kindOf(kind)
  const needs = stats.shape === 'building' ? stats.needs : undefined
  if (needs === undefined) return null
  if (stepsIn(picks, 'engineer') === 0) return 'Needs the first Engineer talent (Tab)'
  if (needs !== 'engineer' && !picks.includes(needs)) return `Needs the ${talentOf(needs).talent.name} talent (Tab)`
  return null
}

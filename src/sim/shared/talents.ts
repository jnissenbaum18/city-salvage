// What a Player's picks allow. The server and the browser ask the same questions here.

import type { HeroKind } from '../content/heroes.ts'
import { kindOf, type BodyKind, type BuildingKind } from '../content/kinds.ts'
import { BRANCH_NAMES, stepsOf, talentOf, type Branch, type TalentId } from '../content/talents.ts'
import { whyNotYours, type Role } from './roles.ts'

export type Picks = readonly TalentId[]

/** How many Steps of a Branch are bought. */
export const stepsIn = (picks: Picks, branch: Branch): number => picks.filter((id) => talentOf(id).branch === branch).length

/** Why a Talent can't be bought now, or null. */
export function whyNotBuy(hero: HeroKind, picks: Picks, points: number, id: TalentId, role: Role | null): string | null {
  const { branch, talent, points: needed, hero: whose } = talentOf(id)
  if (whose !== null && whose !== hero) return "That's another hero's"
  const notYours = whyNotYours(role, { type: 'talent', talent: id })
  if (notYours) return notYours
  const step = stepsOf(hero, branch, role).findIndex(({ options }) => options.some((it) => it.id === id))
  if (step < 0) return `${talent.name} is only in a 3v3 with Roles`
  const done = stepsIn(picks, branch)
  if (step < done) return picks.includes(id) ? 'Already bought' : 'You chose the other one in this match'
  if (step > done) return `Buy the row above it in ${BRANCH_NAMES[branch]} first`
  if (points < needed) return `${talent.name} needs ${needed} point${needed > 1 ? 's' : ''}`
  return null
}

/** Why this kind of Unit can't be trained, or null. With Roles, Builders are the Engineer's from the start. */
export function whyUntrainable(picks: Picks, kind: BodyKind, role: Role | null): string | null {
  const stats = kindOf(kind)
  if (stats.shape !== 'body') return null
  if (stats.role === 'builder' && role === null && stepsIn(picks, 'engineer') === 0) return 'Builders need the first Engineer talent (Tab)'
  if (stats.needs && !picks.includes(stats.needs)) return `${stats.name}s need the ${talentOf(stats.needs).talent.name} talent (Tab)`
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

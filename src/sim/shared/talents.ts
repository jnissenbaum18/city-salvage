// What a Player's picks allow. The server and the browser ask the same questions here.

import { ARMY_PAIRS } from '../content/army-abilities.ts'
import { HERO, type HeroKind } from '../content/heroes.ts'
import { kindOf, recipeFor, type BodyKind, type BuildingKind, type Product } from '../content/kinds.ts'
import { BRANCH_NAMES, stepsOf, talentOf, type Branch, type Step, type TalentId } from '../content/talents.ts'
import { whyNotYours, type Role } from './roles.ts'

export type Picks = readonly TalentId[]

/** How many Talents of a Branch are bought. */
export const stepsIn = (picks: Picks, branch: Branch): number => picks.filter((id) => talentOf(id).branch === branch).length

/** How far down a Branch they are: the first Step they have nothing of. */
export function nextStep(hero: HeroKind, picks: Picks, branch: Branch, role: Role | null): number {
  const steps = stepsOf(hero, branch, role)
  const next = steps.findIndex(({ options }) => !options.some(({ id }) => picks.includes(id)))
  return next < 0 ? steps.length : next
}

/** Whether both Talents of a Step can be had: with Roles, but for those that put an ability on a key, which has room for one. */
export function mayHaveBoth(hero: HeroKind, { options }: Step, role: Role | null): boolean {
  const onKeys: readonly string[] = [...HERO[hero].e, ...HERO[hero].r, ...Object.values(ARMY_PAIRS).flat()]
  return role !== null && !options.some(({ id }) => onKeys.includes(id))
}

/** Why a Talent can't be bought now, or null. */
export function whyNotBuy(hero: HeroKind, picks: Picks, points: number, id: TalentId, role: Role | null): string | null {
  const { branch, talent, points: needed, hero: whose } = talentOf(id)
  if (whose !== null && whose !== hero) return "That's another hero's"
  const notYours = whyNotYours(role, { type: 'talent', talent: id })
  if (notYours) return notYours
  const steps = stepsOf(hero, branch, role)
  const step = steps.findIndex(({ options }) => options.some((it) => it.id === id))
  if (step < 0) return `${talent.name} is only in a 3v3 with Roles`
  const done = nextStep(hero, picks, branch, role)
  if (picks.includes(id)) return 'Already bought'
  if (step < done && !mayHaveBoth(hero, steps[step]!, role)) return 'You chose the other one in this match'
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
  return whyLacking(picks, stats.shape === 'building' ? stats.needs : undefined)
}

/** Why this can't be made or collected, whatever the building, or null. Gold never needs anything. */
export const whyNotMake = (picks: Picks, made: Product): string | null => whyLacking(picks, recipeFor(made)?.needs)

function whyLacking(picks: Picks, needs: TalentId | 'engineer' | undefined): string | null {
  if (needs === undefined) return null
  if (stepsIn(picks, 'engineer') === 0) return 'Needs the first Engineer talent (Tab)'
  if (needs !== 'engineer' && !picks.includes(needs)) return `Needs the ${talentOf(needs).talent.name} talent (Tab)`
  return null
}

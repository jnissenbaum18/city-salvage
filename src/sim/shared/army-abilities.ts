// Who takes part in one of the Army's abilities, asked the same way by the server, the browser and computer players.

import { distance, type Point } from '../basics.ts'
import { ARMY_ABILITIES, type ArmyAbility, type More, type Need, type Which } from '../content/army-abilities.ts'
import { bodyOf, type BodyKind } from '../content/kinds.ts'
import { rowOf } from './formation.ts'

type Unit = Point & { kind: BodyKind }

export const isOf = (kind: BodyKind, which: Which): boolean =>
  which === 'any' ? true : which === 'shooters' ? rowOf(kind) === 'shooters' : which.includes(kind)

const named = (of: Which): string =>
  of === 'any' ? 'Units' : of === 'shooters' ? 'Units that shoot' : of.map((kind) => `${bodyOf(kind).name}s`).join(' or ')
/** "3 Giants or 4 Outriders". */
export const needsText = (ability: ArmyAbility): string => ARMY_ABILITIES[ability].needs.map(({ count, of }) => `${count} ${named(of)}`).join(' or ')

/** What those who take part add to it. */
export const moreFrom = ({ of, each, most }: More, those: readonly Unit[], past = 0): number =>
  Math.min(most, each * Math.max(0, those.filter(({ kind }) => isOf(kind, of)).length - past))

/** The way from one place to another, one long. On the same place, it's the way its Team faces. */
export function wayFrom(from: Point, to: Point, forward: number): Point {
  const away = distance(from, to)
  return away > 0.5 ? { x: (to.x - from.x) / away, y: (to.y - from.y) / away } : { x: forward, y: 0 }
}

type Asked<T> = {
  /** Those picked, or the whole army. */
  units: readonly T[]
  /** Where it's aimed, or null before that's known: then nobody is too far away. */
  to: Point | null
  reachOf(unit: T): number
  /** Whether one goes before another when they're as good as each other, as its Team faces. */
  before(a: T, b: T): boolean
}

/** Those who take part. With too few, `lacks` says how many are missing. */
export function takingPart<T extends Unit>(ability: ArmyAbility, { units, to, reachOf, before }: Asked<T>): { those: T[]; lacks: string | null } {
  const { name, needs } = ARMY_ABILITIES[ability]
  const able = (need: Need): T[] => {
    const all = units.filter((unit) => isOf(unit.kind, need.of))
    if (ability === 'volley' && to) return all.filter((unit) => distance(unit, to) - ARMY_ABILITIES.volley.radius <= reachOf(unit))
    return ability === 'breakthrough' ? biggestGroup(all, ARMY_ABILITIES.breakthrough.near, before) : all
  }
  let fewest = { missing: Infinity, of: needs[0]!.of as Which }
  for (const need of needs) {
    const those = able(need)
    const missing = need.count - those.length
    if (missing > 0) {
      if (missing < fewest.missing) fewest = { missing, of: need.of }
      continue
    }
    if (ability !== 'breakthrough') return { those, lacks: null }
    // the others who can, and are with them, go too
    const { near } = ARMY_ABILITIES.breakthrough
    const others = units.filter((unit) => !isOf(unit.kind, need.of) && needs.some(({ of }) => isOf(unit.kind, of)) && those.some((it) => distance(it, unit) <= near / 2))
    return { those: [...those, ...others], lacks: null }
  }
  const where = ability === 'volley' && to ? ' in reach of there' : ability === 'breakthrough' ? ' close together' : ''
  return { those: [], lacks: `${name} needs ${needsText(ability)}${where}: ${fewest.missing} more${needs.length > 1 ? ` of the ${named(fewest.of)}` : ''}` }
}

/** The most that are within this far of one of them. */
function biggestGroup<T extends Unit>(all: readonly T[], within: number, before: (a: T, b: T) => boolean): T[] {
  let lead: T | null = null
  let best: T[] = []
  for (const one of all) {
    const group = all.filter((other) => distance(one, other) <= within)
    if (group.length < best.length || (lead && group.length === best.length && !before(one, lead))) continue
    lead = one
    best = group
  }
  return best
}

export const middleOf = (those: readonly Point[]): Point => ({
  x: those.reduce((sum, { x }) => sum + x, 0) / those.length,
  y: those.reduce((sum, { y }) => sum + y, 0) / those.length,
})

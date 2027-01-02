// Every upgrade shows (Peter's rule, 27 Dec). What a thing looks like is two numbers:
//
//   tier   how far it has grown: a Champion's Level, and everything else's Team level
//   marks  one bit for each talent that shows on that kind of thing
//
// They're sent with what's seen, so a remembered building keeps its last seen look.

import { bodyOf, buildingOf, kindOf, type BodyKind, type BuildingKind, type Kind } from '../content/kinds.ts'
import { TALENT_IDS, talentOf, type TalentId } from '../content/talents.ts'
import type { Picks } from './talents.ts'

const ARMY: readonly TalentId[] = ['drill', 'spoils', 'elite', 'raiders', 'horde']
const BUILDERS: readonly TalentId[] = ['woodAndStone', 'bigCrew', 'thrifty', 'ironAndWeapons', 'steelAndShells', 'salvageCrews', 'siege', 'masterBuilder']
const MINI_CORE: readonly TalentId[] = [
  'drill', 'giants', 'outriders', 'shieldbearers', 'healers', 'catapults', 'massTraining', 'levies', 'trebuchets',
]

function forBody(kind: BodyKind): readonly TalentId[] {
  const { role } = bodyOf(kind)
  if (role === 'champion') return TALENT_IDS.filter((id) => talentOf(id).hero === kind)
  if (role === 'turret') return ['toughCasing', 'rapidTurrets', 'failSafe']
  return role === 'army' ? ARMY : role === 'builder' ? BUILDERS : []
}

function forBuilding(kind: BuildingKind): readonly TalentId[] {
  const { cost, attack, ownPass, flat, sets } = buildingOf(kind)
  if (!cost) return []
  const shows: TalentId[] = ['thrifty', 'masterBuilder']
  if (attack || ownPass) shows.push('strongWalls', 'forwardBase')
  if (attack) shows.push('frostTowers')
  if (flat || sets) shows.push('fastWorks')
  if (kind === 'collector') shows.push('deepMines')
  if (kind === 'house') shows.push('horde')
  if (kind === 'miniCore') shows.push(...MINI_CORE)
  return shows
}

const cache = new Map<Kind, readonly TalentId[]>()

/** The talents that show on it, in the order of their bits. */
export function showsOn(kind: Kind): readonly TalentId[] {
  let shows = cache.get(kind)
  if (!shows) {
    shows = kindOf(kind).shape === 'body' ? forBody(kind as BodyKind) : forBuilding(kind as BuildingKind)
    cache.set(kind, shows)
  }
  return shows
}

export function marksOn(kind: Kind, picks: Picks): number {
  let marks = 0
  showsOn(kind).forEach((id, bit) => { if (picks.includes(id)) marks |= 1 << bit })
  return marks
}

export const hasMark = (kind: Kind, marks: number, id: TalentId): boolean => {
  const bit = showsOn(kind).indexOf(id)
  return bit >= 0 && (marks & (1 << bit)) !== 0
}

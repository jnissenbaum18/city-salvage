// Who a Player's Champion can be: each has its own stats (content/kinds.ts), abilities, and Hero Branch.

import type { AbilityKind, Loadout } from './abilities.ts'
import { armyLoadout } from './army-abilities.ts'
import type { BodyKind } from './kinds.ts'
import type { Branch, TalentId } from './talents.ts'

/** The Captain was the only one at first, and keeps the name `champion`. */
export const HEROES = ['champion', 'bulwark', 'longshot', 'mender', 'tinker'] as const satisfies readonly BodyKind[]
export type HeroKind = (typeof HEROES)[number]
export const isHero = (kind: string): kind is HeroKind => (HEROES as readonly string[]).includes(kind)

type Hero = {
  role: string
  about: string
  q: AbilityKind
  w: AbilityKind
  /** Each is a talent of the same name: one or the other. */
  e: readonly [AbilityKind & TalentId, AbilityKind & TalentId]
  r: readonly [AbilityKind & TalentId, AbilityKind & TalentId]
  /** What suits a computer player who leans this way. */
  suits: readonly Branch[]
}

export const HERO: Readonly<Record<HeroKind, Hero>> = {
  champion: {
    role: 'All-rounder', about: 'Good at everything, and leads an army well.',
    q: 'bolt', w: 'slam', e: ['dash', 'warCry'], r: ['meteor', 'rage'], suits: ['hero', 'army'],
  },
  bulwark: {
    role: 'Tank', about: 'Slow and very tough. Gets in the way, and keeps friends alive.',
    q: 'charge', w: 'brace', e: ['challenge', 'hurlShield'], r: ['bastion', 'avalanche'], suits: ['hero', 'army'],
  },
  longshot: {
    role: 'Marksman', about: 'Fragile, and hits from further than anyone. Sets traps.',
    q: 'piercingShot', w: 'snare', e: ['vault', 'quickstep'], r: ['barrage', 'deadeye'], suits: ['hero'],
  },
  mender: {
    role: 'Support', about: 'Heals friends, Units included, and slows enemies.',
    q: 'mendingBolt', w: 'mire', e: ['quicken', 'lifeline'], r: ['sanctuary', 'secondDawn'], suits: ['army', 'engineer'],
  },
  tinker: {
    role: 'Builder', about: 'Puts up turrets, mends buildings, and makes factories work faster.',
    q: 'turret', w: 'repairPulse', e: ['overclock', 'shockMine'], r: ['mortar', 'magneticStorm'], suits: ['engineer'],
  },
}

/** What a Champion has, by its talents. */
export function abilitiesFor(hero: HeroKind, picks: readonly TalentId[], role: Branch | null): Loadout {
  if (role === 'army') return armyLoadout(picks)
  const { q, w, e, r } = HERO[hero]
  return { q, w, e: e.find((id) => picks.includes(id)) ?? null, r: r.find((id) => picks.includes(id)) ?? null }
}

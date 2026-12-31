// The Army player's abilities, in a 3v3 with Roles. Their Units do them, all at once, for nothing but the wait.
// Q comes with the Role, and the rest are bought as talents. All of it is provisional.
// Distances are pixels and times are seconds. Shares are of 1. Tooltips read these numbers.

import type { Loadout } from './abilities.ts'
import type { BodyKind } from './kinds.ts'

export type ArmyAbility = 'rush' | 'skyward' | 'patchUp' | 'standFast' | 'markTarget' | 'volley' | 'breakthrough'

/** Which Units: any, those that shoot, or these kinds. */
export type Which = 'any' | 'shooters' | readonly BodyKind[]
export type Need = { count: number; of: Which }

type Common = {
  name: string
  about: string
  cooldown: number
  /** Whether it needs a place. */
  aimed: boolean
  /** Any one of these is enough. */
  needs: readonly Need[]
}
/** This much more for each Unit of these kinds that takes part, up to `most`. */
export type More = { of: Which; each: number; most: number }

export const ARMY_ABILITIES = {
  rush: {
    name: 'Rush', cooldown: 25, aimed: false, needs: [{ count: 6, of: 'any' }],
    about: 'Your Units run. Whoever stands fast in their way stops them',
    lasts: 4, speed: 1.35,
  },
  skyward: {
    name: 'Shields skyward', cooldown: 30, aimed: false, needs: [{ count: 6, of: ['grunt', 'shieldbearer'] }],
    about: 'Shields up against shots from afar and a Volley. Weak to a Breakthrough',
    lasts: 4, speed: 0.5, takesAfar: 0.25, more: { of: ['shieldbearer'], each: 0.02, most: 0.1 },
  },
  patchUp: {
    name: 'Patch up', cooldown: 45, aimed: false, needs: [{ count: 6, of: 'any' }],
    about: 'Your Units get back part of their health',
    lasts: 5, healShare: 0.25, more: { of: ['healer'], each: 0.03, most: 0.12 },
  },
  standFast: {
    name: 'Stand fast', cooldown: 30, aimed: false, needs: [{ count: 6, of: ['grunt', 'giant', 'shieldbearer'] }],
    about: "They can't move. An enemy's Rush or Breakthrough stops at them",
    /** `touches` is how near someone who rushes has to come to be stopped. */
    lasts: 5, takesClose: 0.6, touches: 10,
  },
  markTarget: {
    name: 'Mark', cooldown: 35, aimed: true, needs: [{ count: 6, of: 'shooters' }],
    about: 'One enemy takes more damage from your whole Team',
    /** `within` is how near the pointer it has to be. */
    lasts: 6, takes: 1.25, within: 90,
  },
  volley: {
    name: 'Volley', cooldown: 75, aimed: true, needs: [{ count: 8, of: ['archer'] }],
    about: 'Arrows rain on a circle after a warning. It barely hurts buildings, and never friends',
    /** `damage` is of all the waves together, and `more` is for each past those it needs. */
    delay: 2, waves: 3, every: 0.5, radius: 130, damage: 80, more: { of: ['archer'], each: 5, most: 40 }, againstBuildings: 0.1,
  },
  breakthrough: {
    name: 'Breakthrough', cooldown: 70, aimed: true, needs: [{ count: 3, of: ['giant'] }, { count: 4, of: ['outrider'] }],
    about: 'They charge along a strip after a warning. Whoever stands fast stops it',
    /** `radius` is half the width of the strip, and `near` how close together they have to be. */
    delay: 1.2, length: 330, radius: 55, near: 170, damage: 70, stun: 1, againstShields: 2, againstBuildings: 0.1,
  },
} as const satisfies Record<ArmyAbility, Common & { more?: More } & Record<string, unknown>>

export const isArmyAbility = (ability: string): ability is ArmyAbility => Object.hasOwn(ARMY_ABILITIES, ability)

/** Each pair is one Step of the Army's tree with Roles, and the talents have the same names. */
export const ARMY_PAIRS = { w: ['skyward', 'patchUp'], e: ['standFast', 'markTarget'], r: ['volley', 'breakthrough'] } as const satisfies Record<'w' | 'e' | 'r', readonly [ArmyAbility, ArmyAbility]>
export type ArmyAbilityTalent = (typeof ARMY_PAIRS)['w' | 'e' | 'r'][number]

export function armyLoadout(picks: readonly string[]): Loadout {
  const bought = (slot: 'w' | 'e' | 'r'): ArmyAbility | null => ARMY_PAIRS[slot].find((it) => picks.includes(it)) ?? null
  return { q: 'rush', w: bought('w'), e: bought('e'), r: bought('r') }
}

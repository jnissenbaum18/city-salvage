// A Champion's abilities. Q and W come with every Champion. E and R are bought as talents, from phase 3:
// until then only the Combat test gives them. `power` multiplies the Champion's own damage.

import type { TalentId } from './talents.ts'

export type Slot = 'q' | 'w' | 'e' | 'r'
export const SLOTS: readonly Slot[] = ['q', 'w', 'e', 'r']

type Common = {
  name: string
  cooldown: number
  /** Whether it needs a place. The rest happen round the Champion at once. */
  aimed: boolean
  about: string
}

export const ABILITIES = {
  bolt: {
    name: 'Bolt', cooldown: 6, aimed: true, power: 3, speed: 620, travel: 400, width: 20,
    about: 'Flies toward the mouse and hits everything in its path',
  },
  slam: {
    name: 'Slam', cooldown: 9, aimed: false, power: 2.2, radius: 135, slowFor: 2,
    about: 'Hurts and slows everything around you',
  },
  dash: {
    name: 'Dash', cooldown: 10, aimed: true, distance: 230,
    about: 'Jump toward the mouse, over anything in the way',
  },
  warCry: {
    name: 'War cry', cooldown: 10, aimed: false, radius: 260, seconds: 6, haste: 1.35,
    about: 'Your Units nearby move and hit 35% faster for 6 seconds',
  },
  meteor: {
    name: 'Meteor', cooldown: 55, aimed: true, power: 7, distance: 480, radius: 150, delay: 0.9,
    about: 'A huge blast where you point',
  },
  rage: {
    name: 'Rage', cooldown: 55, aimed: false, seconds: 10, rate: 2, heal: 0.4,
    about: 'For 10 seconds, attack twice as fast and heal from every hit',
  },
} as const satisfies Record<string, Common & Record<string, unknown>>

export type AbilityKind = keyof typeof ABILITIES
export type Loadout = Record<Slot, AbilityKind | null>

export const STARTING_ABILITIES: Loadout = { q: 'bolt', w: 'slam', e: null, r: null }

/** What a Champion has, by its talents. */
export function abilitiesFor(picks: readonly TalentId[]): Loadout {
  const loadout = { ...STARTING_ABILITIES }
  if (picks.includes('dash')) loadout.e = 'dash'
  if (picks.includes('warCry')) loadout.e = 'warCry'
  if (picks.includes('meteor')) loadout.r = 'meteor'
  if (picks.includes('rage')) loadout.r = 'rage'
  return loadout
}

// The Combat test: a lobby option for playtesting fights before there is an economy or AI. It's off unless the Host picks it.
// None of this is balance, and none of it is in a normal match.

import type { Loadout } from './abilities.ts'

export type CombatTest = 'off' | 'dash' | 'warCry'

export const COMBAT_TEST = {
  /** For each Team, shared out among its Players, on top of what they start with. */
  grunts: 30,
  /** Times the usual health, so that a test match can be finished in a few minutes. */
  coreHealth: 0.25,
  /** How far toward the enemy from the Core a Tower's centre stands. */
  towerAhead: 280,
  /** The first extra Grunt, and the space between them. */
  gruntsFrom: { ahead: 120, aside: -190, across: 6, spacing: 24 },
  abilities: {
    dash: { q: 'bolt', w: 'slam', e: 'dash', r: 'meteor' },
    warCry: { q: 'bolt', w: 'slam', e: 'warCry', r: 'rage' },
  } satisfies Record<Exclude<CombatTest, 'off'>, Loadout>,
} as const

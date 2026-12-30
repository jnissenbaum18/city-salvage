// Upgrades for the army's Units: three for each kind, bought in this order beside training. Every number and name of them is in this file,
// and the rules, the tooltips and the computer players read them from here. All of them are first guesses, for Peter to judge by playing.
//
// The first makes a kind hit harder, the second tougher, and the third is something of its own. What each part of `does` means is in
// systems/ (stats.ts, combat.ts, behavior.ts and upgrades.ts), how it's said in shared/upgrades.ts, and its sign in client/upgrades.ts.
// Shares are of 1, distances are pixels and times are seconds.

import type { Cost } from './kinds.ts'

export type UpgradeEffects = {
  /** Each a share more than the kind has by itself. They add up over the upgrades of one kind. */
  damage?: number
  heals?: number
  health?: number
  speed?: number
  reach?: number
  /** What bursts already bursts this share wider. */
  wider?: number
  /** Its attacks also hit whoever is this near the one they hit, as splash does. */
  sweep?: number
  /** Its attacks slow what they hit, for so many seconds. */
  slows?: number
  /** Each attack also shoots this many others in reach, for this share of its damage. */
  arrows?: { extra: number; share: number }
  /** It heals this many others at the same time. */
  patients?: { extra: number }
  /** Hurt, it puts a barrier on itself and its Team's Units and Champions this near, no more often than `every`. */
  cover?: { radius: number; barrier: number; lasts: number; every: number }
}

export type Upgrade = { name: string; cost: Cost; does: UpgradeEffects }

export const UPGRADES = {
  grunt: [
    { name: 'Sharp spears', cost: { gold: 80 }, does: { damage: 0.2 } },
    { name: 'Padded coats', cost: { gold: 140, iron: 15 }, does: { health: 0.25 } },
    { name: 'Wide swing', cost: { gold: 220, weapons: 8 }, does: { sweep: 22 } },
  ],
  archer: [
    { name: 'Sharp arrows', cost: { gold: 100, planks: 15 }, does: { damage: 0.2 } },
    { name: 'Leather coats', cost: { gold: 160, iron: 15 }, does: { health: 0.25 } },
    { name: 'Triple shot', cost: { gold: 240, steel: 10 }, does: { arrows: { extra: 2, share: 0.4 } } },
  ],
  giant: [
    { name: 'Heavy club', cost: { gold: 320, weapons: 4 }, does: { damage: 0.2 } },
    { name: 'Thick hide', cost: { gold: 360, plates: 8 }, does: { health: 0.25 } },
    { name: 'Stomp', cost: { gold: 400, steel: 15 }, does: { slows: 1.2 } },
  ],
  outrider: [
    { name: 'Long lances', cost: { gold: 120, weapons: 4 }, does: { damage: 0.2 } },
    { name: 'Horse armor', cost: { gold: 180, iron: 15 }, does: { health: 0.25 } },
    { name: 'Swift horses', cost: { gold: 260, steel: 10 }, does: { speed: 0.2 } },
  ],
  shieldbearer: [
    { name: 'Heavy maces', cost: { gold: 120, plates: 4 }, does: { damage: 0.2 } },
    { name: 'Iron shields', cost: { gold: 180, iron: 20 }, does: { health: 0.25 } },
    { name: 'Shield wall', cost: { gold: 280, steel: 10 }, does: { cover: { radius: 90, barrier: 45, lasts: 5, every: 12 } } },
  ],
  healer: [
    { name: 'Strong herbs', cost: { gold: 120, planks: 10 }, does: { heals: 0.2 } },
    { name: 'Warm robes', cost: { gold: 160, iron: 15 }, does: { health: 0.25 } },
    { name: 'Both hands', cost: { gold: 260, steel: 10 }, does: { patients: { extra: 1 } } },
  ],
  catapult: [
    { name: 'Heavy stones', cost: { gold: 200, parts: 4 }, does: { damage: 0.2 } },
    { name: 'Iron frame', cost: { gold: 240, iron: 20 }, does: { health: 0.25 } },
    { name: 'Big blast', cost: { gold: 340, steel: 15 }, does: { wider: 0.5 } },
  ],
  trebuchet: [
    { name: 'Heavy boulders', cost: { gold: 240, parts: 4 }, does: { damage: 0.2 } },
    { name: 'Iron braces', cost: { gold: 280, iron: 20 }, does: { health: 0.25 } },
    { name: 'Long arm', cost: { gold: 380, steel: 15 }, does: { reach: 0.15 } },
  ],
} satisfies Record<string, [Upgrade, Upgrade, Upgrade]>

export type UnitKind = keyof typeof UPGRADES
export const UNIT_KINDS = Object.keys(UPGRADES) as UnitKind[]
export const MOST_UPGRADES = 3

/** What a Unit costs its owner once its kind has any upgrade. A kind that isn't here costs the same as before. */
export const UPGRADED: Partial<Record<UnitKind, { cost: Cost }>> = {
  // Peter, 30 Dec: Archers cost only gold until they're upgraded
  archer: { cost: { gold: 50, planks: 1 } },
}

// What a Champion buys at its Core with gold, and carries: Relics. One of each at most.
// Most only make it stronger. A few have an ability as well, which is a line in content/abilities.ts.

import type { MadeKind } from './abilities.ts'

export type RelicId = 'whetstone' | 'heartwood' | 'boots' | 'bracers' | 'hourglass' | 'flask' | 'wardStone' | 'blinkStone'

/** Each is a share: more damage, health, speed and attacks, and less waiting for abilities. */
export const GAINS = ['damage', 'health', 'speed', 'rate', 'sooner'] as const
export type Gain = (typeof GAINS)[number]

export type Relic = { name: string; gold: number; gains?: Readonly<Partial<Record<Gain, number>>>; ability?: MadeKind }

export const RELICS: Readonly<Record<RelicId, Relic>> = {
  whetstone: { name: 'Whetstone', gold: 160, gains: { damage: 0.12 } },
  heartwood: { name: 'Heartwood', gold: 160, gains: { health: 0.12 } },
  boots: { name: 'Swift boots', gold: 140, gains: { speed: 0.12 } },
  bracers: { name: 'Quick bracers', gold: 180, gains: { rate: 0.15 } },
  hourglass: { name: 'Hourglass', gold: 200, gains: { sooner: 0.15 } },
  flask: { name: 'Healing flask', gold: 220, ability: 'drink' },
  wardStone: { name: 'Ward stone', gold: 240, ability: 'ward' },
  blinkStone: { name: 'Blink stone', gold: 280, ability: 'blink' },
}
export const RELIC_IDS = Object.keys(RELICS) as RelicId[]

/** One that a Champion has, and what was paid for it: selling gives back a share of that. */
export type Held = { relic: RelicId; paid: number }

// What Gear does for whoever holds it. The server, the browser and computer players ask the same questions here.

import { ABILITIES, isMade, madeFor, type AbilityKind } from '../content/abilities.ts'
import { GEAR, GEAR_IDS, MOST_GAIN, type Effects, type Gain, type GearAbility, type GearButton, type GearId, type Held } from '../content/gear.ts'
import type { Picks } from './talents.ts'

/** The share that everything held adds to one thing. */
export const gainOf = (held: readonly Pick<Held, 'gear'>[], gain: Gain): number =>
  Math.min(MOST_GAIN[gain] ?? Infinity, held.reduce((sum, { gear }) => sum + (GEAR[gear].gains[gain] ?? 0), 0))

/** A piece and all that's in it, itself first and each once: its parts, and then theirs. */
export function insideOf(gear: GearId): GearId[] {
  const all = new Set([gear])
  // it grows while it's gone through
  for (const it of all) for (const part of GEAR[it].from) all.add(part)
  return [...all]
}

/** One piece's effect: its own, or what a part of it did. An upgrade never loses one. */
export function effectIn<E extends keyof Effects>(gear: GearId, effect: E): Effects[E] | undefined {
  const from = insideOf(gear).find((it) => GEAR[it].effects?.[effect])
  return from && GEAR[from].effects![effect]
}

/** The best held piece that fits, or null. */
const bestOf = (held: readonly Held[], fits: (gear: GearId) => boolean): GearId | null =>
  held.reduce<GearId | null>((best, { gear }) => (fits(gear) && (!best || GEAR_IDS.indexOf(gear) > GEAR_IDS.indexOf(best)) ? gear : best), null)

/** What everything held does together. The same effect never counts twice. */
export function effectOf<E extends keyof Effects>(held: readonly Held[], effect: E): Effects[E] | undefined {
  const best = bestOf(held, (gear) => effectIn(gear, effect) !== undefined)
  return best ? effectIn(best, effect) : undefined
}

/** The piece whose button it is, of all those held with the same one. */
export const holderOf = (held: readonly Held[], button: GearButton): GearId | null => bestOf(held, (gear) => GEAR[gear].button?.of === button)

export function abilityOn(held: readonly Held[], button: GearButton): GearAbility | null {
  const holder = holderOf(held, button)
  return holder && GEAR[holder].button!.ability
}

/** Seconds before an ability can be used again. A button's is one too. */
export const waitOf = (ability: AbilityKind, picks: Picks, held: readonly Held[]): number =>
  (isMade(ability) ? madeFor(ability, picks) : ABILITIES[ability]).cooldown * (1 - gainOf(held, 'sooner'))

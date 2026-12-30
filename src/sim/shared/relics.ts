// What Relics do for whoever holds them. The server and the browser ask the same questions here.

import { ABILITIES, isMade, madeFor, type AbilityKind } from '../content/abilities.ts'
import { RELICS, type Gain, type Held } from '../content/relics.ts'
import type { Picks } from './talents.ts'

/** The share that everything held adds to one thing. */
export const gainOf = (relics: readonly Held[], gain: Gain): number => relics.reduce((sum, { relic }) => sum + (RELICS[relic].gains?.[gain] ?? 0), 0)

/** Seconds before an ability can be used again. A Relic's own is one too. */
export const waitOf = (ability: AbilityKind, picks: Picks, relics: readonly Held[]): number =>
  (isMade(ability) ? madeFor(ability, picks) : ABILITIES[ability]).cooldown * (1 - gainOf(relics, 'sooner'))

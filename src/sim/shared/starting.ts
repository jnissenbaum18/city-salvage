// What a match starts each Player with. One army and its room are shared out among those of a Team who lead Units.
// That's everyone for now. Once there are Roles it's the Army player alone: one sharer, who then has all of it.

import type { BodyKind } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'

/** Dealt out one at a time, so that nobody has more than one Unit more than another. `place` counts from 0. */
export function startingUnits(sharers: number, place: number): BodyKind[] {
  const all = TUNING.startingArmy.units.flatMap(({ kind, count }) => new Array<BodyKind>(count).fill(kind))
  return all.filter((_, i) => i % sharers === place)
}

/** The army's room, shared out too, but never so little that a talent's Builders fill it. */
export function startingRoom(sharers: number): number {
  const { start, atLeast } = TUNING.population
  return Math.max(atLeast, Math.ceil(start / sharers))
}

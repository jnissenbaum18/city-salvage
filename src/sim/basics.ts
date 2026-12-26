// Small shared types used by every part of the rules.

export type Point = { x: number; y: number }

/** A rectangle in tiles. */
export type Area = { x: number; y: number; w: number; h: number }

/** A Team. There is no special one: never write a rule that tests for team 0. */
export type TeamId = 0 | 1
export const TEAMS: readonly TeamId[] = [0, 1]

/** Who something fights for. Monsters fight for no Team: null. */
export type Side = TeamId | null

/** A Player in one match, person or AI. */
export type PlayerId = number & { readonly _: 'player' }

/** Anything on the map that belongs to the rules: a Champion, a Unit, a monster, a building. */
export type EntityId = number & { readonly _: 'entity' }

export const TICKS_PER_SECOND = 30
export const TICK = 1 / TICKS_PER_SECOND
/** Whole ticks, at least one. */
export const ticks = (seconds: number): number => Math.max(1, Math.round(seconds * TICKS_PER_SECOND))

export const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y)

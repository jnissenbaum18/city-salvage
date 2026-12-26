// Small shared types used by every part of the rules.

export type Point = { x: number; y: number }

/** A rectangle in tiles. */
export type Area = { x: number; y: number; w: number; h: number }

/** A Team. There is no special one: never write a rule that tests for team 0. */
export type TeamId = 0 | 1
export const TEAMS: readonly TeamId[] = [0, 1]

/** A Player in one match, person or AI. */
export type PlayerId = number & { readonly _: 'player' }

/** Anything on the map that belongs to the rules: a Champion, a Core, later Units and buildings. */
export type EntityId = number & { readonly _: 'entity' }

export const TICKS_PER_SECOND = 30
export const TICK = 1 / TICKS_PER_SECOND

export const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y)

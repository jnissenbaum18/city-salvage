// Small shared types used by every system.

export type Vec3 = { x: number; y: number; z: number } // y is up, metres
export const vec = (x: number, y: number, z: number): Vec3 => ({ x, y, z })
export const distance = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

/** A person, stable across reconnects. */
export type PlayerId = string
/** Anything in the city that isn't a player or the Truck. */
export type EntityId = number & { readonly _: 'entity' }
/** One particular gun or piece of armor. */
export type GearId = number & { readonly _: 'gear' }
export type ModuleId = number & { readonly _: 'module' }
export type JobId = number & { readonly _: 'job' }
/** One wall panel or terrain tile (ADR 0002). */
export type SurfaceId = number & { readonly _: 'surface' }

export const TICKS_PER_SECOND = 30
export const TICK = 1 / TICKS_PER_SECOND
export const seconds = (n: number): number => Math.round(n * TICKS_PER_SECOND)

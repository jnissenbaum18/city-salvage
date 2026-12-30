// Where the screen is looking.

import type { Point } from '../sim/basics.ts'
import { worldSize, type Grid } from '../sim/map/shape.ts'
import { SLANT } from './look.ts'
import type { Branch } from '../sim/content/talents.ts'

/** The most that's ever on the screen, in tiles across, whatever the size of the window. The Hero player looks closer, and has no army to run. */
export const WIDEST = { hero: 34, others: 46 } as const
export const widestFor = (role: Branch | null): number => (role === 'hero' ? WIDEST.hero : WIDEST.others)
/** And that much of it from top to bottom, for a tall window. */
const TALLEST = 0.85
/** How near you can look, and how much nearer than the widest view on a big screen. */
const NEAREST = { zoom: 2.2, least: 1.6 }

export type Camera = { x: number; y: number; zoom: number; widest: number; follow: boolean; width: number; height: number; world: { width: number; height: number } }

export const createCamera = (): Camera => ({ x: 0, y: 0, zoom: 1, widest: Infinity, follow: true, width: 1, height: 1, world: { width: 1, height: 1 } })

/** A new match, maybe on a map of another size. */
export function useMap(c: Camera, map: Grid): void {
  c.world = worldSize(map)
  c.x = c.world.width / 2
  c.y = c.world.height / 2
  c.follow = true
}

export const insideMap = (c: Camera, { x, y }: Point): Point => ({
  x: Math.max(0, Math.min(c.world.width, x)),
  y: Math.max(0, Math.min(c.world.height, y)),
})

/** How far past the map's edge the screen may go, so the edge isn't under the panels. */
const PAST_EDGE = 170

/** The centre that keeps the screen on the map, given half of what it shows. */
function kept(wanted: number, half: number, size: number, past: number): number {
  const low = half - past
  const high = size - half + past
  return low > high ? size / 2 : Math.max(low, Math.min(high, wanted))
}

export const toScreen = (c: Camera, p: Point): Point => ({
  x: (p.x - c.x) * c.zoom + c.width / 2,
  y: (p.y - c.y) * c.zoom * SLANT + c.height / 2,
})

export const toWorld = (c: Camera, p: Point): Point => ({
  x: (p.x - c.width / 2) / c.zoom + c.x,
  y: (p.y - c.height / 2) / (c.zoom * SLANT) + c.y,
})

export function lookAt(c: Camera, p: Point): void {
  c.x = kept(p.x, c.width / c.zoom / 2, c.world.width, PAST_EDGE / c.zoom)
  c.y = kept(p.y, c.height / (c.zoom * SLANT) / 2, c.world.height, PAST_EDGE / (c.zoom * SLANT))
}

/** Brings the zoom inside what this Player may see, for when the window, the map or their Role has changed. */
export function keepZoom(c: Camera, factor = 1): void {
  const least = Math.max(c.width / c.widest, c.height / SLANT / (c.widest * TALLEST))
  c.zoom = Math.max(least, Math.min(Math.max(NEAREST.zoom, least * NEAREST.least), c.zoom * factor))
}

export function zoomAt(c: Camera, screen: Point, factor: number): void {
  const before = toWorld(c, screen)
  keepZoom(c, factor)
  if (c.follow) return
  const after = toWorld(c, screen)
  lookAt(c, { x: c.x + before.x - after.x, y: c.y + before.y - after.y })
}

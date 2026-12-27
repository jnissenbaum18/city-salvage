// Where the screen is looking.

import type { Point } from '../sim/basics.ts'
import { WORLD } from '../sim/content/map.ts'
import { SLANT } from './look.ts'

export type Camera = { x: number; y: number; zoom: number; follow: boolean; width: number; height: number }

export const createCamera = (): Camera => ({ x: WORLD.width / 2, y: WORLD.height / 2, zoom: 1, follow: true, width: 1, height: 1 })

export const toScreen = (c: Camera, p: Point): Point => ({
  x: (p.x - c.x) * c.zoom + c.width / 2,
  y: (p.y - c.y) * c.zoom * SLANT + c.height / 2,
})

export const toWorld = (c: Camera, p: Point): Point => ({
  x: (p.x - c.width / 2) / c.zoom + c.x,
  y: (p.y - c.height / 2) / (c.zoom * SLANT) + c.y,
})

export function lookAt(c: Camera, p: Point): void {
  c.x = Math.max(0, Math.min(WORLD.width, p.x))
  c.y = Math.max(0, Math.min(WORLD.height, p.y))
}

export function zoomAt(c: Camera, screen: Point, factor: number): void {
  const before = toWorld(c, screen)
  c.zoom = Math.max(0.3, Math.min(2.2, c.zoom * factor))
  if (c.follow) return
  const after = toWorld(c, screen)
  lookAt(c, { x: c.x + before.x - after.x, y: c.y + before.y - after.y })
}

// The ground with the fog on it: the whole screen, and the dearest thing to paint. It's kept a little bigger than the screen and
// slid about, and only painted again when the fog or the ground does, the view goes past its edge, or the zoom does.

import { worldSize } from '../sim/map/shape.ts'
import type { GameMap } from '../sim/map/types.ts'
import { toScreen, type Camera } from './camera.ts'
import type { Fog } from './fog.ts'
import type { Ground } from './ground.ts'
import { SLANT } from './look.ts'

const MARGIN = 96
const BEYOND = '#131a24'

export function createBackdrop() {
  const canvas = document.createElement('canvas')
  const g = canvas.getContext('2d', { alpha: false })!
  /** What was painted last, in pixels of the whole ground. */
  let seen: [number, number, number, number] | null = null
  let painted: { x: number; y: number; zoom: number; fog: number; land: Ground; version: number } | null = null

  function paint(land: Ground, fog: Fog, map: GameMap, zoom: number, x: number, y: number): void {
    const world = worldSize(map)
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.fillStyle = BEYOND
    g.fillRect(0, 0, canvas.width, canvas.height)
    g.setTransform(zoom, 0, 0, zoom, x + MARGIN, y + MARGIN)
    // only the part that's on it: scaling all of it is slow without a graphics card
    const left = Math.max(0, -(x + MARGIN) / zoom)
    const top = Math.max(0, -(y + MARGIN) / zoom)
    const wide = Math.min(world.width, (canvas.width - x - MARGIN) / zoom) - left
    const high = Math.min(world.height * SLANT, (canvas.height - y - MARGIN) / zoom) - top
    if (wide <= 0 || high <= 0) return
    g.setTransform(1, 0, 0, 1, 0, 0)
    land.draw(g, x + MARGIN, y + MARGIN, zoom, left, top, left + wide, top + high)
    g.setTransform(zoom, 0, 0, zoom, x + MARGIN, y + MARGIN)
    const [across, down] = [fog.canvas.width / world.width, fog.canvas.height / (world.height * SLANT)]
    g.drawImage(fog.canvas, left * across, top * down, wide * across, high * down, left, top, wide, high)
    seen = [left, top, left + wide, top + high]
    painted = { x, y, zoom, fog: fog.version(), land, version: land.version() }
  }

  /** Draws it, and gives where the map's corner is: in whole pixels, so that what stands still is drawn sharp and fast. */
  return (to: CanvasRenderingContext2D, camera: Camera, map: GameMap, land: Ground, fog: Fog): { x: number; y: number } => {
    const corner = toScreen(camera, { x: 0, y: 0 })
    const x = Math.round(corner.x)
    const y = Math.round(corner.y)
    const width = camera.width + MARGIN * 2
    const height = camera.height + MARGIN * 2
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
      painted = null
    }
    if (!painted || painted.land !== land || painted.version !== land.version() || painted.zoom !== camera.zoom || painted.fog !== fog.version() || Math.abs(x - painted.x) > MARGIN || Math.abs(y - painted.y) > MARGIN)
      paint(land, fog, map, camera.zoom, x, y)
    else if (seen) land.ahead(...seen)
    to.setTransform(1, 0, 0, 1, 0, 0)
    if (painted) to.drawImage(canvas, x - painted.x - MARGIN, y - painted.y - MARGIN)
    else {
      to.fillStyle = BEYOND
      to.fillRect(0, 0, camera.width, camera.height)
    }
    return { x, y }
  }
}

export type Backdrop = ReturnType<typeof createBackdrop>

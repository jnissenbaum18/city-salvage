// Edge scrolling: which way a pointer resting at the window's edge pushes the camera. No DOM, so scenarios use it too.

import type { Point } from '../sim/basics.ts'

/** Without mouse capture the pointer can leave the window, so the band can't be only a pixel or two. */
export const EDGE_BAND = 16
/** Passing over an edge, on the way to the other Team's half say, doesn't scroll. Resting there does. */
export const EDGE_WAIT_MS = 120

export function edgePush({ x, y }: Point, width: number, height: number): Point {
  return {
    x: Number(x >= width - EDGE_BAND) - Number(x < EDGE_BAND),
    y: Number(y >= height - EDGE_BAND) - Number(y < EDGE_BAND),
  }
}

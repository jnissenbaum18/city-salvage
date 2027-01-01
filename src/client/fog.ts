// Fog of war as the server sees it: one pixel a tile, stretched so the edges are soft.
// Black where the Team has never seen, dark where it has, and nothing in sight. A tile fades from one to the next.

import type { Grid } from '../sim/map/shape.ts'
import type { View } from '../sim/view.ts'

/** Red, green, blue, and how much it hides. */
const NEVER_SEEN = [0, 0, 0, 255] as const
const SEEN_BEFORE = [12, 18, 28, 118] as const
const IN_SIGHT = 0

const FADE_MS = 220
/** It's painted again no sooner than this, since the whole screen's ground is with it. */
const STEP_MS = 45

export function createFog(map: Grid) {
  const canvas = document.createElement('canvas')
  canvas.width = map.width
  canvas.height = map.height
  const g = canvas.getContext('2d')!
  const image = g.createImageData(map.width, map.height)
  const tiles = map.width * map.height
  /** How much each tile hides: now, and once it has faded. */
  const hides = new Float32Array(tiles).fill(NEVER_SEEN[3])
  const wanted = new Float32Array(tiles).fill(NEVER_SEEN[3])
  let visible: number[] | null = null
  let explored: number[] | null = null
  let fading = false
  let steppedAt = 0
  let version = 0

  function paint(): void {
    const { data } = image
    for (let tile = 0; tile < tiles; tile++) {
      const at = tile * 4
      const hidden = hides[tile]!
      // lighter than what's been seen before, it's that color, and from there it darkens to black
      const black = Math.max(0, (hidden - SEEN_BEFORE[3]) / (NEVER_SEEN[3] - SEEN_BEFORE[3]))
      for (let part = 0; part < 3; part++) data[at + part] = SEEN_BEFORE[part]! * (1 - black)
      data[at + 3] = hidden
    }
    g.putImageData(image, 0, 0)
    version++
  }

  return {
    canvas,
    /** Goes up whenever it looks different. */
    version: (): number => version,
    update(view: View, now: number): void {
      const first = visible === null
      if (view.visible !== visible || view.explored !== explored) {
        visible = view.visible
        explored = view.explored
        for (const tile of explored) wanted[tile] = SEEN_BEFORE[3]
        for (const tile of visible) wanted[tile] = IN_SIGHT
        if (!fading) steppedAt = now
        fading = true
      }
      if (first) {
        hides.set(wanted)
        fading = false
        paint()
        return
      }
      if (!fading || now - steppedAt < STEP_MS) return
      const most = ((now - steppedAt) / FADE_MS) * NEVER_SEEN[3]
      steppedAt = now
      fading = false
      for (let tile = 0; tile < tiles; tile++) {
        const by = wanted[tile]! - hides[tile]!
        if (by === 0) continue
        hides[tile] = Math.abs(by) <= most ? wanted[tile]! : hides[tile]! + Math.sign(by) * most
        if (hides[tile] !== wanted[tile]) fading = true
      }
      paint()
    },
  }
}

export type Fog = ReturnType<typeof createFog>

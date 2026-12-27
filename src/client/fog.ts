// Fog of war as the server sees it: one pixel a tile, stretched so the edges are soft.

import { MAP } from '../sim/content/map.ts'
import type { View } from '../sim/view.ts'

const NEVER_SEEN = 208
const SEEN_BEFORE = 118

export function createFog() {
  const canvas = document.createElement('canvas')
  canvas.width = MAP.width
  canvas.height = MAP.height
  const g = canvas.getContext('2d')!
  const image = g.createImageData(MAP.width, MAP.height)
  let visible: number[] | null = null
  let explored: number[] | null = null

  return {
    canvas,
    update(view: View): void {
      if (view.visible === visible && view.explored === explored) return
      visible = view.visible
      explored = view.explored
      const data = image.data
      for (let i = 0; i < data.length; i += 4) {
        data[i] = 12
        data[i + 1] = 18
        data[i + 2] = 28
        data[i + 3] = NEVER_SEEN
      }
      for (const tile of explored) data[tile * 4 + 3] = SEEN_BEFORE
      for (const tile of visible) data[tile * 4 + 3] = 0
      g.putImageData(image, 0, 0)
    },
  }
}

export type Fog = ReturnType<typeof createFog>

// The thorns across a crossing whose guards live: a hedge of dark briars, as high as a Champion, with pale points. It can go away
// again, so it's drawn each frame among what stands on the ground, and isn't part of the ground's own picture.

import type { Known } from '../sim/shared/known.ts'
import { scatter } from './land.ts'
import { SLANT } from './look.ts'
import { shadow, type G } from './paint.ts'
import { RELIEF_COLOR } from './relief.ts'
import { stamp } from './stamps.ts'

const LOOKS = 5
const BOX = { left: 38, up: 62, right: 38, down: 20 }
const STEMS = ['#1d1524', '#33223f', '#4b3459'] as const
const POINT = '#d9c9ea'

/** One tile's briars: arches one over the other, the nearer the lighter, with points along them. */
function paintBriars(g: G, look: number): void {
  const at = (n: number): number => scatter(look * 41.7 + n * 7.3)
  g.lineCap = 'round'
  for (let i = 0; i < 9; i++) {
    const near = i / 8
    const wide = 15 + at(i) * 15
    const middle = (at(i + 20) - 0.5) * 26
    const foot = -8 + near * 18
    const tall = 26 + at(i + 40) * 26 - near * 12
    const lean = (at(i + 60) - 0.5) * 30
    const [from, over, to] = [[middle - wide, foot], [middle + lean, foot - tall * 1.5], [middle + wide, foot + 2]] as const
    g.strokeStyle = STEMS[Math.min(2, Math.floor(near * 3))]!
    g.lineWidth = 6.5 - near * 1.5
    g.beginPath()
    g.moveTo(...from)
    g.quadraticCurveTo(...over, ...to)
    g.stroke()
    g.fillStyle = POINT
    for (let k = 1; k < 5; k++) {
      const t = k / 5 + (at(i * 5 + k + 80) - 0.5) * 0.12
      const x = (1 - t) ** 2 * from[0] + 2 * t * (1 - t) * over[0] + t * t * to[0]
      const y = (1 - t) ** 2 * from[1] + 2 * t * (1 - t) * over[1] + t * t * to[1]
      const side = k % 2 ? 1 : -1
      g.beginPath()
      g.moveTo(x - 2.4, y)
      g.lineTo(x + side * 4, y - 8.5)
      g.lineTo(x + 2.4, y + 1)
      g.closePath()
      g.fill()
    }
  }
}

/** Its guards stand among them and must be seen, so those in front are drawn before anyone this much behind them. */
const BEHIND = 50

/** `y` is where it's drawn among bodies. */
export type Briar = { x: number; y: number; paint(g: G): void }

/** A clump of the same that's only there to be looked at. */
export const briar = (x: number, y: number, look: number): Briar =>
  ({ x, y, paint: (g) => stamp(g, `briars ${look % LOOKS}`, BOX, 1.4, (to) => paintBriars(to, look % LOOKS), x, y * SLANT) })

/** Back to front. */
export function briarsOf({ map, view }: Known, onScreen: (at: { x: number; y: number }) => boolean): Briar[] {
  return view.thorns.flatMap((tile) => {
    const x = ((tile % map.width) + 0.5) * map.tile
    const y = (Math.floor(tile / map.width) + 0.5) * map.tile
    if (!onScreen({ x, y })) return []
    const look = Math.floor(scatter(tile * 3.1) * LOOKS)
    return [{ x, y: y - BEHIND, paint: (g: G) => stamp(g, `briars ${look}`, BOX, 1.4, (to) => paintBriars(to, look), x, y * SLANT) }]
  })
}

export const shadeBriars = (g: G, briars: readonly Briar[]): void => { for (const { x, y } of briars) shadow(g, x, (y + BEHIND) * SLANT + 6, 22) }

export function drawThornsOnMinimap(g: G, { map, view }: Known, scale: number): void {
  g.fillStyle = RELIEF_COLOR.thorns
  const size = Math.max(3, map.tile * scale)
  for (const tile of view.thorns) g.fillRect((tile % map.width) * map.tile * scale - (size - map.tile * scale) / 2, Math.floor(tile / map.width) * map.tile * scale - (size - map.tile * scale) / 2, size, size)
}

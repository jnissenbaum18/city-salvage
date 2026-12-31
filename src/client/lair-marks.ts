// A Lair, where the monster lord's minions come out: a dark mouth in the ground with horns round it, drawn once your Team has found it.

import type { Point } from '../sim/basics.ts'
import type { Known } from '../sim/shared/known.ts'
import { SLANT } from './look.ts'
import { dot, polygon, type G } from './paint.ts'

const STONE = '#2b2138'
const LIT = '#8a4fd0'
const HORNS = 7

const middleOf = (tile: number, { x, y }: Point): Point => ({ x: (x + 0.5) * tile, y: (y + 0.5) * tile })

export function drawLairs(g: G, { map }: Known, onScreen: (at: Point) => boolean, now: number): void {
  for (const lair of map.lairs) {
    const { x, y } = middleOf(map.tile, lair)
    if (!onScreen({ x, y })) continue
    const wide = map.tile * 1.4
    const foot = y * SLANT
    const oval = (radius: number, color: string): void => {
      g.fillStyle = color
      g.beginPath()
      g.ellipse(x, foot, radius, radius * SLANT, 0, 0, Math.PI * 2)
      g.fill()
    }
    oval(wide, STONE)
    oval(wide * 0.78, '#120c1a')
    g.globalAlpha = 0.35 + Math.sin(now / 700) * 0.12
    oval(wide * 0.5, LIT)
    g.globalAlpha = 1
    // the far ones first
    const round = Array.from({ length: HORNS }, (_, i) => (i / HORNS) * Math.PI * 2 + 0.3).sort((a, b) => Math.sin(a) - Math.sin(b))
    for (const angle of round) {
      const [px, py] = [x + Math.cos(angle) * wide * 0.95, foot + Math.sin(angle) * wide * 0.95 * SLANT]
      g.fillStyle = '#4a3a5e'
      polygon(g, [[px - 7, py + 3], [px + 7, py + 3], [px - Math.cos(angle) * 13, py - 30]])
      dot(g, px, py + 3, 7, STONE)
    }
  }
}

export function drawLairsOnMinimap(g: G, { map }: Known, scale: number): void {
  for (const lair of map.lairs) {
    const at = middleOf(map.tile, lair)
    dot(g, at.x * scale, at.y * scale, 4, '#e3c0ff')
    dot(g, at.x * scale, at.y * scale, 2.6, '#3a1f5c')
  }
}

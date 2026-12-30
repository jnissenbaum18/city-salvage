// 0. As it was: a ring that shrinks to the click, white or red, and a green ring where your Champion is going.

import { SLANT } from '../look.ts'
import type { G } from '../paint.ts'
import type { Point } from '../../sim/basics.ts'
import type { OrderStyle } from './style.ts'

function ring(g: G, at: Point, radius: number, color: string): void {
  g.strokeStyle = color
  g.lineWidth = 2.5
  g.beginPath()
  g.ellipse(at.x, at.y * SLANT, radius, radius * SLANT, 0, 0, Math.PI * 2)
  g.stroke()
}

export const today: OrderStyle = {
  name: 'As now',
  lasts: 450,
  under: ({ g }, { kind, clicked }, age) => ring(g, clicked, 6 + (1 - age / 450) * 22, kind === 'attack' || kind === 'attackMove' ? '#ff6b5c' : '#ffffff'),
  destination: ({ g }, at) => ring(g, at, 9, '#8dffb6'),
  cursor: () => '',
  noise: () => [],
  hold: null,
  leans: false,
}

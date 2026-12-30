// While a line is being drawn: each Unit where it will stand, and which way they'll face.

import type { EntityId } from '../sim/basics.ts'
import { bodyOf } from '../sim/content/kinds.ts'
import type { Known } from '../sim/shared/known.ts'
import { drawBody } from './body-shapes.ts'
import { placesAlong, type DrawnLine } from './line-drawing.ts'
import { ownerLook, SLANT } from './look.ts'
import type { G } from './paint.ts'

const COLOR = { move: '#6dff9c', attackMove: '#ffd23f' } as const

export function drawLinePreview(g: G, known: Known, units: readonly EntityId[], line: DrawnLine): void {
  const { view, me } = known
  const { standing, facing } = placesAlong(known, units, line)
  if (standing.length === 0) return
  const color = COLOR[line.type]
  g.strokeStyle = color
  g.lineWidth = 2
  g.setLineDash([7, 5])
  g.beginPath()
  g.moveTo(line.from.x, line.from.y * SLANT)
  g.lineTo(line.to.x, line.to.y * SLANT)
  g.stroke()
  g.setLineDash([])

  // an arrowhead ahead of the middle of the line
  const x = (line.from.x + line.to.x) / 2
  const y = (line.from.y + line.to.y) / 2
  const point = (ahead: number, aside: number): [number, number] => [
    x + Math.cos(facing) * ahead - Math.sin(facing) * aside,
    (y + Math.sin(facing) * ahead + Math.cos(facing) * aside) * SLANT,
  ]
  g.fillStyle = color
  g.beginPath()
  g.moveTo(...point(62, 0))
  g.lineTo(...point(38, 17))
  g.lineTo(...point(45, 0))
  g.lineTo(...point(38, -17))
  g.fill()

  standing.sort((a, b) => a.at.y - b.at.y)
  for (const { kind, at } of standing) {
    const { radius } = bodyOf(kind)
    g.beginPath()
    g.ellipse(at.x, at.y * SLANT, radius + 3, (radius + 3) * SLANT, 0, 0, Math.PI * 2)
    g.stroke()
  }
  g.globalAlpha = 0.6
  const look = ownerLook(view, view.you.team, me.id)
  for (const { kind, at } of standing) drawBody(g, kind, look, 1, 0, at.x, at.y * SLANT)
  g.globalAlpha = 1
}

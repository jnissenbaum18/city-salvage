// What teammates signalled, in the color of whoever did: on the map, on the minimap, and at the edge of the screen when it's out of view.

import type { Point } from '../sim/basics.ts'
import type { SignalKind } from '../sim/content/signals.ts'
import type { Known } from '../sim/shared/known.ts'
import { toScreen, type Camera } from './camera.ts'
import { ownerLook, SLANT } from './look.ts'
import type { G } from './paint.ts'
import { SIGNAL_LOOK } from './signal-ring.ts'
import { SIGNS, type Sign } from './talent-icons.ts'

/** The part of the screen with no panels in front of it, and how much of its top left corner requests take while there are any. */
export type Clear = { left: number; top: number; right: number; bottom: number; requests: Point }

/** `rem` is what the panels are measured in: index.html. */
export const clearOf = (width: number, height: number, rem: number): Clear =>
  ({ left: rem * 0.65, top: rem, right: width - rem * 0.65, bottom: height - rem * 2.15, requests: { x: rem * 2.6, y: rem * 2.6 } })

const shapes = new Map<Sign, Path2D>()

/** A picture that's seen on any ground, in the middle of a place. */
export function drawSign(g: G, name: Sign, x: number, y: number, size: number, color: string): void {
  let shape = shapes.get(name)
  if (!shape) shapes.set(name, shape = new Path2D(SIGNS[name]))
  g.save()
  g.translate(x - size / 2, y - size / 2)
  g.scale(size / 24, size / 24)
  g.lineJoin = 'round'
  g.lineWidth = 5
  g.strokeStyle = '#10141c'
  g.stroke(shape)
  g.lineWidth = 2
  g.fillStyle = color
  g.strokeStyle = '#fff'
  g.stroke(shape)
  g.fill(shape, 'evenodd')
  g.restore()
}

const marks = ({ view }: Known): { at: Point; kind: SignalKind; color: string; yours: boolean }[] =>
  view.signals.map(({ at, kind, by }) => ({ at, kind, color: ownerLook(view, view.you.team, by).color, yours: by === view.you.player }))

/** Over everything, with two rings that close in on the place. */
export function drawSignals(g: G, known: Known, now: number): void {
  for (const { at, kind, color } of marks(known)) {
    g.strokeStyle = color
    g.lineWidth = 3
    for (const part of [0, 0.5]) {
      const closed = (now / 900 + part) % 1
      const radius = 64 - closed * 44
      g.globalAlpha = Math.min(1, closed * 2)
      g.beginPath()
      g.ellipse(at.x, at.y * SLANT, radius, radius * SLANT, 0, 0, Math.PI * 2)
      g.stroke()
    }
    g.globalAlpha = 1
    drawSign(g, SIGNAL_LOOK[kind].sign, at.x, at.y * SLANT - 40 + Math.sin(now / 180) * 3, 42, color)
  }
}

export function drawSignalsOnMinimap(g: G, known: Known, scale: number, now: number): void {
  for (const { at, kind, color } of marks(known)) {
    g.strokeStyle = color
    g.lineWidth = 2
    g.beginPath()
    g.arc(at.x * scale, at.y * scale, 16 - ((now / 100) % 9), 0, Math.PI * 2)
    g.stroke()
    drawSign(g, SIGNAL_LOOK[kind].sign, at.x * scale, at.y * scale, 16, color)
  }
}

/** Where the way from the middle of the clear part to this place leaves it, and which way that goes. Null while it's in view. */
export function edgeToward(at: Point, { left, top, right, bottom }: Omit<Clear, 'requests'>): (Point & { angle: number }) | null {
  if (at.x >= left && at.x <= right && at.y >= top && at.y <= bottom) return null
  const x = (left + right) / 2
  const y = (top + bottom) / 2
  const dx = at.x - x
  const dy = at.y - y
  const part = Math.min(dx ? (right - left) / 2 / Math.abs(dx) : Infinity, dy ? (bottom - top) / 2 / Math.abs(dy) : Infinity)
  return { x: x + dx * part, y: y + dy * part, angle: Math.atan2(dy, dx) }
}

const DISC = 21

/** On the screen itself. You know where your own are. */
export function drawSignalArrows(g: G, known: Known, camera: Camera, clear: Clear, now: number): void {
  for (const { at, kind, color, yours } of marks(known)) {
    const edge = yours ? null : edgeToward(toScreen(camera, at), clear)
    if (!edge) continue
    if (known.view.requests.length && edge.x < clear.requests.x) edge.y = Math.max(edge.y, clear.requests.y)
    const out = 5 + Math.sin(now / 140) * 3
    g.save()
    g.translate(edge.x, edge.y)
    g.fillStyle = 'rgba(14,16,20,.88)'
    g.strokeStyle = color
    g.lineWidth = 3
    g.beginPath()
    g.arc(0, 0, DISC, 0, Math.PI * 2)
    g.fill()
    g.stroke()
    g.rotate(edge.angle)
    g.fillStyle = color
    g.strokeStyle = '#10141c'
    g.lineWidth = 2
    g.beginPath()
    g.moveTo(DISC + out + 13, 0)
    g.lineTo(DISC + out, -10)
    g.lineTo(DISC + out, 10)
    g.closePath()
    g.stroke()
    g.fill()
    g.restore()
    drawSign(g, SIGNAL_LOOK[kind].sign, edge.x, edge.y, 24, color)
  }
}

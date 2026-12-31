// 3. Thread: a line runs from each Unit to where it was sent, and is drawn in after it. Command & Conquer's target lines, but brief.
// It's straight, so it says who goes where and not which way round a rock.

import { SLANT } from '../look.ts'
import type { Point } from '../../sim/basics.ts'
import type { G } from '../paint.ts'
import { arrow, hammer, key, no, sword } from './cursors.ts'
import { COLOR, colorOf, cross, edged, fade, flat, NO, placeOf, senders, settle, sizeAt, type Look, type OrderStyle } from './style.ts'

const LASTS = 620
const DRAWN = 130

function diamond(g: G, reach: number): void {
  g.beginPath()
  g.moveTo(0, -reach)
  g.lineTo(reach, 0)
  g.lineTo(0, reach)
  g.lineTo(-reach, 0)
  g.closePath()
}

const between = (a: Point, b: Point, part: number): Point => ({ x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part })

function thread({ g }: Look, from: Point, to: Point, color: string, width: number, alpha: number, dashed: boolean): void {
  g.save()
  g.globalAlpha = alpha
  g.lineCap = dashed ? 'butt' : 'round'
  if (dashed) g.setLineDash([9, 6])
  g.beginPath()
  g.moveTo(from.x, from.y * SLANT)
  g.lineTo(to.x, to.y * SLANT)
  edged(g, color, width)
  g.restore()
}

export const threadStyle: OrderStyle = {
  name: 'Thread',
  about: 'A thread from each Unit to where it goes',
  lasts: LASTS,
  ground(look, mark, age) {
    if (mark.cant) return
    const size = sizeAt(look.zoom)
    const color = colorOf(mark)
    const fight = mark.kind === 'attack' || mark.kind === 'attackMove'
    const to = placeOf(look, mark)
    const head = mark.held ? 1 : settle(age, DRAWN)
    const tail = mark.held ? 0 : 1 - fade(age, 190, LASTS - 80)
    const going = senders(look, mark.goes)
    for (const { at, radius } of going) {
      const long = Math.hypot(to.x - at.x, to.y - at.y)
      if (long < radius + 10) continue
      // from its edge, and to the edge of what it's sent at
      const start = between(at, to, Math.min(0.5, (radius + 6) / long))
      const end = between(at, to, Math.max(0.5, 1 - ((mark.target?.half ?? 0) + 6) / long))
      if (head > tail) thread(look, between(start, end, tail), between(start, end, head), color, (going.length > 1 ? 1.4 : 2.2) * size, going.length > 1 ? 0.6 : 0.9, fight)
    }
    flat(look, to, mark.held ? 1 : fade(age, LASTS - 220, LASTS), size, (g) => {
      const grown = mark.held ? 1 : 0.4 + 0.6 * settle(age - 60, 140)
      if (fight) cross(g, 7 * grown)
      else if (mark.kind === 'act' || mark.kind === 'open') {
        g.beginPath()
        g.rect(-7 * grown, -7 * grown, 14 * grown, 14 * grown)
      } else diamond(g, 8 * grown)
      edged(g, color, 2.5)
    })
  },
  destination(look, at) {
    flat(look, at, 0.75, sizeAt(look.zoom), (g) => {
      diamond(g, 4)
      edged(g, COLOR.move, 1.5)
    })
  },
  cursor(meaning) {
    if (!meaning) return arrow()
    if (meaning.cant) return no()
    if (meaning.kind === 'attack') return sword()
    if (meaning.kind === 'open') return key()
    return meaning.kind === 'act' ? hammer() : arrow()
  },
  noise: ({ kind, cant }) => cant ? NO
    : kind === 'attack' || kind === 'attackMove' ? [{ pitch: 330, seconds: 0.11, wave: 'triangle', loud: 0.05, to: 760 }]
    : [{ pitch: 420, seconds: 0.1, wave: 'sine', loud: 0.04, to: 720 }],
  hold: { every: 100, shown: 'follows' },
  leans: true,
}

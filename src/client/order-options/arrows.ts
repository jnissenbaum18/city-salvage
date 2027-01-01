// 1. Arrows, the nearest to League of Legends and Dota 2: four small arrowheads close in on the point and are gone.

import { arrow, hammer, key, no, sword } from './cursors.ts'
import { circle, colorOf, edged, fade, flat, NO, placeOf, settle, sizeAt, type OrderStyle } from './style.ts'
import type { G } from '../paint.ts'

const LASTS = 420

/** Four arrowheads that point at the middle, their tips this far from it. */
function heads(g: G, away: number, long: number, turn: number, color: string): void {
  g.beginPath()
  for (let i = 0; i < 4; i++) {
    const angle = turn + (i * Math.PI) / 2
    const at = (out: number, aside: number): [number, number] => [Math.cos(angle) * out - Math.sin(angle) * aside, Math.sin(angle) * out + Math.cos(angle) * aside]
    g.moveTo(...at(away, 0))
    g.lineTo(...at(away + long, long * 0.62))
    g.lineTo(...at(away + long * 0.68, 0))
    g.lineTo(...at(away + long, -long * 0.62))
    g.closePath()
  }
  g.strokeStyle = 'rgba(10,14,22,.8)'
  g.lineWidth = 3
  g.stroke()
  g.fillStyle = color
  g.fill()
}

export const arrows: OrderStyle = {
  name: 'Arrows',
  about: 'Arrows close in on the point',
  lasts: LASTS,
  ground(look, mark, age) {
    if (mark.cant) return
    const closing = 1 - settle(age, 190)
    const alpha = fade(age, 240, LASTS)
    const { target } = mark
    const size = target ? 1 : sizeAt(look.zoom)
    // on the diagonals for a fight, and square on for a walk
    const turn = mark.kind === 'attack' || mark.kind === 'attackMove' ? Math.PI / 4 : 0
    flat(look, placeOf(look, mark), alpha, size, (g) => {
      const rest = target ? target.half + 9 : mark.goes.length > 1 ? 14 : 6
      heads(g, rest + closing * 17, target ? 14 : 13, turn, colorOf(mark))
      // the one aimed at blinks, twice
      if (target && Math.floor(age / 75) % 2 === 0 && age < 300) {
        circle(g, target.half + 7)
        edged(g, colorOf(mark), 2.5)
      }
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
    : kind === 'attack' || kind === 'attackMove' ? [{ pitch: 620, seconds: 0.05, wave: 'triangle', loud: 0.05, to: 300 }]
    : [{ pitch: 900, seconds: 0.035, wave: 'sine', loud: 0.035, to: 640 }],
  hold: { every: 250, shown: 'again' },
  leans: true,
  flashes: true,
}

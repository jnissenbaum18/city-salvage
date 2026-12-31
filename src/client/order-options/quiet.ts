// 2. Quiet, nearly invisible: the Units and the pointer answer, and the ground has only a speck.

import { arrow, hammer, key, no, reticle } from './cursors.ts'
import { circle, colorOf, corners, edged, fade, flat, NO, placeOf, senders, settle, sizeAt, type OrderStyle } from './style.ts'

const LASTS = 280

export const quiet: OrderStyle = {
  name: 'Quiet',
  about: 'Only your Units and the pointer answer',
  lasts: LASTS,
  ground(look, mark, age) {
    if (mark.cant) return
    const alpha = fade(age, 60, LASTS)
    // a glint on the ring of everyone who heard
    for (const { at, radius } of senders(look, mark.goes)) {
      flat(look, at, alpha * 0.9, 1, (g) => {
        circle(g, radius + 5 + settle(age, LASTS) * 3)
        g.strokeStyle = '#ffffff'
        g.lineWidth = 2
        g.stroke()
      })
    }
    const { target } = mark
    if (!target) {
      flat(look, mark.at, alpha, sizeAt(look.zoom), (g) => {
        circle(g, mark.kind === 'attackMove' ? 4.5 : 3)
        g.fillStyle = 'rgba(10,14,22,.7)'
        g.lineWidth = 3
        g.strokeStyle = 'rgba(10,14,22,.7)'
        g.stroke()
        g.fillStyle = colorOf(mark)
        g.fill()
      })
      return
    }
    flat(look, placeOf(look, mark), alpha, 1, (g) => {
      if (mark.kind === 'attack') circle(g, target.half + 9)
      else corners(g, target.half + 3, Math.min(12, target.half * 0.6))
      edged(g, colorOf(mark), 1.5)
    })
  },
  cursor(meaning) {
    if (!meaning) return arrow()
    if (meaning.cant) return no()
    if (meaning.kind === 'attack') return reticle('#fff2ef', true)
    if (meaning.kind === 'open') return key()
    return meaning.kind === 'act' ? hammer() : arrow()
  },
  noise: ({ cant }) => (cant ? NO : []),
  hold: { every: 100, shown: 'none' },
  leans: true,
  flashes: true,
}

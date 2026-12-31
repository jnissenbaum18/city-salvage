// 5. Brackets: what's under the pointer is framed before you press, and the press snaps the frame shut. You know what a click will do.

import { arrow, key, no } from './cursors.ts'
import { colorOf, corners, edged, fade, flat, NO, placeOf, settle, sizeAt, type Look, type OrderStyle } from './style.ts'
import type { Mark, Meaning } from '../controls.ts'

const LASTS = 380
const OPEN = 9

/** Square on for something to do, and on its point for a fight, so that it never hangs on color. */
function frame(look: Look, of: Pick<Mark, 'kind' | 'cant' | 'target' | 'at'> & Pick<Meaning, 'goes'>, open: number, alpha: number, width: number): void {
  const { target } = of
  const half = target ? target.half + 5 : of.goes.length > 1 ? 17 : 10
  flat(look, placeOf(look, of), alpha, target ? 1 : sizeAt(look.zoom), (g) => {
    if (of.kind === 'attack' || of.kind === 'attackMove') g.rotate(Math.PI / 4)
    corners(g, half + open, Math.max(4, Math.min(14, half * 0.55)))
    edged(g, colorOf(of), width)
  })
}

export const brackets: OrderStyle = {
  name: 'Brackets',
  about: 'Brackets show what a click will do, and snap shut',
  lasts: LASTS,
  hover(look, meaning) {
    if (meaning.target && !meaning.cant) frame(look, meaning, OPEN, 0.75, 1.8)
  },
  ground(look, mark, age) {
    if (!mark.cant) frame(look, mark, mark.held ? 0 : OPEN * (1 - settle(age, 110)), mark.held ? 0.9 : fade(age, 180, LASTS), 2.8)
  },
  cursor: (meaning) => (meaning?.cant ? no() : meaning?.kind === 'open' ? key() : arrow()),
  noise: ({ kind, cant }) => cant ? NO
    : kind === 'move' ? [{ pitch: 1200, seconds: 0.02, wave: 'triangle', loud: 0.035 }]
    : [{ pitch: 1100, seconds: 0.025, wave: 'triangle', loud: 0.045 }, { pitch: kind === 'act' ? 1500 : 700, seconds: 0.04, wave: 'triangle', loud: 0.045, after: 0.045 }],
  hold: { every: 150, shown: 'follows' },
  leans: true,
}

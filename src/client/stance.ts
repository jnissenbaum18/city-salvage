// Hold: who it's for, and the mark on whoever is holding. Its button is in army-panel.ts.

import type { Seen, View } from '../sim/view.ts'
import { bodyRole } from './look.ts'
import type { G } from './paint.ts'
import { stamp } from './stamps.ts'
import { SIGNS } from './talent-icons.ts'

/** Your Army Units among these: Hold is offered for them. */
export const soldiersIn = (view: View, has: (id: Seen['id']) => boolean): Seen[] =>
  view.entities.filter((it) => it.owner === view.you.player && has(it.id) && bodyRole(it.kind) === 'army')

const BOX = { left: 8, up: 8, right: 8, down: 8 }

/** A small gold shield. */
export function drawHolding(g: G, x: number, y: number): void {
  stamp(g, 'holding', BOX, 1.4, (to) => {
    to.scale(0.5, 0.5)
    to.translate(-12, -12)
    to.fillStyle = '#f2c14e'
    to.fill(new Path2D(SIGNS.shield))
  }, x, y)
}

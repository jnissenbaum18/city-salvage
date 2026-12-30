// Drawing the line a group stands along: the press sends them there at once, as it always has, and dragging on from it redraws where they stand.

import type { EntityId, Point } from '../sim/basics.ts'
import { STARTING_FORMATION } from '../sim/content/formations.ts'
import { bodyOf, type BodyKind } from '../sim/content/kinds.ts'
import type { Order } from '../sim/orders.ts'
import { isLine, standInRows } from '../sim/shared/formation.ts'
import type { Known } from '../sim/shared/known.ts'

export type LineOrder = 'move' | 'attackMove'
/** On the map, from where the press began. */
export type DrawnLine = { type: LineOrder; from: Point; to: Point }

/** A click with a shaky hand isn't a drag: it has to go on this long, and this far on the screen. */
const HELD_MS = 130
const FAR = 24

export function createLineDrawing() {
  let press: { type: LineOrder; pointer: Point; from: Point; at: number } | null = null
  let line: DrawnLine | null = null

  return {
    begin(type: LineOrder, pointer: Point, from: Point, now: number): void {
      press = { type, pointer, from, at: now }
      line = null
    },
    drag(pointer: Point, to: Point, now: number): void {
      if (!press) return
      if (!line && (now - press.at < HELD_MS || Math.hypot(pointer.x - press.pointer.x, pointer.y - press.pointer.y) < FAR)) return
      line = { type: press.type, from: press.from, to }
    },
    /** What's been drawn so far, if that's a line. */
    line: (): DrawnLine | null => (line && isLine(line.from, line.to) ? line : null),
    /** False if there was none. */
    cancel(): boolean {
      const had = line !== null
      press = null
      line = null
      return had
    },
  }
}

export type Standing = { kind: BodyKind; at: Point }

/** Who would go, as the server decides it: Builders don't attack. One alone has no line to stand in. */
export function marchers(known: Known, units: readonly EntityId[], type: LineOrder) {
  const going = units.flatMap((id) => {
    const { kind, x, y, formation = STARTING_FORMATION } = known.byId.get(id) ?? {}
    return kind !== undefined && (type === 'move' || bodyOf(kind as BodyKind).role !== 'builder') ? [{ id, kind: kind as BodyKind, x: x!, y: y!, formation }] : []
  })
  return going.length > 1 ? going : []
}

/** Where each will stand, worked out as the server does. */
export function placesAlong(known: Known, units: readonly EntityId[], { type, from, to }: DrawnLine): { standing: Standing[]; facing: number } {
  const going = marchers(known, units, type)
  const core = known.map.cores.find(({ team }) => team === known.view.you.team)!
  const { places, facing } = standInRows(known.ground(), going, to, from, core.x < known.map.width / 2 ? 1 : -1)
  return { standing: going.map(({ kind }, i) => ({ kind, at: places[i]! })), facing }
}

export const orderFor = ({ type, from, to }: DrawnLine, units: EntityId[]): Order => ({ type, from, to, units })

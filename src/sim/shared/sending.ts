// How a group that's sent somewhere will stand: in rows or not, and which way they face.
// The browser shows the same before the server answers, so it's worked out only here.

import type { Point } from '../basics.ts'
import { FORMING } from '../content/formations.ts'
import { bodyOf } from '../content/kinds.ts'
import { standInRows, type Member } from './formation.ts'
import type { Terrain } from './standing.ts'

/** `ahead` is the way the rows it stands in face, or null out of any. */
export type Sent = Member & { together: boolean; ahead: Point | null }
/** `from` is where a line somebody drew begins. */
export type Sending = { type: 'move' | 'attackMove'; to: Point; from?: Point | undefined }

/** Sums of these come out the same in any order, and opposite for the other Team. */
export const even = (value: number): number => (Math.sign(value) * Math.round(Math.abs(value) * 1024)) / 1024

export const marchTogether = (group: readonly Pick<Sent, 'kind' | 'together'>[]): boolean =>
  group.filter(({ kind, together }) => together && bodyOf(kind).role === 'army').length > 1

/** From the middle of a group to a place: how far, and which way. */
export function wayTo(group: readonly Point[], to: Point): { far: number; way: Point } {
  let x = 0
  let y = 0
  for (const it of group) {
    x += even(to.x - it.x)
    y += even(to.y - it.y)
  }
  const all = Math.hypot(x, y)
  return { far: all / group.length, way: all > 0 ? { x: x / all, y: y / all } : { x: 0, y: 0 } }
}

/** The way their rows face, if most of them stand in rows and those agree. */
export function facingOf(group: readonly Pick<Sent, 'ahead'>[]): Point | undefined {
  let x = 0
  let y = 0
  let count = 0
  for (const { ahead } of group) {
    if (!ahead) continue
    x += even(ahead.x)
    y += even(ahead.y)
    count++
  }
  const all = Math.hypot(x, y)
  return count * 2 > group.length && all > count * 0.9 ? { x: x / all, y: y / all } : undefined
}

/**
 * The way they go on facing, or nothing if they turn to where they're going. A nudge never turns them, and nor does
 * walking back: turning round would have everyone change places, and leave the shooters nearest whoever they're leaving.
 */
export function keepsFacing(group: readonly (Point & Pick<Sent, 'ahead'>)[], to: Point, fighting: boolean): Point | undefined {
  const ahead = facingOf(group)
  if (!ahead) return undefined
  const { far, way } = wayTo(group, to)
  return far <= FORMING.nudge || (!fighting && way.x * ahead.x + way.y * ahead.y < -0.2) ? ahead : undefined
}

/** Their places in rows: to fight, Together or along a line. Null is a square. */
export function rowsFor(ground: Terrain, group: readonly Sent[], { type, to, from }: Sending, forward: number): ReturnType<typeof standInRows> | null {
  if (type !== 'attackMove' && !from && !marchTogether(group)) return null
  return standInRows(ground, group, to, from, forward, from ? undefined : keepsFacing(group, to, type === 'attackMove'))
}

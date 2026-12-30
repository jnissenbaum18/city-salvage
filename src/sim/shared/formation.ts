// Where each of a group stands: tough Units in front, shooters behind them, then Healers, then siege engines.
// The browser draws the same places while a line is being drawn, so they're worked out only here.

import { distance, type Point } from '../basics.ts'
import { bodyOf, type BodyKind } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import { worldSize } from '../map/shape.ts'
import { snap, standingSpot, type Terrain } from './standing.ts'

/** From the front to the back. */
const ROWS = ['front', 'shooters', 'helpers', 'siege'] as const
export type Row = (typeof ROWS)[number]

/** From what it does, so that a new kind has its place already. */
export function rowOf(kind: BodyKind): Row {
  const { attack, prefers } = bodyOf(kind)
  if (!attack) return 'helpers'
  if (prefers === 'buildings') return 'siege'
  return attack.reach >= TUNING.rows.shootersReach ? 'shooters' : 'front'
}

/** The first row that anyone in the group belongs to. */
export const frontOf = (kinds: readonly BodyKind[]): Row | undefined => ROWS.find((row) => kinds.some((kind) => rowOf(kind) === row))

export type Member = Point & { kind: BodyKind }
type Formation = {
  /** One for each member, in the order they were given. */
  places: Point[]
  /** The way the group faces: one long. */
  ahead: Point
}

/** Rounded the same either side of nothing, so that groups turned half round stand turned half round. */
const even = (value: number): number => (Math.sign(value) * Math.round(Math.abs(value) * 64)) / 64

/** Whether two points are far enough apart to be a line someone drew. */
export const isLine = (from: Point, to: Point): boolean => distance(from, to) >= TUNING.rows.shortestLine

/**
 * With `from`, the front row stands on the line drawn from there to `to`, and faces left of the way it was drawn: drawn
 * downward, the group faces right. Without it they stand round `to`, facing the way they're going.
 */
function formUp(members: readonly Member[], to: Point, from: Point | undefined, forward: number): Formation {
  const { space, upright, deep, widest, wide, near } = TUNING.rows
  const drawn = from !== undefined && isLine(from, to)
  const middle = drawn ? { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 } : { x: to.x, y: to.y }

  let along: Point
  if (drawn) {
    const length = distance(from, to)
    along = { x: (to.x - from.x) / length, y: (to.y - from.y) / length }
  } else {
    // from the middle of where they are now
    let x = 0
    let y = 0
    for (const member of members) {
      x += even(to.x - member.x)
      y += even(to.y - member.y)
    }
    const away = Math.hypot(x, y)
    along = away > near * members.length ? { x: -y / away, y: x / away } : { x: 0, y: forward }
  }
  const ahead = { x: along.y, y: -along.x }
  if (members.length < 2) return { places: members.map(() => middle), ahead }

  const standing = members.map(({ kind, x, y }, index) => {
    const { radius, health } = bodyOf(kind)
    const dx = x - middle.x
    const dy = y - middle.y
    return { index, radius, health, row: rowOf(kind), side: even(dx * along.x + dy * along.y), front: even(dx * ahead.x + dy * ahead.y) }
  })
  type Standing = (typeof standing)[number]
  const room = (a: Standing, b: Standing): number => (a.radius + b.radius) * (1 + upright * Math.abs(along.y)) + space
  const all = standing.reduce((sum, { radius }) => sum + radius * 2 + space, 0)
  const width = drawn ? distance(from, to) : all / Math.max(1, Math.sqrt(members.length) / wide)

  const lines: { line: Standing[]; spread: number }[] = []
  for (const row of ROWS) {
    // the toughest first, then whoever is further ahead already: never by how they were listed
    const inRow = standing.filter((it) => it.row === row).sort((a, b) => b.health - a.health || b.front - a.front || a.side - b.side)
    let line: Standing[] = []
    let taken = 0
    let spread = 0
    const close = (last: boolean): void => {
      if (line.length === 0) return
      // a short last line stands as close as the one before it
      if (drawn && line.length > 1 && !(last && spread)) spread = Math.min(widest - space, Math.max(0, (width - taken) / (line.length - 1)))
      lines.push({ line, spread })
    }
    for (const it of inRow) {
      const more = line.length ? room(line[line.length - 1]!, it) : 0
      if (line.length && taken + more > width) {
        close(false)
        line = [it]
        taken = 0
      } else {
        line.push(it)
        taken += more
      }
    }
    close(true)
  }

  const places: Point[] = members.map(() => middle)
  const thick = lines.map(({ line }) => Math.max(...line.map(({ radius }) => radius)))
  const depth = lines.reduce((sum, _, i) => sum + (i ? thick[i - 1]! + thick[i]! + deep : 0), 0)
  let back = drawn ? 0 : -depth / 2
  lines.forEach(({ line, spread }, i) => {
    if (i) back += thick[i - 1]! + thick[i]! + deep
    // from one end to the other as they stand now, so that they don't walk through each other
    line.sort((a, b) => a.side - b.side || b.front - a.front)
    let side = 0
    const sides = line.map((it, n) => (side += n ? room(line[n - 1]!, it) + spread : 0))
    line.forEach(({ index }, n) => {
      const out = sides[n]! - side / 2
      places[index] = { x: middle.x + even(along.x * out - ahead.x * back), y: middle.y + even(along.y * out - ahead.y * back) }
    })
  })
  return { places, ahead }
}

/** Where they'll really stand, on the ground a Team knows, and the angle they face. Both points may be anywhere. */
export function standInRows(ground: Terrain, members: readonly Member[], to: Point, from: Point | undefined, forward: number): { places: Point[]; facing: number } {
  const { width, height } = worldSize(ground)
  const onMap = ({ x, y }: Point): Point => {
    const at = { x: Math.min(width, Math.max(0, x)), y: Math.min(height, Math.max(0, y)) }
    snap(ground, at)
    return at
  }
  const { places, ahead } = formUp(members, onMap(to), from && onMap(from), forward)
  return { places: places.map((place, i) => standingSpot(ground, onMap(place), bodyOf(members[i]!.kind).radius, members[i]!)), facing: Math.atan2(ahead.y, ahead.x) }
}

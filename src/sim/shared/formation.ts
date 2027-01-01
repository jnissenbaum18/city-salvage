// Where each of a group stands: tough Units in front, shooters behind them, then Healers, then siege engines.
// The browser draws the same places while a line is being drawn, so they're worked out only here.

import { distance, type Point } from '../basics.ts'
import { FORMATIONS, type FormationKind } from '../content/formations.ts'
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

export type Member = Point & { kind: BodyKind; formation: FormationKind }
type Formation = {
  /** One for each member, in the order they were given. */
  places: Point[]
  /** The way the group faces: one long. */
  ahead: Point
}

/** Rounded the same either side of nothing, so that groups turned half round stand turned half round. */
const even = (value: number): number => (Math.sign(value) * Math.round(Math.abs(value) * 64)) / 64

/** Those in reach of each other, one to the next, by their places in the list. */
export function gathered(all: readonly Point[], within: number): number[][] {
  const left = new Set(all.keys())
  const groups: number[][] = []
  for (const first of left) {
    left.delete(first)
    const group = [first]
    for (const at of group) {
      for (const other of left) {
        if (distance(all[at]!, all[other]!) > within) continue
        left.delete(other)
        group.push(other)
      }
    }
    groups.push(group)
  }
  return groups
}

/** Whether two points are far enough apart to be a line someone drew. */
export const isLine = (from: Point, to: Point): boolean => distance(from, to) >= TUNING.rows.shortestLine

/**
 * With `from`, the front row stands on the line drawn from there to `to`, and faces left of the way it was drawn: drawn
 * downward, the group faces right. Without it they stand round `to`, facing the way they're going, or `keep` if that's given.
 */
function formUp(members: readonly Member[], to: Point, from: Point | undefined, forward: number, keep: Point | undefined): Formation {
  const { upright, near } = TUNING.rows
  const { beside, above } = TUNING.elbowRoom
  const drawn = from !== undefined && isLine(from, to)
  const middle = drawn ? { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 } : { x: to.x, y: to.y }

  let along: Point
  if (drawn) {
    const length = distance(from, to)
    along = { x: (to.x - from.x) / length, y: (to.y - from.y) / length }
  } else if (keep) {
    along = { x: -keep.y, y: keep.x }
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

  const standing = members.map(({ kind, formation, x, y }, index) => {
    const { radius, health } = bodyOf(kind)
    const dx = x - middle.x
    const dy = y - middle.y
    return { index, kind, radius, health, ...FORMATIONS[formation].spacing, row: rowOf(kind), side: even(dx * along.x + dy * along.y), front: even(dx * ahead.x + dy * ahead.y) }
  })
  type Standing = (typeof standing)[number]
  // friends push each other this far apart anyway, and nobody should be given a place they'd be pushed off
  const elbows = (way: Point): number => beside + (above - beside) * Math.abs(way.y)
  // between two in different formations, half of each
  const room = (a: Standing, b: Standing): number => (a.radius + b.radius) * (1 + upright * Math.abs(along.y)) + Math.max((a.space + b.space) / 2, elbows(along))
  const mean = (of: (it: Standing) => number): number => standing.reduce((sum, it) => sum + of(it), 0) / standing.length
  const all = standing.reduce((sum, { radius, space }) => sum + radius * 2 + space, 0)
  const width = drawn ? distance(from, to) : even(all / Math.max(1, Math.sqrt(members.length) / mean(({ wide }) => wide)))
  const most = mean(({ widest, space }) => widest - space)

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
      if (drawn && line.length > 1 && !(last && spread)) spread = Math.min(most, Math.max(0, (width - taken) / (line.length - 1)))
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
  const deeps = lines.map(({ line }) => line.reduce((sum, { deep }) => sum + deep, 0) / line.length)
  const gaps = lines.map(({ line }, i) => i && line[0]!.row !== 'front' && lines[i - 1]!.line[0]!.row === 'front' ? line.reduce((sum, { behind }) => sum + behind, 0) / line.length : 0)
  const back = (i: number): number => (i ? thick[i - 1]! + thick[i]! + Math.max(gaps[i]!, (deeps[i - 1]! + deeps[i]!) / 2, elbows(ahead)) : 0)
  const depth = lines.reduce((sum, _, i) => sum + back(i), 0)
  let behind = drawn ? 0 : -depth / 2
  const given: Given[] = []
  lines.forEach(({ line, spread }, i) => {
    behind += back(i)
    // from one end to the other as they stand now, so that they don't walk through each other
    line.sort((a, b) => a.side - b.side || b.front - a.front)
    let side = 0
    const sides = line.map((it, n) => (side += n ? room(line[n - 1]!, it) + spread : 0))
    line.forEach((it, n) => {
      const out = sides[n]! - side / 2
      places[it.index] = { x: middle.x + even(along.x * out - ahead.x * behind), y: middle.y + even(along.y * out - ahead.y * behind) }
      given.push({ index: it.index, kind: it.kind, side: it.side, front: it.front, out: even(out), on: even(-behind) })
    })
  })
  settleSwaps(given, places)
  return { places, ahead }
}

/** Someone and the place they've been given, along the row and ahead. */
type Given = { index: number; kind: BodyKind; side: number; front: number; out: number; on: number }
/** More rounds than a group ever needs to come to rest. */
const MOST_ROUNDS = 12

/**
 * Two of a kind change places if that's less walking in all, so nobody crosses the group to stand where a twin of theirs
 * could, and a group sent again to where it's going stays as it is. The list is by place, never by how they were given.
 */
function settleSwaps(given: Given[], places: Point[]): void {
  for (let round = 0, swapped = true; swapped && round < MOST_ROUNDS; round++) {
    swapped = false
    for (let i = 0; i < given.length; i++) {
      const a = given[i]!
      for (let j = i + 1; j < given.length; j++) {
        const b = given[j]!
        // less by the squares of what they'd walk: how far off the group is going makes no difference to that
        if (a.kind !== b.kind || (a.side - b.side) * (b.out - a.out) + (a.front - b.front) * (b.on - a.on) <= 1) continue
        ;[places[a.index], places[b.index]] = [places[b.index]!, places[a.index]!]
        ;[a.out, a.on, b.out, b.on] = [b.out, b.on, a.out, a.on]
        swapped = true
      }
    }
  }
}

/** Where they'll really stand, on the ground a Team knows, and the way they face. Both points may be anywhere. */
export function standInRows(ground: Terrain, members: readonly Member[], to: Point, from: Point | undefined, forward: number, keep?: Point): Formation & { facing: number } {
  const { width, height } = worldSize(ground)
  const onMap = ({ x, y }: Point): Point => {
    const at = { x: Math.min(width, Math.max(0, x)), y: Math.min(height, Math.max(0, y)) }
    snap(ground, at)
    return at
  }
  const { places, ahead } = formUp(members, onMap(to), from && onMap(from), forward, keep)
  return { places: places.map((place, i) => standingSpot(ground, onMap(place), bodyOf(members[i]!.kind).radius, members[i]!)), ahead, facing: Math.atan2(ahead.y, ahead.x) }
}

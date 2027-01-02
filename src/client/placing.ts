// What's being placed: turning it, dragging lines of it, and what would go down where.

import type { Point } from '../sim/basics.ts'
import { buildingOf, type BuildingKind, type Product } from '../sim/content/kinds.ts'
import type { Known } from '../sim/shared/known.ts'
import { collectable, whyNotPlace } from '../sim/shared/placement.ts'
import { layBelts, type Laid } from '../sim/shared/routes.ts'
import { clockwise, hasPorts, indexOf, onGrid, sameTile, tileUnder, type Dir, type Tile } from '../sim/shared/tiles.ts'

export type Placing = {
  kind: BuildingKind
  /** What it's to make or collect, if that's known already. */
  set: Product | null
  /** How a building with Ports is turned. */
  dir: Dir
  /** The last Belt's way, if R turned it. */
  turn: Dir | null
  turnedInDrag: boolean
  /** The drag so far. */
  path: Tile[] | null
}

/** The server takes no longer one. */
const LONGEST = 250

export const startPlacing = (kind: BuildingKind, set: Product | null = null): Placing => ({ kind, set, dir: 0, turn: null, turnedInDrag: false, path: null })

export function firstTile(known: Known, kind: BuildingKind, at: Point): Tile {
  const { size } = buildingOf(kind)
  return { x: Math.round(at.x / known.map.tile - size / 2), y: Math.round(at.y / known.map.tile - size / 2) }
}

/** A turned Belt counts for single tiles, and for a drag if R was pressed during it. */
export function turnNow({ turn, path, turnedInDrag }: Placing): Dir | null {
  return path && path.length > 1 && !turnedInDrag ? null : turn
}

/** The pieces that would go down, and why each can't. `set` is what it would make or collect. */
export function preview(known: Known, placing: Placing, at: Point): (Laid & { why: string | null; set: Product | null })[] {
  const { kind } = placing
  const site = known.site()
  const pieces: Laid[] = []
  if (!buildingOf(kind).line) {
    pieces.push({ ...firstTile(known, kind, at), dir: placing.dir })
  } else {
    const path = placing.path ?? [tileUnder(known.map, at)].filter((tile) => onGrid(known.map, tile))
    if (kind === 'belt') pieces.push(...layBelts(known.lines(), path, turnNow(placing)))
    else for (const tile of path) if (!known.standingOn(indexOf(known.map, tile))) pieces.push({ ...tile, dir: 0 })
  }
  const { item, name } = buildingOf(kind)
  let left = item ? (known.view.you.inventory[item] ?? 0) : Infinity
  return pieces.map((piece) => {
    const why = whyNotPlace(site, kind, piece, placing.set)
    const set = placing.set ?? (kind === 'collector' ? (collectable(site, piece)[0] ?? null) : null)
    return { ...piece, set, why: why ?? (left-- > 0 ? null : `You carry no more ${name}s`) }
  })
}

export function turnPlacing(known: Known, placing: Placing, at: Point | null): void {
  if (placing.kind === 'belt') {
    const laid = at ? preview(known, placing, at) : []
    placing.turn = clockwise(laid[laid.length - 1]?.dir ?? placing.turn ?? 0)
    placing.turnedInDrag = placing.path !== null
  } else if (hasPorts(placing.kind)) {
    placing.dir = clockwise(placing.dir)
  }
}

/** One tile at a time, never diagonal. Going back over it shortens it. */
export function extendDrag(known: Known, placing: Placing, at: Point): void {
  const under = tileUnder(known.map, at)
  const to = { x: Math.max(0, Math.min(known.map.width - 1, under.x)), y: Math.max(0, Math.min(known.map.height - 1, under.y)) }
  if (!placing.path) {
    placing.path = [to]
    placing.turnedInDrag = false
    return
  }
  const { path } = placing
  let { x, y } = path[path.length - 1]!
  while ((x !== to.x || y !== to.y) && path.length < LONGEST) {
    if (Math.abs(to.x - x) >= Math.abs(to.y - y)) x += Math.sign(to.x - x)
    else y += Math.sign(to.y - y)
    const before = path.findIndex((tile) => sameTile(tile, { x, y }))
    if (before >= 0) path.length = before + 1
    else path.push({ x, y })
  }
}

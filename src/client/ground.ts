// The ground as this Team knows it: bare at the start of a match, and what's found is painted on as it's found.
//
// It's kept in pieces, and only those lately on screen: all of a big map would be hundreds of megabytes. A piece is painted when it's
// first needed, and again when something is found on it. Whatever was there already is painted the same again, so nothing jumps.

import { worldSize } from '../sim/map/shape.ts'
import type { GameMap } from '../sim/map/types.ts'
import type { View } from '../sim/view.ts'
import { isBarrier, isNode } from '../sim/shared/land.ts'
import { paintBareLand, paintFound, paintSmallLand, type Find, type Part } from './land.ts'
import { paintBareSimpleLand, paintSimpleFound } from './land-simple.ts'
import { SLANT } from './look.ts'
import { createReliefPainter, KNOWN_OPEN, PEAKS_REACH, REACHES_FURTHER, RELIEF_COLOR } from './relief.ts'

/** Nothing on a tile is painted further from it than this, in map pixels. */
const REACH = 90
/** How many tiles a piece is across and down. Down, that's a whole number of pixels. */
const ACROSS = 8
const DOWN = 10
/** The most that are kept: about twice what the widest view shows. */
const MOST_KEPT = 120
/** Pixels of the small picture for each tile. */
const SMALL = 2

type Layer = { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D }
type Piece = Part & { bare: HTMLCanvasElement; painted: Layer; stale: boolean; usedAt: number }

function layer(width: number, height: number): Layer {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return { canvas, g: canvas.getContext('2d')! }
}

export function createGround(map: GameMap, simple: boolean) {
  const world = { width: worldSize(map).width, height: Math.round(worldSize(map).height * SLANT) }
  const wide = ACROSS * map.tile
  const high = Math.round(DOWN * map.tile * SLANT)
  const [columns, rows] = [Math.ceil(world.width / wide), Math.ceil(world.height / high)]
  const pieces = new Map<number, Piece>()
  const relief = createReliefPainter(map, simple)
  const small = layer(map.width * SMALL, map.height * SMALL)
  paintSmallLand(small.g, map, simple)

  const explored = new Uint8Array(map.width * map.height)
  const finds = new Map<number, Find>()
  /** The same, by the piece they're on. */
  const byPiece = new Map<number, Find[]>()
  let learned: readonly number[] | null = null
  let version = 0
  /** Whether what's being learned now shows on any piece that's kept. */
  let changed = false
  let draws = 0

  /** Every piece that something in this rectangle shows on, in pixels of the whole picture. */
  function* piecesIn(left: number, top: number, right: number, bottom: number): Generator<number> {
    for (let row = Math.max(0, Math.floor(top / high)); row <= Math.min(rows - 1, Math.floor((bottom - 1) / high)); row++)
      for (let column = Math.max(0, Math.floor(left / wide)); column <= Math.min(columns - 1, Math.floor((right - 1) / wide)); column++) yield row * columns + column
  }

  function paint(piece: Piece): void {
    const { painted: { g }, bare, left, top, width, height } = piece
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.drawImage(bare, 0, 0)
    g.setTransform(1, 0, 0, 1, -left, -top)
    relief.paint(g, piece)
    const near = [...piecesIn(left - REACH, top - REACH, left + width + REACH, top + height + REACH)].flatMap((at) => byPiece.get(at) ?? [])
    ;(simple ? paintSimpleFound : paintFound)(g, near, map.tile, relief.standing(piece))
    piece.stale = false
  }

  function pieceAt(at: number): Piece {
    let piece = pieces.get(at)
    if (!piece) {
      const [left, top] = [(at % columns) * wide, Math.floor(at / columns) * high]
      const part: Part = { left, top, width: Math.min(wide, world.width - left), height: Math.min(high, world.height - top) }
      const bare = layer(part.width, part.height)
      bare.g.setTransform(1, 0, 0, 1, -left, -top)
      ;(simple ? paintBareSimpleLand : paintBareLand)(bare.g, map, part)
      piece = { ...part, bare: bare.canvas, painted: layer(part.width, part.height), stale: true, usedAt: draws }
      pieces.set(at, piece)
    }
    if (piece.stale) paint(piece)
    return piece
  }

  function forget(): void {
    if (pieces.size <= MOST_KEPT) return
    const oldest = [...pieces].filter(([, { usedAt }]) => usedAt < draws).sort((a, b) => a[1].usedAt - b[1].usedAt)
    for (const [at] of oldest.slice(0, pieces.size - MOST_KEPT)) pieces.delete(at)
  }

  function spoil(tile: number, reach: number): void {
    const left = (tile % map.width) * map.tile
    const top = Math.floor(tile / map.width) * map.tile * SLANT
    for (const at of piecesIn(left - reach, top - reach, left + map.tile + reach, top + map.tile * SLANT + reach)) {
      const piece = pieces.get(at)
      if (!piece) continue
      piece.stale = true
      changed = true
    }
  }

  return {
    /** All of it, small, for the minimap. */
    small: small.canvas,
    /** Goes up whenever it looks different. */
    version: (): number => version,

    /** Draws the part in this rectangle, given in pixels of the whole picture, whose corner lies at `x` and `y` at this zoom. */
    draw(to: CanvasRenderingContext2D, x: number, y: number, zoom: number, left: number, top: number, right: number, bottom: number): void {
      draws++
      for (const at of piecesIn(left, top, right, bottom)) {
        const piece = pieceAt(at)
        piece.usedAt = draws
        // whole pixels on the screen, or lines would show where two meet
        const [x0, y0] = [Math.round(x + piece.left * zoom), Math.round(y + piece.top * zoom)]
        to.drawImage(piece.painted.canvas, x0, y0, Math.round(x + (piece.left + piece.width) * zoom) - x0, Math.round(y + (piece.top + piece.height) * zoom) - y0)
      }
      forget()
    },

    /** Paints one piece just past this rectangle, if there's one missing, so that they needn't all be painted as the view gets there. */
    ahead(left: number, top: number, right: number, bottom: number): void {
      for (const at of piecesIn(left - wide, top - high, right + wide, bottom + high)) {
        const piece = pieces.get(at)
        if (piece && !piece.stale) continue
        pieceAt(at).usedAt = draws
        return
      }
    },

    learn(view: View): void {
      if (view.explored === learned) return
      learned = view.explored
      changed = false
      const fresh: number[] = []
      for (const tile of view.explored) {
        if (explored[tile]) continue
        explored[tile] = 1
        relief.know(tile, KNOWN_OPEN)
        fresh.push(tile)
      }
      for (const it of view.land) {
        if (finds.has(it.tile)) continue
        const x = it.tile % map.width
        const y = Math.floor(it.tile / map.width)
        const find: Find = { ...it, x, y, edges: [false, false, false, false] }
        finds.set(it.tile, find)
        const color = isBarrier(it.is) ? RELIEF_COLOR[it.is] : null
        if (color) {
          small.g.fillStyle = color
          small.g.fillRect(x * SMALL, y * SMALL, SMALL, SMALL)
        }
        if (it.is === 'mountain' || it.is === 'river') relief.know(it.tile, it.is)
        else {
          const at = Math.floor((y * map.tile * SLANT) / high) * columns + Math.floor((x * map.tile) / wide)
          byPiece.set(at, [...(byPiece.get(at) ?? []), find])
        }
        spoil(it.tile, REACH)
      }
      // a Node's edges, and the bank of a river, show once what's beside them is known
      for (const tile of fresh) {
        const x = tile % map.width
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            if (x + dx < 0 || x + dx >= map.width) continue
            const beside = finds.get(tile + dx + dy * map.width)
            if (!beside) continue
            if (beside.is === 'mountain' || beside.is === 'river') spoil(beside.tile, beside.is === 'mountain' ? PEAKS_REACH : REACHES_FURTHER)
            else if (isNode(beside.is)) {
              const endsAt = (ex: number, ey: number): boolean => {
                const next = beside.tile + ex + ey * map.width
                return explored[next] === 1 && finds.get(next)?.is !== beside.is
              }
              const edges = [endsAt(1, 0), endsAt(0, 1), endsAt(-1, 0), endsAt(0, -1)]
              if (edges.every((edge, i) => edge === beside.edges[i])) continue
              Object.assign(beside, { edges })
              spoil(beside.tile, REACH)
            }
          }
      }
      if (changed) version++
    },
  }
}

export type Ground = ReturnType<typeof createGround>

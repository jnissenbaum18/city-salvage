// How gold, iron, coal and stone lie in the ground, and how a wood stands on it: solid, in the tiles they take up.
//
//   a, pits     dug into the ground: a rim, a wall falling away under the far edge, and what's there on the floor
//   b, mounds   rising out of it: a face toward you, and what's there breaking through the top
//
// Each kind has a shape of its own as well as a color: gold is round nuggets, iron slanting plates in bands, coal square
// lumps in seams, and stone great cut blocks. Forests are the same in both. It's worked out tile by tile, so that a Node
// can be painted as it's found: `edges` are the sides it's known to end at, and past the others it goes on, or may.

import type { MapNode } from '../sim/map/types.ts'
import type { Find } from './land.ts'
import { SLANT } from './look.ts'

type G = CanvasRenderingContext2D
type At = readonly [number, number]
type Deposit = Exclude<MapNode['kind'], 'forest'>
export type Terrain = 'a' | 'b'

export const terrainFrom = (search: string): Terrain => (new URLSearchParams(search).get('terrain') === 'b' ? 'b' : 'a')

/** `earth` is what it lies in: lit, as it is, and in shade. The rest is the stuff itself, and the glint on it. */
const LOOK: Record<Deposit, { lit: string; earth: string; shade: string; deep: string; stuff: string; dark: string; glint: string }> = {
  gold: { lit: '#c09a5c', earth: '#97733f', shade: '#6a4d2a', deep: '#4a341d', stuff: '#ffcf33', dark: '#b87f12', glint: '#fff3b0' },
  iron: { lit: '#b5735a', earth: '#8a4f3c', shade: '#5f3429', deep: '#43241d', stuff: '#dd7146', dark: '#8f3d22', glint: '#ffb48f' },
  coal: { lit: '#80807d', earth: '#5b5c5e', shade: '#3b3d41', deep: '#25272b', stuff: '#1b1d22', dark: '#0d0e11', glint: '#8d97a8' },
  rock: { lit: '#d2cdbc', earth: '#a8a393', shade: '#7c786b', deep: '#5d5a50', stuff: '#c9c5b6', dark: '#8a8678', glint: '#f2efe3' },
}

const scatter = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}
const corner = (x: number, y: number, salt: number): number => scatter(x * 37 + y * 113 + salt * 7.7)

function shape(g: G, color: string, points: readonly At[]): void {
  g.fillStyle = color
  g.beginPath()
  for (const [x, y] of points) g.lineTo(x, y)
  g.closePath()
  g.fill()
}

/** How much of what's there is left out of a pit, where the bare floor shows between. */
const BARE = 0.45

/**
 * One tile's part of the whole outline, in pixels on the ground as drawn. Where the Node ends it's drawn in by `inset` with a
 * broken line, the same from both tiles that share a corner, and where it goes on it reaches a little into the next.
 */
function outline({ x, y, edges }: Find, tile: number, inset: number, rough: number): At[] {
  const [endsRight, endsDown, endsLeft, endsUp] = edges as [boolean, boolean, boolean, boolean]
  const over = 0.6
  const [x0, x1, y0, y1] = [x * tile - (endsLeft ? -inset : over), (x + 1) * tile + (endsRight ? -inset : over), y * tile - (endsUp ? -inset : over), (y + 1) * tile + (endsDown ? -inset : over)]
  const points: At[] = []
  const cut = 13
  /** Along one side, from one of its corners to the other. `round` says whether each of those is a corner of the whole Node. */
  const side = (from: At, to: At, ends: boolean, round: readonly [boolean, boolean], salt: number): void => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1])
    const [ax, ay] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
    for (const part of ends ? [0, 0.28, 0.55, 0.8, 1] : [0, 1]) {
      const along = part === 0 && round[0] ? cut : part === 1 && round[1] ? length - cut : part * length
      const middling = part > 0 && part < 1
      const inward = ends && middling ? corner(x, y, salt + part * 9) * rough : 0
      points.push([from[0] + ax * along - ay * inward, (from[1] + ay * along + ax * inward) * SLANT])
    }
  }
  side([x0, y0], [x1, y0], endsUp, [endsUp && endsLeft, endsUp && endsRight], 1)
  side([x1, y0], [x1, y1], endsRight, [endsUp && endsRight, endsRight && endsDown], 2)
  side([x1, y1], [x0, y1], endsDown, [endsRight && endsDown, endsDown && endsLeft], 3)
  side([x0, y1], [x0, y0], endsLeft, [endsDown && endsLeft, endsLeft && endsUp], 4)
  return points
}

const moved = (points: readonly At[], dx: number, dy: number): At[] => points.map(([x, y]) => [x + dx, y + dy])

/** One Node's pieces, back to front. */
export function paintDeposits(g: G, finds: readonly Find[], tile: number, style: Terrain, simple: boolean): void {
  const sorted = [...finds].sort((a, b) => a.y - b.y || a.x - b.x)
  const deposits = sorted.filter((it): it is Find & { is: Deposit } => it.is === 'gold' || it.is === 'iron' || it.is === 'coal' || it.is === 'rock')
  if (style === 'a') paintPits(g, deposits, tile, simple)
  else paintMounds(g, deposits, tile, simple)
  paintWoods(g, sorted.filter(({ is }) => is === 'forest'), tile, simple)
}

const WALL = 23

function paintPits(g: G, finds: readonly (Find & { is: Deposit })[], tile: number, simple: boolean): void {
  // the earth thrown up round it, lit on its far lip and shaded on the near one's outside
  if (!simple) for (const find of finds) shape(g, 'rgba(24,20,16,.28)', moved(outline(find, tile, -5, 3), 1, 3))
  for (const find of finds) shape(g, LOOK[find.is].lit, outline(find, tile, -4, simple ? 0 : 4))
  // the wall: what shows of it is under the far edge, and a little at the sides
  for (const find of finds) shape(g, LOOK[find.is].shade, outline(find, tile, 3, simple ? 0 : 4))
  for (const find of finds) if (!simple) paintWall(g, find, tile)
  for (const find of finds) {
    const [, , , endsUp] = find.edges
    const floor = outline(find, tile, 6, simple ? 0 : 4).map(([x, y]): At => {
      const top = find.y * tile * SLANT + (endsUp ? WALL : -1)
      return [x, Math.max(y, top)]
    })
    shape(g, LOOK[find.is].earth, floor)
  }
  for (const find of finds) {
    const { x, y, edges: [, , endsLeft, endsUp] } = find
    // the light is from the upper left, so those walls throw their shade across the floor
    const [left, top] = [x * tile + (endsLeft ? 6 : 0), y * tile * SLANT + (endsUp ? WALL : 0)]
    g.fillStyle = 'rgba(12,10,20,.32)'
    if (endsUp) for (const deep of [13, 8, 4]) g.fillRect(left, top, tile - (endsLeft ? 6 : 0) - (find.edges[0] ? 7 : 0), deep)
    if (endsLeft) g.fillRect(left, top, 6, tile * SLANT - (endsUp ? WALL : 0) - (find.edges[1] ? 5 : 0))
  }
  for (const find of finds) heap(g, find, tile, 0, simple)
}

/** Layers in the far wall, and what's there showing in it. */
function paintWall(g: G, { x, y, is, edges: [endsRight, , endsLeft, endsUp] }: Find & { is: Deposit }, tile: number): void {
  if (!endsUp) return
  const [left, right, top] = [x * tile + (endsLeft ? 11 : 0), (x + 1) * tile - (endsRight ? 11 : 0), y * tile * SLANT]
  const { deep, stuff, dark } = LOOK[is]
  g.lineWidth = 2
  for (const [down, color] of [[8, deep], [13, is === 'coal' ? dark : stuff], [18, deep]] as const) {
    g.strokeStyle = color
    g.globalAlpha = down === 13 ? 0.8 : 0.6
    g.beginPath()
    for (let i = 0; i <= 4; i++) {
      // the same at a tile's edge from both sides of it
      const at = x * 4 + i
      g.lineTo(left + ((right - left) * i) / 4, top + down + scatter(at + y * 71 + down) * 3 - 1)
    }
    g.stroke()
  }
  g.globalAlpha = 1
}

const RISE = 17

function paintMounds(g: G, finds: readonly (Find & { is: Deposit })[], tile: number, simple: boolean): void {
  for (const find of finds) shape(g, 'rgba(18,20,34,.3)', moved(outline(find, tile, -1, 0), 7, 5))
  // its foot, spreading into the grass, then the face, in shade, and the top that the light falls on
  if (!simple) for (const find of finds) shape(g, LOOK[find.is].shade, outline(find, tile, -2, 6))
  for (let up = 0; up < RISE; up += simple ? RISE : 2)
    for (const find of finds) shape(g, up < RISE / 3 ? LOOK[find.is].deep : LOOK[find.is].shade, moved(outline(find, tile, 1 + up * 0.35, simple ? 0 : 5), 0, -up * 0.9))
  if (simple) for (const find of finds) shape(g, LOOK[find.is].shade, outline(find, tile, 2, 0))
  for (const find of finds) shape(g, LOOK[find.is].earth, moved(outline(find, tile, 7, simple ? 0 : 6), 0, -RISE))
  if (!simple) {
    for (const find of finds) {
      // the shoulder toward the light
      const { x, y, edges: [, , endsLeft, endsUp] } = find
      g.fillStyle = LOOK[find.is].lit
      g.globalAlpha = 0.6
      if (endsLeft) g.fillRect(x * tile + 10, y * tile * SLANT - RISE + (endsUp ? 9 : 0), 4, tile * SLANT - (endsUp ? 9 : 0) - (find.edges[1] ? 9 : 0))
      if (endsUp) g.fillRect(x * tile + (endsLeft ? 14 : 0), y * tile * SLANT - RISE + 6, tile - (endsLeft ? 14 : 0) - (find.edges[0] ? 12 : 0), 3)
      g.globalAlpha = 1
      // broken rock down the face
      if (!find.edges[1]) continue
      const foot = (y + 1) * tile * SLANT
      for (let i = 0; i < 3; i++) {
        const px = (x + 0.2 + i * 0.3) * tile
        const high = 7 + corner(x, y, i + 20) * 6
        shape(g, i % 2 ? LOOK[find.is].earth : LOOK[find.is].deep, [[px - 6, foot - 3], [px - 3, foot - 3 - high], [px + 4, foot - 5 - high], [px + 7, foot - 3]])
      }
    }
  }
  for (const find of finds) heap(g, find, tile, RISE, simple)
}

/** What's there, standing on the floor of its pit or out of the top of its mound. */
function heap(g: G, { x, y, is, edges }: Find & { is: Deposit }, tile: number, up: number, simple: boolean): void {
  const [endsRight, endsDown, endsLeft, endsUp] = edges
  const [left, right] = [x * tile + (endsLeft ? 15 : 6), (x + 1) * tile - (endsRight ? 15 : 6)]
  const top = y * tile * SLANT + (endsUp ? (up ? 13 : WALL + 6) : 6) - up
  const bottom = (y + 1) * tile * SLANT - (endsDown ? 8 : 2) - up
  const at = (across: number, down: number, salt: number): At => [
    left + (right - left) * Math.max(0, Math.min(1, across + (corner(x, y, salt) - 0.5) * 0.25)),
    top + (bottom - top) * Math.max(0, Math.min(1, down + (corner(x, y, salt + 0.5) - 0.5) * 0.25)),
  ]
  const { stuff, dark, glint } = LOOK[is]
  const there = (_: unknown, i: number): boolean => up > 0 || corner(x, y, i + 30) > BARE
  if (is === 'gold') {
    for (const [i, [px, py]] of [at(0.2, 0.15, 1), at(0.85, 0.3, 2), at(0.45, 0.6, 3), at(0.95, 0.95, 4), at(0.05, 0.95, 5)].filter(there).entries()) {
      const size = 5 + corner(x, y, i + 6) * 3.5
      round(g, dark, px + 1, py + 1.5, size)
      round(g, stuff, px, py - 1, size * 0.88)
      if (!simple) round(g, glint, px - size * 0.3, py - size * 0.45, size * 0.3)
    }
  } else if (is === 'iron') {
    // plates standing on edge, all leaning one way
    for (const [i, [px, py]] of [at(0.12, 0.2, 1), at(0.6, 0.1, 2), at(0.35, 0.65, 3), at(0.9, 0.6, 4), at(0.65, 1, 5)].filter(there).entries()) {
      const high = 10 + corner(x, y, i + 6) * 6
      shape(g, dark, [[px - 7, py + 3], [px + 1, py - high + 1], [px + 9, py - high + 4], [px + 4, py + 4]])
      shape(g, stuff, [[px - 7, py + 3], [px + 1, py - high + 1], [px + 5, py - high + 2], [px - 2, py + 4]])
      if (!simple) shape(g, glint, [[px - 5, py], [px + 1, py - high + 1], [px + 2.5, py - high + 1.5], [px - 3.5, py + 0.5]])
    }
  } else if (is === 'coal') {
    for (const [i, [px, py]] of [at(0.2, 0.15, 1), at(0.8, 0.25, 2), at(0.45, 0.65, 3), at(0.95, 0.9, 4), at(0.05, 0.95, 5)].filter(there).entries()) {
      const half = 5.5 + corner(x, y, i + 6) * 3
      box(g, px, py, half, half * 1.1, stuff, dark, simple ? stuff : '#4b515d')
      if (!simple) shape(g, glint, [[px - half + 1, py - half * 1.1 + 0.5], [px - half * 0.2, py - half * 1.6], [px + half * 0.2, py - half * 1.6], [px - half * 0.4, py - half * 1.1 + 0.5]])
    }
  } else {
    // fewer and bigger, in courses as a mason would cut them
    for (const [i, [px, py]] of [at(0.25, 0.25, 1), at(0.8, 0.45, 2), at(0.35, 0.95, 3)].filter(there).entries()) {
      const half = 9 + corner(x, y, i + 6) * 4
      box(g, px, py, half, half * 0.85, stuff, dark, glint)
    }
  }
}

function round(g: G, color: string, x: number, y: number, radius: number): void {
  g.fillStyle = color
  g.beginPath()
  g.ellipse(x, y, radius, radius * 0.85, 0, 0, Math.PI * 2)
  g.fill()
}

/** A square block: its front, its side and its top. */
function box(g: G, x: number, y: number, half: number, high: number, front: string, side: string, top: string): void {
  const deep = half * 0.55
  shape(g, 'rgba(12,10,20,.3)', [[x - half, y + 2], [x + half + 4, y + 2], [x + half + 7, y - deep], [x, y - deep]])
  shape(g, side, [[x + half, y], [x + half + deep * 0.6, y - deep], [x + half + deep * 0.6, y - deep - high], [x + half, y - high]])
  shape(g, top, [[x - half, y - high], [x - half + deep * 0.6, y - high - deep], [x + half + deep * 0.6, y - high - deep], [x + half, y - high]])
  shape(g, front, [[x - half, y], [x - half, y - high], [x + half, y - high], [x + half, y]])
}

const PINE = [[6, 13, '#1f4a2b', '#2c6538'], [16, 10, '#265834', '#377843'], [26, 7, '#316d41', '#4a9052']] as const
const LEAFY = [[4, 14, 11, '#376430'], [-6, 16, 11, '#467838'], [1, 24, 10, '#568d42'], [-4, 27, 5.5, '#74a956']] as const

/** So thick that there's no way in: dark under the trees, bushes along the edge, and crowns that touch. */
function paintWoods(g: G, finds: readonly Find[], tile: number, simple: boolean): void {
  for (const find of finds) shape(g, 'rgba(18,20,34,.3)', moved(outline(find, tile, -1, 0), 5, 4))
  for (const find of finds) shape(g, '#24402a', outline(find, tile, 1, simple ? 0 : 5))
  const pieces: { y: number; paint(): void }[] = []
  for (const { x, y, edges: [endsRight, endsDown, endsLeft, endsUp] } of finds) {
    const bush = (px: number, py: number, salt: number): void => {
      pieces.push({ y: py, paint: () => paintBush(g, px, py * SLANT, 7 + corner(x, y, salt) * 2.5, simple) })
    }
    for (let i = 0; i < 3; i++) {
      const along = (i + 0.5) / 3
      if (endsDown) bush((x + along) * tile, (y + 1) * tile - 4, i + 40)
      if (endsLeft) bush(x * tile + 7, (y + along) * tile, i + 50)
      if (endsRight) bush((x + 1) * tile - 7, (y + along) * tile, i + 60)
      if (endsUp) bush((x + along) * tile, y * tile + 8, i + 70)
    }
    // on a grid, only a little out of line, so there's never a gap
    for (const [i, [ax, ay]] of [[0.27, 0.3], [0.77, 0.24], [0.24, 0.76], [0.74, 0.72]].entries()) {
      const px = (x + ax! + (corner(x, y, i) - 0.5) * 0.16) * tile
      const py = (y + ay! + (corner(x, y, i + 8) - 0.5) * 0.16) * tile
      pieces.push({ y: py + 5, paint: () => paintTree(g, px, py * SLANT + 3, 0.9 + corner(x, y, i + 16) * 0.35, corner(x, y, i + 24) > 0.4, simple) })
    }
  }
  pieces.sort((a, b) => a.y - b.y)
  for (const piece of pieces) piece.paint()
}

function paintBush(g: G, x: number, y: number, size: number, simple: boolean): void {
  round(g, '#29502d', x, y - size * 0.4, size)
  if (!simple) round(g, '#3d7038', x - size * 0.2, y - size * 0.75, size * 0.6)
}

function paintTree(g: G, x: number, y: number, size: number, pine: boolean, simple: boolean): void {
  g.fillStyle = '#4a3422'
  g.fillRect(x - 2, y - 9 * size, 4, 10 * size)
  if (!pine) {
    for (const [dx, up, radius, color] of simple ? LEAFY.slice(1, 3) : LEAFY) round(g, color, x + dx * size, y - up * size, radius * size)
    return
  }
  for (const [up, wide, color, lit] of PINE) {
    shape(g, color, [[x - wide * size, y - up * size], [x, y - (up - 2) * size], [x + wide * size, y - up * size], [x, y - (up + 16) * size]])
    if (!simple) shape(g, lit, [[x - wide * size, y - up * size], [x - wide * 0.15 * size, y - (up - 2) * size], [x, y - (up + 16) * size]])
  }
}

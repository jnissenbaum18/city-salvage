// The ground for simple graphics: flat colors, painted in an instant. land.ts has the other.

import { worldSize } from '../sim/map/shape.ts'
import type { GameMap, MapNode } from '../sim/map/types.ts'
import { isNode, paintEdges, type Find } from './land.ts'
import { SLANT } from './look.ts'

const PATCH: Record<MapNode['kind'], string> = { gold: '#b98f2a', rock: '#9a9688', forest: '#5f7a42', iron: '#8a5a44', coal: '#4c4e52' }
const LUMP: Record<Exclude<MapNode['kind'], 'forest'>, string> = { gold: '#ffd23f', rock: '#aaa79d', iron: '#d8744a', coal: '#1d2027' }

/** For each square pixel of map, so that a bigger one is no barer. */
const SPLOTCHES = 260 / (3200 * 2000)

const scatter = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

export function paintBareSimpleLand(g: CanvasRenderingContext2D, map: GameMap): void {
  const world = worldSize(map)
  g.fillStyle = '#87a663'
  g.fillRect(0, 0, world.width, world.height * SLANT)

  const many = Math.round(world.width * world.height * SPLOTCHES)
  for (let i = 0; i < many; i++) {
    g.fillStyle = i % 2 ? 'rgba(168,196,120,.16)' : 'rgba(98,132,76,.14)'
    const radius = 50 + scatter(i * 3.1) * 120
    g.beginPath()
    g.ellipse(scatter(i) * world.width, scatter(i + 0.5) * world.height * SLANT, radius, radius * SLANT, 0, 0, Math.PI * 2)
    g.fill()
  }
  for (const core of map.cores) {
    g.fillStyle = 'rgba(206,188,146,.7)'
    g.beginPath()
    g.ellipse((core.x + core.w / 2) * map.tile, (core.y + core.h / 2) * map.tile * SLANT, 300, 300 * SLANT, 0, 0, Math.PI * 2)
    g.fill()
  }
}

/** Everything found, tile by tile. */
export function paintSimpleFound(g: CanvasRenderingContext2D, finds: readonly Find[], tile: number): void {
  for (const { x, y, is } of finds) {
    if (!isNode(is)) continue
    g.fillStyle = PATCH[is]
    g.fillRect(x * tile - 4, Math.floor((y * tile - 4) * SLANT), tile + 8, Math.ceil((tile + 8) * SLANT))
  }
  for (const find of finds) if (find.contested) paintEdges(g, find, tile, 5)

  // back to front, so what's nearer covers what's behind
  const pieces: { y: number; paint(): void }[] = []
  for (const { x, y, is } of finds) {
    if (is === 'rocks') pieces.push({ y: (y + 1) * tile, paint: () => paintRock(g, x * tile, y * tile, tile, x * 13 + y * 31) })
    else if (!isNode(is)) paintCamp(g, (x + 0.5) * tile, (y + 0.5) * tile, is === 'brute')
    else
      for (let i = 0; i < (is === 'forest' ? 3 : 2); i++) {
        const seed = x * 7 + y * 131 + i * 17
        const px = (x + 0.15 + scatter(seed) * 0.7) * tile
        const py = (y + 0.2 + scatter(seed + 0.3) * 0.7) * tile
        pieces.push({ y: py, paint: () => (is === 'forest' ? paintTree(g, px, py, seed) : paintLump(g, px, py, LUMP[is])) })
      }
  }
  pieces.sort((a, b) => a.y - b.y)
  for (const piece of pieces) piece.paint()
}

/** Where monsters live. */
function paintCamp(g: CanvasRenderingContext2D, x: number, y: number, brute: boolean): void {
  g.strokeStyle = '#7b5aa6'
  g.fillStyle = 'rgba(123,90,166,.3)'
  g.lineWidth = brute ? 6 : 3
  g.beginPath()
  g.ellipse(x, y * SLANT, 48, 48 * SLANT, 0, 0, Math.PI * 2)
  g.fill()
  g.stroke()
}

function paintRock(g: CanvasRenderingContext2D, x: number, y: number, size: number, seed: number): void {
  const height = 18 + scatter(seed) * 16
  g.fillStyle = '#5d5a50'
  g.fillRect(x, y * SLANT - height, size, size * SLANT + height)
  g.fillStyle = '#8b8778'
  g.fillRect(x, y * SLANT - height, size, size * SLANT)
}

function paintTree(g: CanvasRenderingContext2D, x: number, y: number, seed: number): void {
  const base = y * SLANT
  const size = 0.8 + scatter(seed + 0.7) * 0.4
  g.fillStyle = '#6b4a2a'
  g.fillRect(x - 2, base - 10, 4, 10)
  g.fillStyle = scatter(seed + 0.5) > 0.5 ? '#2a6537' : '#3f7a3c'
  for (const [up, wide] of [[6, 13], [17, 10]] as const) {
    g.beginPath()
    g.moveTo(x - wide * size, base - up * size)
    g.lineTo(x + wide * size, base - up * size)
    g.lineTo(x, base - (up + 19) * size)
    g.fill()
  }
}

function paintLump(g: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  g.fillStyle = color
  g.beginPath()
  g.ellipse(x, y * SLANT - 3, 7, 5.5, 0, 0, Math.PI * 2)
  g.fill()
}

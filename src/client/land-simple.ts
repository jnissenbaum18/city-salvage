// The ground for simple graphics: flat colors, painted in an instant. land.ts has the other.

import { worldSize } from '../sim/map/shape.ts'
import type { GameMap } from '../sim/map/types.ts'
import { isNode } from '../sim/shared/land.ts'
import { paintDeposits } from './deposits.ts'
import { paintEdges, type Find, type Part } from './land.ts'
import { SLANT } from './look.ts'


/** For each square pixel of map, so that a bigger one is no barer. */
const SPLOTCHES = 260 / (3200 * 2000)

const scatter = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

/** `g` is in pixels of the whole picture. */
export function paintBareSimpleLand(g: CanvasRenderingContext2D, map: GameMap, { left, top, width, height }: Part): void {
  const world = worldSize(map)
  g.fillStyle = '#87a663'
  g.fillRect(left, top, width, height)

  const many = Math.round(world.width * world.height * SPLOTCHES)
  for (let i = 0; i < many; i++) {
    g.fillStyle = i % 2 ? 'rgba(168,196,120,.16)' : 'rgba(98,132,76,.14)'
    const radius = 50 + scatter(i * 3.1) * 120
    const [x, y] = [scatter(i) * world.width, scatter(i + 0.5) * world.height * SLANT]
    if (x < left - radius || x > left + width + radius || y < top - radius || y > top + height + radius) continue
    g.beginPath()
    g.ellipse(x, y, radius, radius * SLANT, 0, 0, Math.PI * 2)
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
export function paintSimpleFound(g: CanvasRenderingContext2D, finds: readonly Find[], tile: number, standing: readonly { y: number; paint(g: CanvasRenderingContext2D): void }[]): void {
  // back to front, so what's nearer covers what's behind
  const pieces: { y: number; paint(g: CanvasRenderingContext2D): void }[] = [...standing]
  for (const { x, y, is } of finds) {
    if (is === 'mountain' || is === 'river' || is === 'lair') continue // relief.ts and lair-marks.ts
    if (is === 'rocks') pieces.push({ y: (y + 1) * tile, paint: () => paintRock(g, x * tile, y * tile, tile, x * 13 + y * 31) })
    else if (!isNode(is)) paintCamp(g, (x + 0.5) * tile, (y + 0.5) * tile, is === 'brute')
  }
  // behind, since a mound stands up in front of it
  for (const find of finds) if (find.contested) paintEdges(g, find, tile, 5)
  paintDeposits(g, finds, tile, true)
  pieces.sort((a, b) => a.y - b.y)
  for (const piece of pieces) piece.paint(g)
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

// The ground for simple graphics: flat colors, painted in an instant. land.ts has the other.

import type { Area } from '../sim/basics.ts'
import { worldSize } from '../sim/map/shape.ts'
import type { GameMap, MapNode } from '../sim/map/types.ts'
import { SLANT } from './look.ts'

const DETAIL = 1 // canvas pixels for each map pixel: any other has to be stretched as it scrolls

const PATCH: Record<MapNode['kind'], string> = { gold: '#b98f2a', rock: '#9a9688', forest: '#5f7a42', iron: '#8a5a44', coal: '#4c4e52' }
const LUMP: Record<Exclude<MapNode['kind'], 'forest'>, string> = { gold: '#ffd23f', rock: '#aaa79d', iron: '#d8744a', coal: '#1d2027' }

/** For each square pixel of map, so that a bigger one is no barer. */
const SPLOTCHES = 260 / (3200 * 2000)

const scatter = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

export function paintSimpleLand(map: GameMap): HTMLCanvasElement {
  const world = worldSize(map)
  const canvas = document.createElement('canvas')
  canvas.width = world.width * DETAIL
  canvas.height = world.height * SLANT * DETAIL
  const g = canvas.getContext('2d')!
  g.scale(DETAIL, DETAIL)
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
  for (const node of map.nodes) paintPatch(g, node, map.tile)
  for (const camp of map.camps) paintCamp(g, (camp.x + 0.5) * map.tile, (camp.y + 0.5) * map.tile, camp.kind === 'brute')

  // back to front, so what's nearer covers what's behind
  const pieces: { y: number; paint(): void }[] = []
  for (const rock of map.rocks) eachTile(rock, (x, y) => {
    pieces.push({ y: (y + 1) * map.tile, paint: () => paintRock(g, x * map.tile, y * map.tile, map.tile, x * 13 + y * 31) })
  })
  for (const node of map.nodes) eachTile(node, (x, y) => {
    for (let i = 0; i < (node.kind === 'forest' ? 3 : 2); i++) {
      const seed = x * 7 + y * 131 + i * 17
      const px = (x + 0.15 + scatter(seed) * 0.7) * map.tile
      const py = (y + 0.2 + scatter(seed + 0.3) * 0.7) * map.tile
      pieces.push({ y: py, paint: () => (node.kind === 'forest' ? paintTree(g, px, py, seed) : paintLump(g, px, py, LUMP[node.kind])) })
    }
  })
  pieces.sort((a, b) => a.y - b.y)
  for (const piece of pieces) piece.paint()
  return canvas
}

function eachTile(area: Area, visit: (x: number, y: number) => void): void {
  for (let y = area.y; y < area.y + area.h; y++)
    for (let x = area.x; x < area.x + area.w; x++) visit(x, y)
}

function paintPatch(g: CanvasRenderingContext2D, node: MapNode, tile: number): void {
  g.fillStyle = PATCH[node.kind]
  g.beginPath()
  g.roundRect(node.x * tile - 4, (node.y * tile - 4) * SLANT, node.w * tile + 8, (node.h * tile + 8) * SLANT, 16)
  g.fill()
  if (!node.contested) return
  g.strokeStyle = 'rgba(255,225,120,.9)'
  g.lineWidth = 5
  g.setLineDash([18, 12])
  g.stroke()
  g.setLineDash([])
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

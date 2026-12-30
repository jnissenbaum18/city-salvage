// How the ground looks. ground.ts keeps it, and says what's been found on it. The light is from the upper left, as everywhere.

import type { Point } from '../sim/basics.ts'
import { worldSize } from '../sim/map/shape.ts'
import type { GameMap, Land, MapNode } from '../sim/map/types.ts'
import { SLANT } from './look.ts'

type G = CanvasRenderingContext2D
type Rgb = readonly [number, number, number]

/** The grass itself is coarser: it's worked out for every pixel, and nobody can tell. */
const COARSE = 2

/** What lies on one tile, and where. `edges` are the sides on which a contested Node is known to end: right, down, left, up. */
export type Find = Land & { x: number; y: number; edges: readonly boolean[] }

const PATCH: Record<MapNode['kind'], string> = { gold: '#b98f2a', rock: '#9a9688', forest: '#55703c', iron: '#8a5a44', coal: '#4c4e52' }
const LUMP: Record<Exclude<MapNode['kind'], 'forest'>, string> = { gold: '#ffd23f', rock: '#aaa79d', iron: '#d8744a', coal: '#33363f' }
const SHADE = 'rgba(18,20,34,.34)'

const scatter = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

/** Grass, worn to earth round the Team's own Core. */
export function paintBareLand(g: G, map: GameMap): void {
  const world = worldSize(map)
  const cores = map.cores.map((core) => ({ x: (core.x + core.w / 2) * map.tile, y: (core.y + core.h / 2) * map.tile }))
  paintGrass(g, world, cores)
  paintTufts(g, world, cores)
}

/** Everything found, tile by tile. A tile looks the same whatever has been found beside it, but for a contested Node's edge. */
export function paintFound(g: G, finds: readonly Find[], tile: number): void {
  // back to front, so what's nearer covers what's behind
  const pieces: { y: number; paint(): void }[] = []
  for (const { x, y, is } of finds) if (isNode(is)) paintPatch(g, is, x, y, tile)
  for (const find of finds) if (find.contested) paintEdges(g, find, tile, 4)
  for (const { x, y, is } of finds) {
    if (is === 'rocks') pieces.push({ y: (y + 1) * tile, paint: () => paintRock(g, (x + 0.5) * tile, (y + 0.5) * tile, tile, x * 13 + y * 31) })
    else if (!isNode(is)) paintCamp(g, (x + 0.5) * tile, (y + 0.5) * tile, is === 'brute')
    else
      for (let i = 0; i < (is === 'forest' ? 3 : 2); i++) {
        const seed = x * 7 + y * 131 + i * 17
        const px = (x + 0.15 + scatter(seed) * 0.7) * tile
        const py = (y + 0.2 + scatter(seed + 0.3) * 0.7) * tile
        pieces.push({ y: py, paint: () => (is === 'forest' ? paintTree(g, px, py, seed) : paintLump(g, px, py, seed, LUMP[is])) })
      }
  }
  pieces.sort((a, b) => a.y - b.y)
  for (const piece of pieces) piece.paint()
}

export const isNode = (is: Land['is']): is is MapNode['kind'] => is in PATCH

const GRID = 256
let grains: Float32Array | null = null

/** Smooth chance: the same place always gives the same, and near places nearly the same. */
function noise(x: number, y: number): number {
  grains ??= Float32Array.from({ length: GRID * GRID }, (_, i) => scatter(i * 1.37))
  const column = Math.floor(x)
  const row = Math.floor(y)
  const across = x - column
  const down = y - row
  const u = across * across * (3 - 2 * across)
  const v = down * down * (3 - 2 * down)
  const top = (row & 255) * GRID
  const under = ((row + 1) & 255) * GRID
  const left = column & 255
  const right = (column + 1) & 255
  return (grains[top + left]! * (1 - u) + grains[top + right]! * u) * (1 - v) + (grains[under + left]! * (1 - u) + grains[under + right]! * u) * v
}

const DARK_GRASS: Rgb = [94, 124, 66]
const LIGHT_GRASS: Rgb = [140, 162, 86]
const EARTH: Rgb = [164, 138, 98]
/** How far round a Core the ground is worn to earth, and how soft that edge is. */
const WORN = 320
const WORN_EDGE = 90

function paintGrass(g: G, world: { width: number; height: number }, cores: readonly Point[]): void {
  const made = document.createElement('canvas')
  made.width = Math.ceil(world.width / COARSE)
  made.height = Math.ceil((world.height * SLANT) / COARSE)
  const to = made.getContext('2d')!
  const image = to.createImageData(made.width, made.height)
  const { data } = image
  for (let row = 0, i = 0; row < made.height; row++) {
    const y = (row * COARSE) / SLANT
    for (let column = 0; column < made.width; column++, i += 4) {
      const x = column * COARSE
      const broad = noise(x / 210, y / 210) * 0.65 + noise(x / 70 + 40, y / 70) * 0.35
      const fine = noise(x / 9, y / 7 + 90) * 0.5 + noise(x / 2.6, y / 2.6) * 0.5
      let worn = Math.max(0, noise(x / 120 + 7, y / 120 + 3) - 0.74) * 2.2
      for (const core of cores) worn = Math.max(worn, Math.min(1, (WORN - Math.hypot(x - core.x, y - core.y) + (broad - 0.5) * 170 + fine * 40) / WORN_EDGE))
      worn *= 0.85
      const light = (fine - 0.5) * 24
      for (let part = 0; part < 3; part++) {
        const grass = DARK_GRASS[part]! + (LIGHT_GRASS[part]! - DARK_GRASS[part]!) * broad
        data[i + part] = grass + (EARTH[part]! + broad * 14 - 7 - grass) * worn + light
      }
      data[i + 3] = 255
    }
  }
  to.putImageData(image, 0, 0)
  g.drawImage(made, 0, 0, made.width * COARSE, made.height * COARSE)
}

/** For each square pixel of map, so that a bigger one is no barer. */
const TUFTS = 5200 / (3200 * 2000)

/** Grass, a few flowers, and stones. */
function paintTufts(g: G, world: { width: number; height: number }, cores: readonly Point[]): void {
  const blades = [new Path2D(), new Path2D()] as const
  const many = Math.round(world.width * world.height * TUFTS)
  for (let i = 0; i < many; i++) {
    const at = { x: scatter(i + 0.11) * world.width, y: scatter(i * 1.7 + 0.4) * world.height }
    if (cores.some((core) => Math.hypot(at.x - core.x, at.y - core.y) < WORN - 20)) continue
    const kind = scatter(i * 3.3)
    const base = at.y * SLANT
    if (kind < 0.86) {
      const tuft = blades[kind < 0.42 ? 0 : 1]
      for (const lean of [-3, 0, 3]) {
        tuft.moveTo(at.x + lean * 0.4, base)
        tuft.lineTo(at.x + lean, base - 5 - kind * 3)
      }
    } else if (kind < 0.93) {
      g.fillStyle = ['#f4e9a8', '#e8b8c8', '#f7f4ea'][i % 3]!
      g.fillRect(at.x, base - 4, 2.4, 2.4)
    } else {
      g.fillStyle = '#8d8a7c'
      ellipse(g, at.x, base, 3 + kind * 2, 2.4)
      g.fillStyle = 'rgba(255,255,255,.3)'
      g.fillRect(at.x - 2, base - 2, 2.5, 1)
    }
  }
  g.lineWidth = 1.3
  for (const [tuft, color] of [[blades[0], 'rgba(62,92,44,.75)'], [blades[1], 'rgba(158,184,98,.7)']] as const) {
    g.strokeStyle = color
    g.stroke(tuft)
  }
}

function ellipse(g: G, x: number, y: number, wide: number, high: number): void {
  g.beginPath()
  g.ellipse(x, y, wide, high, 0, 0, Math.PI * 2)
  g.fill()
}

/** A flat-sided piece of something hard, its corners given from its middle. */
function facet(g: G, x: number, y: number, color: string, corners: readonly (readonly [number, number])[]): void {
  g.fillStyle = color
  g.beginPath()
  for (const [dx, dy] of corners) g.lineTo(x + dx, y + dy)
  g.closePath()
  g.fill()
}

/** What a Node lies in, showing through the grass with a ragged edge. */
function paintPatch(g: G, kind: MapNode['kind'], x: number, y: number, tile: number): void {
  g.fillStyle = PATCH[kind]
  g.globalAlpha = 0.42
  for (let i = 0; i < 7; i++) {
    const seed = x * 11 + y * 57 + i * 5
    const radius = 15 + scatter(seed) * 11
    ellipse(g, (x + 0.1 + scatter(seed + 0.4) * 0.8) * tile, (y + 0.1 + scatter(seed + 0.8) * 0.8) * tile * SLANT, radius, radius * SLANT)
  }
  g.globalAlpha = 1
}

/** The dashed line round a contested Node, along the sides it's known to end at. */
export function paintEdges(g: CanvasRenderingContext2D, { x, y, edges }: Find, tile: number, thick: number): void {
  const [left, top, right, bottom] = [x * tile, y * tile * SLANT, (x + 1) * tile, (y + 1) * tile * SLANT]
  const out = 7
  g.strokeStyle = 'rgba(255,225,120,.9)'
  g.lineWidth = thick
  const sides = [[right + out, top, right + out, bottom], [left, bottom + out, right, bottom + out], [left - out, top, left - out, bottom], [left, top - out, right, top - out]] as const
  sides.forEach(([x0, y0, x1, y1], i) => {
    if (!edges[i]) return
    // the dashes fit a tile, so that they go on from one to the next
    const length = x1 - x0 + y1 - y0
    g.setLineDash([length * 0.3, length * 0.2])
    g.lineDashOffset = -length * 0.1
    g.beginPath()
    g.moveTo(x0, y0)
    g.lineTo(x1, y1)
    g.stroke()
  })
  g.setLineDash([])
  g.lineDashOffset = 0
}

/** Where monsters live: bare ground, and bones. */
function paintCamp(g: G, x: number, y: number, brute: boolean): void {
  const base = y * SLANT
  const size = brute ? 66 : 54
  for (let i = 0; i < 26; i++) {
    const angle = i * 2.4
    const out = size * Math.sqrt(i / 26) * 0.8
    g.fillStyle = 'rgba(96,78,92,.2)'
    ellipse(g, x + Math.cos(angle) * out, base + Math.sin(angle) * out * SLANT, 20, 20 * SLANT)
  }
  g.strokeStyle = 'rgba(123,90,166,.75)'
  g.lineWidth = brute ? 4 : 2.5
  g.setLineDash([7, 9])
  g.beginPath()
  g.ellipse(x, base, size, size * SLANT, 0, 0, Math.PI * 2)
  g.stroke()
  g.setLineDash([])
  for (let i = 0; i < (brute ? 6 : 3); i++) {
    const at = { x: x + Math.cos(i * 2.1 + 0.6) * size * 0.72, y: base + Math.sin(i * 2.1 + 0.6) * size * 0.72 * SLANT }
    const lean = scatter(x + i) * 8 - 4
    g.strokeStyle = '#e9e2cc'
    g.lineWidth = 2.6
    g.beginPath()
    g.moveTo(at.x - 6, at.y + lean / 2)
    g.lineTo(at.x + 6, at.y - lean / 2)
    g.stroke()
  }
}

function paintRock(g: G, x: number, y: number, size: number, seed: number): void {
  const base = y * SLANT
  const height = 20 + scatter(seed) * 20
  const lean = (scatter(seed + 2) - 0.5) * 8
  const wide = size * 0.56
  const foot = size * 0.36
  g.fillStyle = SHADE
  ellipse(g, x + 12, base + 7, size * 0.68, size * 0.4)
  facet(g, x, base, '#6d6a62', [[-wide, foot * 0.4], [-wide * 0.7, -height * 0.7], [lean, -height - 6], [wide * 0.75, -height * 0.65], [wide, foot * 0.5], [wide * 0.3, foot + 3], [-wide * 0.5, foot + 2]])
  facet(g, x, base, '#a5a195', [[-wide, foot * 0.4], [-wide * 0.7, -height * 0.7], [lean, -height - 6], [lean * 0.4, -height * 0.2], [-wide * 0.5, foot + 2]])
  facet(g, x, base, '#8a867a', [[lean, -height - 6], [wide * 0.75, -height * 0.65], [lean * 0.4, -height * 0.2]])
}

const PINE = [[7, 14, '#23502f', '#2f6a3c'], [17, 11, '#2a5f37', '#3b7d46'], [27, 8, '#357345', '#4f9655']] as const
const LEAFY = [[4, 15, 11, '#3c6a31'], [-6, 17, 11, '#4c803b'], [1, 25, 11, '#5b9445'], [-4, 28, 6, '#7bb05a']] as const

function paintTree(g: G, x: number, y: number, seed: number): void {
  const base = y * SLANT
  const size = 0.95 + scatter(seed + 0.7) * 0.5
  g.fillStyle = SHADE
  ellipse(g, x + 7 * size, base + 2, 15 * size, 7 * size)
  g.fillStyle = '#5a4028'
  g.fillRect(x - 2, base - 10 * size, 4, 11 * size)
  if (scatter(seed + 0.5) <= 0.45) {
    for (const [dx, up, radius, color] of LEAFY) {
      g.fillStyle = color
      ellipse(g, x + dx * size, base - up * size, radius * size, radius * 0.88 * size)
    }
    return
  }
  for (const [up, wide, color, lit] of PINE) {
    facet(g, x, base, color, [[-wide * size, -up * size], [0, -(up - 2) * size], [wide * size, -up * size], [0, -(up + 17) * size]])
    facet(g, x, base, lit, [[-wide * size, -up * size], [-wide * 0.15 * size, -(up - 2) * size], [0, -(up + 17) * size]])
  }
}

/** A piece of what's dug up. */
function paintLump(g: G, x: number, y: number, seed: number, color: string): void {
  const base = y * SLANT
  const radius = 7 + scatter(seed + 0.9) * 3
  const sized = (corners: readonly (readonly [number, number])[]) => corners.map(([dx, dy]) => [dx * radius, dy * radius] as const)
  g.fillStyle = SHADE
  ellipse(g, x + 3, base + 1, radius * 1.15, radius * 0.6)
  facet(g, x, base, color, sized([[-1, 0], [-0.6, -0.9], [0.2, -1.25], [0.9, -0.6], [1, 0.1], [0.2, 0.4], [-0.6, 0.35]]))
  facet(g, x, base, 'rgba(255,255,255,.38)', sized([[-1, 0], [-0.6, -0.9], [0.2, -1.25], [-0.1, -0.45]]))
  facet(g, x, base, 'rgba(0,0,10,.28)', sized([[1, 0.1], [0.2, 0.4], [-0.1, -0.45], [0.9, -0.6]]))
}

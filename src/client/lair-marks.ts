// A Lair, where the monster lord's minions come out: a den of dark stone with a toothed mouth toward you and great horns over it, in
// dead ground. Drawn once your Team has found it. The ground goes under everything, and the den among what stands on it: its minions
// come out in front, and it can be seen through while anyone is behind it, as it's no wall.

import type { Point } from '../sim/basics.ts'
import type { Known } from '../sim/shared/known.ts'
import { noise, scatter } from './land.ts'
import { SLANT } from './look.ts'
import { dot, polygon, type G } from './paint.ts'
import { stamp, type Box } from './stamps.ts'
import { briar, type Briar } from './thorns.ts'

/** How far the dead ground goes, across and down, in map pixels. */
const DEAD = { across: 185, down: 150 }
const GROUND: Box = { left: DEAD.across, up: DEAD.down * SLANT, right: DEAD.across, down: DEAD.down * SLANT }
/** It's worked out for every such square of pixels. */
const COARSE = 2

/** The den is painted bigger than it stands. */
const SIZE = 0.75
const DEN: Box = { left: 130, up: 115, right: 130, down: 42 }
/** Its foot is this much behind the middle of its tile, where the minions come out. */
const BEHIND = 18

/** Whoever is this near behind it would be hidden. */
const HIDES = { across: 125, back: 160 }
const SEEN_THROUGH = 0.4

/** Map pixels from the middle of its tile. The thorns are only at its back and sides, since at a crossing they mean nobody gets through. */
const THORNS = [[-96, -96], [96, -100], [-122, -58], [124, -62], [-112, -22], [114, -24]] as const
const BONES = [[-88, 34], [84, 52]] as const
const DEAD_TREES = [[-146, 12], [142, 22]] as const

const middleOf = (tile: number, { x, y }: Point): Point => ({ x: (x + 0.5) * tile, y: (y + 0.5) * tile })

/** Grey earth with cracks that glow, thinning out into the grass. */
function paintDeadGround(g: G): void {
  const made = document.createElement('canvas')
  made.width = Math.ceil((GROUND.left + GROUND.right) / COARSE)
  made.height = Math.ceil((GROUND.up + GROUND.down) / COARSE)
  const to = made.getContext('2d')!
  const image = to.createImageData(made.width, made.height)
  for (let row = 0, i = 0; row < made.height; row++)
    for (let column = 0; column < made.width; column++, i += 4) {
      const x = column * COARSE - GROUND.left
      const y = (row * COARSE - GROUND.up) / SLANT
      const inside = 1 - Math.hypot(x / DEAD.across, y / DEAD.down) + (noise(x / 52 + 70, y / 52 + 31) - 0.5) * 0.4
      const edge = Math.min(1, Math.max(0, (1 - Math.hypot(x / DEAD.across, y / DEAD.down)) * 8))
      const grit = noise(x / 11 + 40, y / 8 + 40)
      const crack = Math.max(0, 1 - Math.abs(noise(x / 42 + 59, y / 34 + 54) - 0.5) / 0.022) * Math.min(1, Math.max(0, inside * 2.5))
      const earth = [66 + grit * 26, 54 + grit * 20, 70 + grit * 24]
      for (const [part, lit] of [168, 92, 240].entries()) image.data[i + part] = earth[part]! + (lit - earth[part]!) * crack * 0.85
      image.data[i + 3] = 240 * edge * Math.min(1, Math.max(0, inside * 3))
    }
  to.putImageData(image, 0, 0)
  g.drawImage(made, -GROUND.left, -GROUND.up, made.width * COARSE, made.height * COARSE)
}

function facet(g: G, color: string, corners: readonly (readonly [number, number])[]): void {
  g.fillStyle = color
  polygon(g, corners.map(([x, y]) => [x, y]))
}

/** A horn that curves out from the foot of the den and in again over it, to a point. `side` is -1 on the left. */
function paintHorn(g: G, side: number, [foot, down, tall, thick, tip]: readonly [number, number, number, number, number]): void {
  const edge = (way: number): [number, number][] =>
    Array.from({ length: 13 }, (_, i) => {
      const t = i / 12
      const u = 1 - t
      const wide = thick * u ** 0.75 * way
      return [side * (u * u * foot + 2 * u * t * (foot + 58) + t * t * tip + wide), u * u * down + 2 * u * t * (down - tall * 0.62) + t * t * (down - tall - 22) + wide * t * 0.9]
    })
  const between = (one: number, other: number): [number, number][] => [...edge(one), ...edge(other).reverse()]
  facet(g, '#1f1826', between(1.35, -1.35))
  facet(g, '#c4b592', between(1, -1))
  // lit from the left
  facet(g, '#f1e7cc', side < 0 ? between(1, 0) : between(0, -1))
}

function paintDen(g: G): void {
  g.save()
  g.scale(SIZE, SIZE)
  facet(g, '#3b3044', [[-150, 16], [-138, -52], [-96, -104], [-34, -132], [40, -128], [104, -98], [140, -46], [152, 18], [80, 44], [-80, 44]])
  facet(g, '#574a62', [[-150, 16], [-138, -52], [-96, -104], [-34, -132], [-20, -96], [-74, -40], [-88, 40]])
  facet(g, '#483c53', [[-34, -132], [40, -128], [64, -84], [-20, -96]])
  facet(g, '#2c2335', [[104, -98], [140, -46], [152, 18], [80, 44], [74, -34]])
  for (let i = 0; i < 9; i++) {
    const [x, y] = [-120 + i * 30, -70 + scatter(i * 5) * 60]
    facet(g, i % 2 ? '#665873' : '#322839', [[x, y], [x + 12, y - 9], [x + 22, y + 3], [x + 8, y + 9]])
  }
  g.fillStyle = '#0b0710'
  g.beginPath()
  g.moveTo(-64, 46)
  g.bezierCurveTo(-74, -50, -34, -78, 0, -78)
  g.bezierCurveTo(34, -78, 74, -50, 64, 46)
  g.closePath()
  g.fill()
  for (const horn of [[134, 20, 74, 9, 112], [110, 34, 112, 12, 76], [82, 44, 150, 15, 34]] as const) for (const side of [-1, 1]) paintHorn(g, side, horn)
  for (let i = -4; i <= 4; i++) {
    const [x, y] = [i * 14, -62 + i * i * 3.2]
    facet(g, '#e4d8ba', [[x - 5, y], [x + 5, y], [x, y + 22]])
  }
  g.restore()
}

/** The light inside comes and goes, and something looks out. */
function paintGlow(g: G, x: number, foot: number, now: number): void {
  const bright = 0.85 + Math.sin(now / 700) * 0.15
  for (const [radius, light] of [[53, 0.16], [40, 0.22], [27, 0.34], [15, 0.5]] as const) {
    g.fillStyle = `rgba(160,84,240,${light * bright})`
    g.beginPath()
    g.ellipse(x, foot + 3, radius * SIZE, radius * 0.76 * SIZE, 0, 0, Math.PI * 2)
    g.fill()
  }
  for (const [dx, dy] of [[-26, -14], [-12, -12], [18, -2], [30, -4]] as const) dot(g, x + dx * SIZE, foot + dy * SIZE, 2.4, '#ffd97a')
}

function paintDeadTree(g: G): void {
  g.strokeStyle = '#352b3c'
  g.lineCap = 'round'
  for (const [wide, x0, y0, x1, y1] of [[8, 0, 0, -3, -36], [5, -3, -34, -20, -60], [5, -3, -30, 15, -54], [3, -14, -50, -12, -70], [3, 9, -46, 25, -60], [3, -18, -57, -31, -62]] as const) {
    g.lineWidth = wide
    g.beginPath()
    g.moveTo(x0, y0)
    g.lineTo(x1, y1)
    g.stroke()
  }
}

function paintBones(g: G): void {
  g.strokeStyle = '#e9dfc6'
  g.lineWidth = 3
  g.lineCap = 'round'
  for (let i = 0; i < 4; i++) {
    g.beginPath()
    g.moveTo(-12 + i * 7, 0)
    g.quadraticCurveTo(-18 + i * 7, -11, -9 + i * 7, -17 + i * 1.5)
    g.stroke()
  }
  g.beginPath()
  g.moveTo(-15, 1)
  g.lineTo(14, 1)
  g.stroke()
  dot(g, 19, -2, 5.5, '#e9dfc6')
  dot(g, 20.5, -3, 1.6, '#2c2335')
}

const SMALL: Box = { left: 34, up: 74, right: 34, down: 8 }

/** What lies flat. */
export function drawLairs(g: G, { map }: Known): void {
  for (const lair of map.lairs) {
    const { x, y } = middleOf(map.tile, lair)
    stamp(g, 'dead ground', GROUND, 0, paintDeadGround, x, y * SLANT)
    for (const [dx, dy] of BONES) stamp(g, 'bones', SMALL, 1.2, paintBones, x + dx, (y + dy) * SLANT)
  }
}

/** What stands there, to be drawn among bodies. */
export function densOf({ map }: Known, bodies: readonly Point[], now: number): Briar[] {
  return map.lairs.flatMap((lair) => {
    const { x, y } = middleOf(map.tile, lair)
    const foot = (y - BEHIND) * SLANT
    const hides = bodies.some((it) => Math.abs(it.x - x) < HIDES.across && it.y < y - BEHIND && it.y > y - BEHIND - HIDES.back)
    const den = (g: G): void => {
      if (hides) g.globalAlpha = SEEN_THROUGH
      stamp(g, 'den', DEN, 1.4, paintDen, x, foot - 30)
      if (!hides) paintGlow(g, x, foot - 30, now)
      g.globalAlpha = 1
    }
    return [
      { x, y: y - BEHIND, paint: den },
      ...THORNS.map(([dx, dy], look) => briar(x + dx, y + dy, look)),
      ...DEAD_TREES.map(([dx, dy]) => ({ x: x + dx, y: y + dy, paint: (g: G) => stamp(g, 'dead tree', SMALL, 1.2, paintDeadTree, x + dx, (y + dy) * SLANT) })),
    ]
  })
}

export function drawLairsOnMinimap(g: G, { map }: Known, scale: number): void {
  for (const lair of map.lairs) {
    const at = middleOf(map.tile, lair)
    dot(g, at.x * scale, at.y * scale, 4, '#e3c0ff')
    dot(g, at.x * scale, at.y * scale, 2.6, '#3a1f5c')
  }
}

// The chest a Relic lies in. The weak one's is wood with a shard on its lock, and the strong one's is bigger, steel and gold, and glows,
// so that they're told apart without color.

import type { RelicKind } from '../sim/content/relics.ts'
import { polygon, type G } from './paint.ts'
import { SIGNS } from './talent-icons.ts'

export const RELIC_COLOR = '#5ff0df'
const INK = '#0c1013'
type Look = { body: string; lid: string; low: string; band: string; bright: string }
const LOOKS: Readonly<Record<RelicKind, Look>> = {
  weak: { body: '#5f4128', lid: '#7d5836', low: '#3d2817', band: '#6d7883', bright: '#a9b5c0' },
  strong: { body: '#39434f', lid: '#4d5a69', low: '#242b34', band: '#c2912f', bright: '#ffe08a' },
}
/** Half as wide as it's drawn, on the map. */
export const CHEST: Readonly<Record<RelicKind, number>> = { weak: 19, strong: 26 }
/** From its foot to the top of its closed lid, for one that's this wide. */
export const chestTall = (size: number): number => size * 1.5

let signs: Record<RelicKind, Path2D> | null = null

/** A Relic's own picture round a point, with a dark edge so that it shows on any ground. */
export function drawSign(g: G, kind: RelicKind, x: number, y: number, half: number, color = RELIC_COLOR): void {
  signs ??= { weak: new Path2D(SIGNS.shard), strong: new Path2D(SIGNS.relic) }
  g.save()
  g.translate(x - half, y - half)
  g.scale(half / 12, half / 12)
  g.lineJoin = 'round'
  g.strokeStyle = '#06201e'
  g.lineWidth = 4
  g.stroke(signs[kind])
  g.fillStyle = color
  g.fill(signs[kind], 'evenodd')
  g.restore()
}

function light(g: G, x: number, y: number, radius: number, strength: number): void {
  const shine = g.createRadialGradient(x, y, 0, x, y, radius)
  shine.addColorStop(0, `rgba(95,240,223,${strength})`)
  shine.addColorStop(1, 'rgba(95,240,223,0)')
  g.fillStyle = shine
  g.beginPath()
  g.arc(x, y, radius, 0, Math.PI * 2)
  g.fill()
}

/** `foot` is where it stands, and `open` is how far its lid is up: 0 to 1. */
export function drawChest(g: G, kind: RelicKind, x: number, foot: number, size: number, now: number, open = 0): void {
  const { body, lid, low, band, bright } = LOOKS[kind]
  const rim = foot - size * 0.85
  const lift = open * size * 0.75
  const deep = size * 0.65 * (1 - open * 0.45)
  const top = rim - lift - deep
  const thin = Math.max(1, size / 13)
  if (kind === 'strong') light(g, x, foot - size * 0.7, size * 2.4, 0.34 + 0.1 * Math.sin(now / 350))

  g.lineJoin = 'round'
  if (open > 0) {
    // the inside, and what shines out of it
    polygonIn(g, INK, [[x - size, rim], [x - size, rim - lift - 2], [x + size, rim - lift - 2], [x + size, rim]])
    g.fillStyle = `rgba(95,240,223,${0.45 + 0.5 * open})`
    g.fillRect(x - size * 0.86, rim - lift, size * 1.72, lift)
  }
  const box = (left: number, y: number, wide: number, tall: number, color: string): void => {
    g.fillStyle = color
    g.fillRect(left, y, wide, tall)
  }
  // the box, darker toward the ground
  box(x - size - 2, rim - 1, size * 2 + 4, foot - rim + 3, INK)
  box(x - size, rim, size * 2, foot - rim, body)
  box(x - size, foot - size * 0.24, size * 2, size * 0.24, low)
  // the lid, rounded at the top
  const curve = size * 0.38
  const lidShape = (grow: number): void => {
    g.beginPath()
    g.moveTo(x - size - grow, rim - lift + grow)
    g.lineTo(x - size - grow, top + curve)
    g.quadraticCurveTo(x - size - grow, top - grow, x - size + curve, top - grow)
    g.lineTo(x + size - curve, top - grow)
    g.quadraticCurveTo(x + size + grow, top - grow, x + size + grow, top + curve)
    g.lineTo(x + size + grow, rim - lift + grow)
    g.closePath()
  }
  g.fillStyle = INK
  lidShape(2)
  g.fill()
  g.save()
  lidShape(0)
  g.fillStyle = lid
  g.fill()
  g.clip()
  box(x - size, top, size * 2, deep * 0.3, 'rgba(255,255,255,.13)')
  for (const side of [-1, 1]) box(x + side * size * 0.66 - size * 0.12, top, size * 0.24, deep, band)
  box(x - size, rim - lift - size * 0.14, size * 2, size * 0.14, band)
  g.restore()
  // its bands and the rim, with a bright edge
  for (const side of [-1, 1]) {
    box(x + side * size * 0.66 - size * 0.12, rim, size * 0.24, foot - rim, band)
    box(x + side * size * 0.66 - size * 0.12, rim, thin, foot - rim, bright)
  }
  box(x - size, rim, size * 2, size * 0.12, band)
  box(x - size, rim, size * 2, thin * 0.7, bright)
  // the lock
  const lock = size * 0.36
  const at = rim + lock * 0.75
  g.beginPath()
  g.arc(x, at, lock + 1.5, 0, Math.PI * 2)
  g.fillStyle = INK
  g.fill()
  g.beginPath()
  g.arc(x, at, lock, 0, Math.PI * 2)
  g.fillStyle = band
  g.fill()
  drawSign(g, kind, x, at, lock * 0.78)
  if (open > 0) light(g, x, rim - lift / 2, size * (1 + open), 0.5 * open)
}

function polygonIn(g: G, color: string, points: readonly (readonly [number, number])[]): void {
  g.fillStyle = color
  polygon(g, points)
}

/** One that has just been opened: the Relic comes out of it, and it's gone. `part` goes from 0 to 1. */
export function drawOpened(g: G, kind: RelicKind, x: number, foot: number, now: number, part: number): void {
  const size = CHEST[kind]
  g.save()
  g.globalAlpha = Math.min(1, (1 - part) * 2.2)
  drawChest(g, kind, x, foot, size, now, 1)
  drawSign(g, kind, x, foot - size * (1.7 + part * 1.9), size * 0.8)
  g.restore()
}

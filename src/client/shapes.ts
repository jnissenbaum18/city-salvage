// What each kind looks like. Bodies are painted once per kind and side, and stamped: a big fight is hundreds a frame.

import type { Side } from '../sim/basics.ts'
import { bodyOf, buildingOf, type BodyKind, type BuildingKind } from '../sim/content/kinds.ts'
import { SLANT, sideLook } from './look.ts'

function drum(g: CanvasRenderingContext2D, x: number, base: number, radius: number, height: number, top: string, side: string): void {
  g.fillStyle = side
  g.beginPath()
  g.ellipse(x, base, radius, radius * SLANT, 0, 0, Math.PI)
  g.lineTo(x - radius, base - height)
  g.lineTo(x + radius, base - height)
  g.fill()
  g.fillStyle = top
  g.beginPath()
  g.ellipse(x, base - height, radius, radius * SLANT, 0, 0, Math.PI * 2)
  g.fill()
}

function dot(g: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string): void {
  g.fillStyle = color
  g.beginPath()
  g.arc(x, y, radius, 0, Math.PI * 2)
  g.fill()
}

function paintBody(g: CanvasRenderingContext2D, kind: BodyKind, color: string, dark: string): void {
  const { role, radius } = bodyOf(kind)
  if (role === 'monster') {
    drum(g, 0, 0, radius, radius, color, dark)
    dot(g, 0, -radius * 1.5, radius * 0.85, color)
    for (const side of [-1, 1]) {
      g.fillStyle = '#f2e6c8'
      g.beginPath()
      g.moveTo(side * radius * 0.45, -radius * 2.2)
      g.lineTo(side * radius * 0.95, -radius * 2.8)
      g.lineTo(side * radius * 0.8, -radius * 1.8)
      g.fill()
      dot(g, side * radius * 0.35, -radius * 1.5, radius * 0.2, '#1b1b24')
    }
    return
  }
  const champion = role === 'champion'
  drum(g, 0, 0, champion ? radius - 2 : radius - 1.5, champion ? 20 : 13, color, dark)
  dot(g, 0, champion ? -29 : -18, champion ? 7.5 : 5.4, '#f0c9a0')
  g.fillStyle = champion ? '#ffd23f' : dark
  g.beginPath()
  if (champion) for (const [x, y] of [[-7, -33], [-7, -42], [-3, -37], [0, -44], [3, -37], [7, -42], [7, -33]] as const) g.lineTo(x, y)
  else g.arc(0, -19, 5.6, Math.PI, 0)
  g.fill()
}

const STAMP = { width: 56, height: 84, foot: 66, detail: 2 }
const stamps = new Map<string, HTMLCanvasElement>()

export function drawBody(g: CanvasRenderingContext2D, kind: BodyKind, side: Side, x: number, base: number): void {
  const key = `${kind}${side}`
  let stamp = stamps.get(key)
  if (!stamp) {
    stamp = document.createElement('canvas')
    stamp.width = STAMP.width * STAMP.detail
    stamp.height = STAMP.height * STAMP.detail
    const s = stamp.getContext('2d')!
    s.scale(STAMP.detail, STAMP.detail)
    s.translate(STAMP.width / 2, STAMP.foot)
    const { color, dark } = sideLook(side)
    paintBody(s, kind, color, dark)
    stamps.set(key, stamp)
  }
  g.drawImage(stamp, x - STAMP.width / 2, base - STAMP.foot, STAMP.width, STAMP.height)
}

export function drawBuilding(g: CanvasRenderingContext2D, kind: BuildingKind, side: Side, x: number, base: number, tile: number): void {
  const { color, dark } = sideLook(side)
  const half = (buildingOf(kind).size * tile) / 2
  g.fillStyle = '#8a8274'
  g.fillRect(x - half, base - half * SLANT, half * 2, half * 2 * SLANT)
  switch (kind) {
    case 'core':
      drum(g, x, base, 62, 20, '#c9cfda', '#7f8796')
      drum(g, x, base - 20, 45, 18, color, dark)
      g.fillStyle = color
      g.beginPath()
      g.moveTo(x, base - 110)
      g.lineTo(x + 16, base - 82)
      g.lineTo(x, base - 54)
      g.lineTo(x - 16, base - 82)
      g.fill()
      return
    case 'tower':
      drum(g, x, base, 25, 36, '#b9b4a7', '#77736a')
      drum(g, x, base - 36, 29, 9, color, dark)
      dot(g, x, base - 54, 8, dark)
  }
}

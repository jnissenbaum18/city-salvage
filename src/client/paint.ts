// The few shapes everything is drawn from. Each is at a ground point, seen at the map's slant.

import { SLANT } from './look.ts'

export type G = CanvasRenderingContext2D

const shades = new Map<string, string>()

/** A hex color, darker below 1 and lighter above. */
export function shade(hex: string, times: number): string {
  const key = `${hex}${times}`
  let made = shades.get(key)
  if (!made) {
    made = `#${[1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * times)).toString(16).padStart(2, '0')).join('')}`
    shades.set(key, made)
  }
  return made
}

export function drum(g: G, x: number, base: number, radius: number, height: number, top: string, side = shade(top, 0.6)): void {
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

/** A block centred on x, base: half as wide and deep as given. */
export function block(g: G, x: number, base: number, wide: number, deep: number, height: number, top: string, front = shade(top, 0.68)): void {
  const d = deep * SLANT
  g.fillStyle = front
  g.fillRect(x - wide, base + d - height, wide * 2, height)
  g.fillStyle = top
  g.fillRect(x - wide, base - d - height, wide * 2, d * 2)
}

export function roof(g: G, x: number, base: number, wide: number, deep: number, height: number, color: string): void {
  const d = deep * SLANT
  const ridge = base - height
  g.fillStyle = shade(color, 0.72)
  polygon(g, [[x - wide, base - d], [x + wide, base - d], [x + wide * 0.8, ridge], [x - wide * 0.8, ridge]])
  g.fillStyle = color
  polygon(g, [[x - wide, base + d], [x + wide, base + d], [x + wide * 0.8, ridge], [x - wide * 0.8, ridge]])
}

export function polygon(g: G, points: readonly (readonly [number, number])[]): void {
  g.beginPath()
  for (const [x, y] of points) g.lineTo(x, y)
  g.closePath()
  g.fill()
}

export function dot(g: G, x: number, y: number, radius: number, color: string): void {
  g.fillStyle = color
  g.beginPath()
  g.arc(x, y, radius, 0, Math.PI * 2)
  g.fill()
}

export function stroke(g: G, points: readonly (readonly [number, number])[], width: number, color: string): void {
  g.strokeStyle = color
  g.lineWidth = width
  g.beginPath()
  for (const [x, y] of points) g.lineTo(x, y)
  g.stroke()
}

export function flag(g: G, x: number, foot: number, height: number, color: string, width = 16): void {
  stroke(g, [[x, foot], [x, foot - height]], 2.5, '#5b4630')
  g.fillStyle = color
  polygon(g, [[x, foot - height], [x + width, foot - height + 6], [x, foot - height + 12]])
}

export function label(g: G, text: string, x: number, y: number, color = '#fff', size = 12): void {
  g.font = `700 ${size}px system-ui, sans-serif`
  g.textAlign = 'center'
  g.lineWidth = 3
  g.strokeStyle = 'rgba(15,20,30,.9)'
  g.strokeText(text, x, y)
  g.fillStyle = color
  g.fillText(text, x, y)
}

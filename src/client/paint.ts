// The few shapes everything is drawn from. Each is at a ground point, seen at the map's slant, with the light from the upper left.
// The shading makes them slow to paint, so what's drawn every frame goes through stamps.ts.

import { SLANT } from './look.ts'
import { isSimple, stamp, type G } from './stamps.ts'

export type { G }

const shades = new Map<string, string>()

/** A hex color, darker below 1 and lighter above. */
export function shade(hex: string, times: number): string {
  const key = `${hex}${times}`
  let made = shades.get(key)
  if (!made) {
    const full = hex.length === 4 ? `#${[...hex.slice(1)].map((part) => part + part).join('')}` : hex
    made = `#${[1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(full.slice(i, i + 2), 16) * times)).toString(16).padStart(2, '0')).join('')}`
    shades.set(key, made)
  }
  return made
}

/** Bright toward the light, and turning away from it: for what's round. Only a plain color can be shaded. */
function across(g: G, left: number, right: number, color: string, bright: number, dark: number): CanvasGradient | string {
  if (color[0] !== '#' || isSimple()) return color
  const made = g.createLinearGradient(left, 0, right, 0)
  made.addColorStop(0, shade(color, 0.95))
  made.addColorStop(0.28, shade(color, bright))
  made.addColorStop(0.62, color)
  made.addColorStop(1, shade(color, dark))
  return made
}

/** Darker toward its foot. */
function downward(g: G, top: number, foot: number, color: string): CanvasGradient | string {
  if (color[0] !== '#' || isSimple()) return color
  const made = g.createLinearGradient(0, top, 0, foot)
  made.addColorStop(0, shade(color, 1.13))
  made.addColorStop(0.55, color)
  made.addColorStop(1, shade(color, 0.68))
  return made
}

export function drum(g: G, x: number, base: number, radius: number, height: number, top: string, side = shade(top, 0.6)): void {
  g.fillStyle = across(g, x - radius, x + radius, side, 1.5, 0.6)
  g.beginPath()
  g.ellipse(x, base, radius, radius * SLANT, 0, 0, Math.PI)
  g.lineTo(x - radius, base - height)
  g.lineTo(x + radius, base - height)
  g.fill()
  g.fillStyle = across(g, x - radius, x + radius, top, 1.18, 0.84)
  g.beginPath()
  g.ellipse(x, base - height, radius, radius * SLANT, 0, 0, Math.PI * 2)
  g.fill()
  if (radius < 10 || isSimple()) return
  g.strokeStyle = 'rgba(255,255,255,.28)'
  g.lineWidth = Math.min(2, radius / 14)
  g.beginPath()
  g.ellipse(x, base - height, radius - 1, radius * SLANT - 1, 0, Math.PI * 0.75, Math.PI * 1.75)
  g.stroke()
}

/** A block centred on x, base: half as wide and deep as given. A big one is laid in courses. */
export function block(g: G, x: number, base: number, wide: number, deep: number, height: number, top: string, front = shade(top, 0.68)): void {
  const d = deep * SLANT
  const eaves = base + d - height
  g.fillStyle = downward(g, eaves, base + d, front)
  g.fillRect(x - wide, eaves, wide * 2, height)
  g.fillStyle = across(g, x - wide, x + wide, top, 1.12, 0.88)
  g.fillRect(x - wide, base - d - height, wide * 2, d * 2)
  if (wide < 14 || height < 8 || isSimple()) return
  g.fillStyle = 'rgba(255,255,255,.22)'
  g.fillRect(x - wide, eaves, wide * 2, 1.5)
  g.fillStyle = 'rgba(20,16,12,.13)'
  for (let y = eaves + 6; y < base + d - 2; y += 6) g.fillRect(x - wide, y, wide * 2, 1)
}

/** In tiles, with its ridge catching the light and its eaves shading what's under them. */
export function roof(g: G, x: number, base: number, wide: number, deep: number, height: number, color: string): void {
  const d = deep * SLANT
  const ridge = base - height
  const eaves = base + d
  g.fillStyle = isSimple() ? shade(color, 0.72) : color
  polygon(g, [[x - wide, base - d], [x + wide, base - d], [x + wide * 0.8, ridge], [x - wide * 0.8, ridge]])
  g.fillStyle = downward(g, ridge, eaves, color)
  polygon(g, [[x - wide, eaves], [x + wide, eaves], [x + wide * 0.8, ridge], [x - wide * 0.8, ridge]])
  if (isSimple()) return
  g.strokeStyle = 'rgba(10,14,30,.2)'
  g.lineWidth = 1
  const rows = Math.max(2, Math.round((eaves - ridge) / 7))
  for (let row = 1; row < rows; row++) {
    const y = ridge + ((eaves - ridge) * row) / rows
    const half = wide * (0.8 + (0.2 * row) / rows)
    g.beginPath()
    g.moveTo(x - half, y)
    g.lineTo(x + half, y)
    for (let tile = -half + (row % 2 ? 4 : 8); tile < half; tile += 8) {
      g.moveTo(x + tile, y)
      g.lineTo(x + tile, y - 5)
    }
    g.stroke()
  }
  stroke(g, [[x - wide * 0.8, ridge], [x + wide * 0.8, ridge]], 2.5, shade(color, 1.35))
  g.fillStyle = 'rgba(15,12,20,.3)'
  g.fillRect(x - wide + 3, eaves, wide * 2 - 6, 3.5)
}

export function polygon(g: G, points: readonly (readonly [number, number])[]): void {
  g.beginPath()
  for (const [x, y] of points) g.lineTo(x, y)
  g.closePath()
  g.fill()
}

/** A ball, if it's big enough to tell. */
export function dot(g: G, x: number, y: number, radius: number, color: string): void {
  g.fillStyle = color
  if (radius > 3 && color[0] === '#' && !isSimple()) {
    const ball = g.createRadialGradient(x - radius * 0.35, y - radius * 0.4, radius * 0.1, x, y, radius * 1.05)
    ball.addColorStop(0, shade(color, 1.3))
    ball.addColorStop(0.55, color)
    ball.addColorStop(1, shade(color, 0.66))
    g.fillStyle = ball
  }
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

let ruler: G | null = null
/** Half the width of each label so far. */
const halves = new Map<string, number>()

const fontOf = (size: number): string => `700 ${size}px system-ui, sans-serif`

function widthOf(text: string, size: number): number {
  ruler ??= document.createElement('canvas').getContext('2d')!
  ruler.font = fontOf(size)
  return ruler.measureText(text).width
}

/** Text with a dark edge. */
export function label(g: G, text: string, x: number, y: number, color = '#fff', size = 12): void {
  const key = `label ${size} ${color} ${text}`
  let half = halves.get(key)
  if (half === undefined) {
    if (halves.size > 2000) halves.clear()
    halves.set(key, (half = Math.ceil(widthOf(text, size) / 2) + 4))
  }
  stamp(g, key, { left: half, up: size + 4, right: half, down: size / 2 + 2 }, 0, (to) => {
    to.font = fontOf(size)
    to.textAlign = 'center'
    to.lineWidth = 3
    to.lineJoin = 'round'
    to.strokeStyle = 'rgba(15,20,30,.9)'
    to.strokeText(text, 0, 0)
    to.fillStyle = color
    to.fillText(text, 0, 0)
  }, x, y)
}

/** What something leaves on the ground on the side away from the light: for a body by its radius. */
export function shadow(g: G, x: number, y: number, radius: number): void {
  if (isSimple()) return
  stamp(g, `shadow ${radius}`, { left: radius * 2, up: radius * 1.4, right: radius * 2.6, down: radius * 1.6 }, 0, (to) => {
    to.fillStyle = 'rgba(18,22,34,.36)'
    to.beginPath()
    to.ellipse(radius * 0.5, 2, radius * 1.45, radius * 0.72, 0.12, 0, Math.PI * 2)
    to.fill()
  }, x, y)
}

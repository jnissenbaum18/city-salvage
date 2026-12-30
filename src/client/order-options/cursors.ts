// Pointers drawn by the system, so they never lag behind the mouse.

import { SIGNS, type Sign } from '../talent-icons.ts'

const ARROW = 'M2 1.500 2 22l5.200-4.700 3.300 7.500 3.700-1.600-3.300-7.300h7z'

/** `x` and `y` are the pixel that points. */
const made = (inside: string, x: number, y: number, otherwise: string): string =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${inside}</svg>`)}") ${x} ${y}, ${otherwise}`

const inked = (path: string, color: string, extra = ''): string => `<path d="${path}" fill="${color}" stroke="#0b0f16" stroke-width="2" stroke-linejoin="round" paint-order="stroke" ${extra}/>`

export const arrow = (color = '#eef2f6'): string => made(inked(ARROW, color), 2, 2, 'default')

/** An arrow with a small sign beside it. */
export const arrowWith = (sign: Sign, color: string): string =>
  made(inked(ARROW, '#eef2f6') + `<g transform="translate(15 14) scale(.68)">${inked(SIGNS[sign], color, 'style="stroke-width:3"')}</g>`, 2, 2, 'default')

/** Nothing would happen. */
export const no = (): string =>
  made(inked(ARROW, '#9aa3b2') + '<g fill="none" stroke-linecap="round"><path d="M19 18l8 8M27 18l-8 8" stroke="#0b0f16" stroke-width="5"/><path d="M19 18l8 8M27 18l-8 8" stroke="#d3d8e0" stroke-width="2.500"/></g>', 2, 2, 'not-allowed')

/** A sword that points up and to the left. */
export const sword = (color: string): string => made(`<g transform="translate(27 1) scale(-1.050 1.050)">${inked(SIGNS.sword, color)}</g>`, 4, 4, 'crosshair')

/** A ring round the point, with ticks for a target. */
export const reticle = (color: string, ticks: boolean): string => {
  const lines = ticks ? 'M16 5v6M16 21v6M5 16h6M21 16h6' : ''
  const paint = (stroke: string, width: number): string => `<g fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round">${ticks ? `<path d="${lines}"/>` : ''}<circle cx="16" cy="16" r="${ticks ? 7 : 4.5}"/></g>`
  return made(`${paint('#0b0f16', 4.5)}${paint(color, 2)}<circle cx="16" cy="16" r="1.500" fill="${color}"/>`, 16, 16, 'crosshair')
}

// Pointers drawn by the system, so they never lag behind the mouse: forged steel with gold trim, and gold over what can be pressed.

const INK = '#0b0e13'
const STEEL = { light: '#f1f5f9', dark: '#9fadbc' } as const
const GOLD = { light: '#ffe08a', dark: '#d99a26' } as const
const DULL = { light: '#8c939c', dark: '#666d76' } as const
const TRIM = '#e3b341'
type Metal = { light: string; dark: string }

/** `x` and `y` are the pixel that points. */
const made = (inside: string, x: number, y: number, otherwise: string): string =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${inside}</svg>`)}") ${x} ${y}, ${otherwise}`

const part = (path: string, color: string, edge = 1.6): string => `<path d="${path}" fill="${color}" stroke="${INK}" stroke-width="${edge}" stroke-linejoin="round"/>`
const shade = (path: string, color: string): string => `<path d="${path}" fill="${color}"/>`

const head = ({ light, dark }: Metal, trim: string): string =>
  part('M2 2L25 13.500L15 16.500L11.500 27Z', light) + shade('M3.200 3.600L14.200 15.800L11.400 24.800Z', dark) + part('M15 16.500L18.500 15.400L27 24L23.800 27L14 19.500Z', trim, 1.4)

const ARROW = made(head(STEEL, TRIM), 2, 2, 'default')
const PRESS = made(head(GOLD, STEEL.light), 2, 2, 'pointer')
const NO = made(`${head(DULL, '#5b6068')}<circle cx="22" cy="22" r="6.500" fill="#d8392f" stroke="${INK}" stroke-width="1.500"/><path d="M18.300 20.700h7.400v2.600h-7.400z" fill="#fff"/>`, 2, 2, 'not-allowed')
const SWORD = made(
  part('M2 2L9 4L22 17L17 22L4 9Z', STEEL.light) + shade('M2.800 2.800L19.500 19.500L17 21L4.700 8.600Z', STEEL.dark) + part('M24.500 13.500L27 16L16 27L13.500 24.500Z', TRIM)
  + part('M22 20L29 27L27 29L20 22Z', '#6b4526') + `<circle cx="28.600" cy="28.600" r="2.200" fill="${TRIM}" stroke="${INK}" stroke-width="1.300"/>`, 2, 2, 'crosshair')
const HAMMER = made(
  part('M13 15L16 12L29.500 25.500L26.500 28.500Z', '#7a5230') + part('M2 9.500L9.500 2L19 11.500L11.500 19Z', STEEL.light) + shade('M3 9.600L6 6.600L15 15.800L11.500 18Z', STEEL.dark)
  + part('M12.300 4.800L14.800 7.300L7.300 14.800L4.800 12.300Z', TRIM, 1.1), 5, 5, 'default')

const KEY = made(
  part('M11.500 14.500L14.500 11.500L19 16L22 13L24.500 15.500L21.500 18.500L23.500 20.500L26 18L28.500 20.500L26 23L28.500 25.500L25.500 28.500Z', GOLD.light, 1.5)
  + `<circle cx="8.500" cy="8.500" r="5.200" fill="none" stroke="${INK}" stroke-width="5.600"/><circle cx="8.500" cy="8.500" r="5.200" fill="none" stroke="${GOLD.dark}" stroke-width="3"/>`, 8, 8, 'pointer')

export const arrow = (): string => ARROW
/** Over anything of the screen that can be pressed. */
export const press = (): string => PRESS
/** Nothing would happen. */
export const no = (): string => NO
/** To attack. */
export const sword = (): string => SWORD
/** To build, repair, pick up or put in. */
export const hammer = (): string => HAMMER

/** To open a chest. */
export const key = (): string => KEY

/** A ring round the point, with ticks for a target. */
export const reticle = (color: string, ticks: boolean): string => {
  const lines = ticks ? 'M16 5v6M16 21v6M5 16h6M21 16h6' : ''
  const paint = (stroke: string, width: number): string => `<g fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round">${ticks ? `<path d="${lines}"/>` : ''}<circle cx="16" cy="16" r="${ticks ? 7 : 4.5}"/></g>`
  return made(`${paint(INK, 4.5)}${paint(color, 2)}<circle cx="16" cy="16" r="1.500" fill="${color}"/>`, 16, 16, 'crosshair')
}

/** For everything that isn't the map: index.html says where each is used. */
export function useCursors(on: HTMLElement): void {
  for (const [name, cursor] of Object.entries({ '--point': ARROW, '--press': PRESS, '--cant': NO })) on.style.setProperty(name, cursor)
}

// Mountains and rivers on the ground. They run right across a map, so unlike a Node they aren't painted tile by tile: every pixel
// near one asks the four tiles round it, which gives a bank or a foot that runs smoothly where the tiles go in steps.
//
// Only tiles the Team has seen are asked. Past those it goes on as it was, under the black.

import type { Barrier, GameMap } from '../sim/map/types.ts'
import { noise, scatter, type Part } from './land.ts'
import { SLANT } from './look.ts'

type Rgb = readonly [number, number, number]

/** On the minimap. */
export const RELIEF_COLOR: Readonly<Record<Barrier, string>> = { rocks: '#85817a', mountain: '#57524f', river: '#2d6f9e', thorns: '#b9a2ee' }

export const KNOWN_OPEN = 'open'
const CODES = { open: 1, mountain: 2, river: 3 } as const
/** How far from its tile a mountain's shadow or a bank shows, in pixels. */
export const REACHES_FURTHER = 60
/** And how far its peaks do, which stand up from it. */
export const PEAKS_REACH = 110

/** Worked out for every such square of pixels, and drawn smoothly over them. */
const COARSE = 2
/** More than the shadow reaches, or it would break off where two parts meet. */
const MARGIN = 8

const DEEP: Rgb = [24, 66, 98]
const SHALLOW: Rgb = [74, 140, 160]
const BANK: Rgb = [122, 104, 72]
const ROCK_DARK: Rgb = [66, 62, 64]
const ROCK_LIGHT: Rgb = [132, 126, 119]
const FLAT = { mountain: [104, 98, 92], foot: [70, 66, 62], river: [58, 122, 162], bank: [150, 134, 96] } as const satisfies Record<string, Rgb>

const smooth = (from: number, to: number, at: number): number => {
  const share = Math.max(0, Math.min(1, (at - from) / (to - from)))
  return share * share * (3 - 2 * share)
}

export function createReliefPainter(map: GameMap, simple: boolean) {
  const known = new Uint8Array(map.width * map.height)
  const { width, height, tile } = map
  const scratch = document.createElement('canvas')

  /** How much of what's known round a point is this, from 0 to 1. */
  function share(code: number, x: number, y: number): number {
    const [across, down] = [x / tile - 0.5, y / tile - 0.5]
    const [column, row] = [Math.floor(across), Math.floor(down)]
    const [u, v] = [across - column, down - row]
    let all = 0
    let some = 0
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 2; i++) {
        const tx = Math.max(0, Math.min(width - 1, column + i))
        const ty = Math.max(0, Math.min(height - 1, row + j))
        const is = known[ty * width + tx]!
        if (!is) continue
        const weight = (i ? u : 1 - u) * (j ? v : 1 - v)
        all += weight
        if (is === code) some += weight
      }
    return all > 0 ? some / all : 0
  }

  /** Every ridge and gully, from 0 to 1, in the same place whatever is known of it. */
  function crags(x: number, y: number): number {
    const big = 1 - Math.abs(noise(x / 74 + 11, y / 62 + 5) * 2 - 1)
    const small = 1 - Math.abs(noise(x / 27 + 60, y / 23 + 31) * 2 - 1)
    return big * 0.68 + small * 0.24 + noise(x / 8, y / 8) * 0.08
  }

  return {
    know(at: number, is: keyof typeof CODES): void {
      known[at] = CODES[is]
    },

    /** `g` is in pixels of the whole picture. */
    paint(g: CanvasRenderingContext2D, { left, top, width: wide, height: high }: Part): void {
      const near = REACHES_FURTHER / tile
      let [mountains, rivers] = [false, false]
      for (let y = Math.max(0, Math.floor(top / SLANT / tile - near)); y < Math.min(height, (top + high) / SLANT / tile + near); y++)
        for (let x = Math.max(0, Math.floor(left / tile - near)); x < Math.min(width, (left + wide) / tile + near); x++) {
          const is = known[y * width + x]
          if (is === CODES.mountain) mountains = true
          else if (is === CODES.river) rivers = true
        }
      if (!mountains && !rivers) return

      const [columns, rows] = [Math.ceil(wide / COARSE) + MARGIN * 2, Math.ceil(high / COARSE) + MARGIN * 2]
      const placeX = (column: number): number => left + (column - MARGIN) * COARSE
      const placeY = (row: number): number => (top + (row - MARGIN) * COARSE) / SLANT
      /** How much of this there is at every square, with a slightly ragged edge. */
      const field = (code: number, rough: number): Float32Array => {
        const made = new Float32Array(columns * rows)
        for (let row = 0, i = 0; row < rows; row++)
          for (let column = 0; column < columns; column++, i++) {
            const [x, y] = [placeX(column), placeY(row)]
            const is = share(code, x, y)
            made[i] = is <= 0 ? 0 : is + (noise(x / 19 + 3, y / 19 + 8) - 0.5) * rough * Math.min(1, is * 4)
          }
        return made
      }
      scratch.width = columns
      scratch.height = rows
      const to = scratch.getContext('2d')!
      const image = to.createImageData(columns, rows)
      const { data } = image
      const put = (i: number, r: number, green: number, b: number, a: number): void => {
        data[i * 4] = r
        data[i * 4 + 1] = green
        data[i * 4 + 2] = b
        data[i * 4 + 3] = a * 255
      }
      const mixed = (i: number, a: Rgb, b: Rgb, by: number, light: number, alpha: number): void =>
        put(i, a[0] + (b[0] - a[0]) * by + light, a[1] + (b[1] - a[1]) * by + light, a[2] + (b[2] - a[2]) * by + light, alpha)

      if (rivers) {
        const water = field(CODES.river, 0.3)
        for (let i = 0; i < water.length; i++) {
          const is = water[i]!
          if (is < 0.3) continue
          if (simple) {
            if (is >= 0.5) mixed(i, FLAT.river, FLAT.river, 0, 0, 1)
            else if (is > 0.4) mixed(i, FLAT.bank, FLAT.bank, 0, 0, 1)
            continue
          }
          if (is < 0.5) {
            mixed(i, BANK, BANK, 0, -18 * smooth(0.42, 0.5, is), smooth(0.3, 0.42, is) * 0.9)
            continue
          }
          const [x, y] = [placeX(i % columns), placeY(Math.floor(i / columns))]
          const deep = smooth(0.52, 0.98, is)
          const drift = noise(x / 90 + 9, y / 70 + 2) - 0.5
          // the bank above and to the left is in the way of the light
          const above = water[i - 3 - 3 * columns] ?? 1
          const shade = above < 0.5 ? -26 * (1 - smooth(0.5, 0.75, is)) : 0
          mixed(i, SHALLOW, DEEP, deep, drift * 16 + shade, 1)
        }
      }

      if (mountains) {
        const rock = field(CODES.mountain, 0.34)
        const heights = new Float32Array(rock.length)
        for (let i = 0; i < rock.length; i++) if (rock[i]! > 0.4) {
          const up = smooth(0.4, 1, rock[i]!)
          heights[i] = up * (0.55 + 0.75 * (simple ? 0 : crags(placeX(i % columns), placeY(Math.floor(i / columns)))))
        }
        for (let i = 0; i < rock.length; i++) {
          const is = rock[i]!
          if (is < 0.5) {
            // the shadow it throws, away from the light. Where there's water already, over that
            const from = rock[i - 7 - 6 * columns] ?? 0
            const by = from > 0.4 && i % columns >= 7 ? smooth(0.4, 0.75, from) * (simple ? 0.2 : 0.42) : 0
            if (!by) continue
            const was = data[i * 4 + 3]! / 255
            if (was > 0) for (let part = 0; part < 3; part++) data[i * 4 + part] = data[i * 4 + part]! * (1 - by)
            else put(i, 14, 16, 26, by)
            continue
          }
          if (simple) {
            mixed(i, is < 0.62 ? FLAT.foot : FLAT.mountain, FLAT.mountain, 0, 0, 1)
            continue
          }
          const h = heights[i]!
          const slope = h - (heights[i - 1 - columns] ?? h)
          const wider = h - (heights[i - 3 - 3 * columns] ?? h)
          const light = Math.max(-40, Math.min(40, slope * 170 + wider * 90))
          mixed(i, ROCK_DARK, ROCK_LIGHT, Math.min(1, h * 0.7), light, 1)
        }
      }
      to.putImageData(image, 0, 0)
      g.drawImage(scratch, left - MARGIN * COARSE, top - MARGIN * COARSE, columns * COARSE, rows * COARSE)
    },

    /** What stands up from it or lies on it, back to front, once all that's round a tile is known: so it comes, and then stays as it is. */
    standing({ left, top, width: wide, height: high }: Part): { y: number; paint(g: CanvasRenderingContext2D): void }[] {
      const pieces: { y: number; paint(g: CanvasRenderingContext2D): void }[] = []
      const near = PEAKS_REACH / tile
      for (let y = Math.max(1, Math.floor(top / SLANT / tile - 1)); y < Math.min(height - 1, (top + high + PEAKS_REACH) / SLANT / tile + 1); y++)
        for (let x = Math.max(1, Math.floor(left / tile - near)); x < Math.min(width - 1, (left + wide) / tile + near); x++) {
          const is = known[y * width + x]
          if (is !== CODES.mountain && is !== CODES.river) continue
          const seed = x * 13.7 + y * 31.3
          if (scatter(seed) > (is === CODES.mountain ? 0.62 : 0.3)) continue
          let inside = true
          for (let j = -1; j <= 1 && inside; j++) for (let i = -1; i <= 1; i++) if (known[(y + j) * width + x + i] !== is) inside = false
          if (!inside) continue
          // the further in, the taller
          const deep = [[2, 0], [-2, 0], [0, 2], [0, -2]].every(([i, j]) => known[(y + j!) * width + x + i!] === is)
          const at = { x: (x + 0.5 + (scatter(seed + 1) - 0.5) * 0.7) * tile, y: (y + 0.5 + (scatter(seed + 2) - 0.5) * 0.7) * tile * SLANT }
          pieces.push({ y: at.y / SLANT, paint: (g) => (is === CODES.mountain ? paintPeak(g, at.x, at.y, (deep ? 62 : 36) + scatter(seed + 3) * (deep ? 30 : 16), seed, simple) : paintRipple(g, at.x, at.y, seed)) })
        }
      return pieces
    },
  }
}

function facet(g: CanvasRenderingContext2D, x: number, y: number, color: string, corners: readonly (readonly [number, number])[]): void {
  g.fillStyle = color
  g.beginPath()
  for (const [dx, dy] of corners) g.lineTo(x + dx, y + dy)
  g.closePath()
  g.fill()
}

/** Flat-sided as everything hard is, lit from the upper left, and the tall ones with snow on. */
function paintPeak(g: CanvasRenderingContext2D, x: number, y: number, tall: number, seed: number, simple: boolean): void {
  const wide = tall * (0.62 + scatter(seed + 5) * 0.16)
  const lean = (scatter(seed + 6) - 0.5) * wide * 0.4
  const foot = wide * 0.3
  const fold = [lean * 0.3 + wide * (0.05 + scatter(seed + 7) * 0.12), foot] as const
  const bend = [lean + wide * 0.13, -tall * 0.5] as const
  const top = [lean, -tall] as const
  const [left, right] = [[-wide, foot * 0.25] as const, [wide, foot * 0.35] as const]
  const [leftSide, rightSide] = [[-wide * 0.5 + lean * 0.4, -tall * 0.44] as const, [wide * 0.55 + lean * 0.3, -tall * 0.4] as const]
  const tone = scatter(seed + 8) * 10 - 5
  const grey = (light: number): string => `rgb(${light + tone + 5},${light + tone},${light + tone - 5})`
  facet(g, x, y, grey(150), [left, leftSide, top, bend, fold])
  facet(g, x, y, grey(84), [top, rightSide, right, fold, bend])
  if (simple) return
  // a fold on each side, so that no two are alike
  facet(g, x, y, grey(128), [left, leftSide, [-wide * 0.3 + lean * 0.3, -tall * 0.12], [-wide * 0.35, foot * 0.7]])
  facet(g, x, y, grey(68), [rightSide, right, [wide * 0.45, foot * 0.75], [wide * 0.34 + lean * 0.2, -tall * 0.1]])
  if (tall < 58) return
  const down = 0.26 + scatter(seed + 9) * 0.1
  const along = (to: readonly [number, number], far: number): [number, number] => [top[0] + (to[0] - top[0]) * far, top[1] + (to[1] - top[1]) * far]
  facet(g, x, y, '#eef2f5', [top, along(leftSide, down * 1.75), along([-wide * 0.22, -tall * 0.4], down * 1.15), along([-wide * 0.05, -tall * 0.4], down * 1.9), along(bend, down * 2.1)])
  facet(g, x, y, '#b4bfcd', [top, along(bend, down * 2.1), along([wide * 0.36, -tall * 0.42], down * 1.2), along(rightSide, down * 1.6)])
}

/** A little light on the water. */
function paintRipple(g: CanvasRenderingContext2D, x: number, y: number, seed: number): void {
  const wide = 9 + scatter(seed + 4) * 10
  g.strokeStyle = 'rgba(150,200,220,.3)'
  g.lineWidth = 1.6
  g.beginPath()
  g.moveTo(x - wide, y)
  g.quadraticCurveTo(x - wide / 2, y - 4, x, y)
  g.quadraticCurveTo(x + wide / 2, y + 4, x + wide, y)
  g.stroke()
}

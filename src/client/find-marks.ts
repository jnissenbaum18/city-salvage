// Finds on the map and on the minimap. Goods are in a wooden crate with what's inside on its front, the big one is a bigger crate, and
// a boost is a glowing flask, so that they're told apart without color.

import { TICK, ticks, TICKS_PER_SECOND, type Point } from '../sim/basics.ts'
import { FINDS, type FindHolds } from '../sim/content/finds.ts'
import { ITEM_NAMES } from '../sim/content/items.ts'
import type { Known } from '../sim/shared/known.ts'
import { takesFinds } from '../sim/shared/roles.ts'
import type { SeenFind } from '../sim/view.ts'
import { toScreen, type Camera } from './camera.ts'
import { el, type Child } from './dom.ts'
import { drawItem } from './item-shapes.ts'
import { SLANT, sideLook } from './look.ts'
import { dot, label, polygon, shadow, stroke, type G } from './paint.ts'
import { doing } from './tips.ts'

const WOOD = { front: '#7d5a35', lid: '#a27a4a', edge: '#4d351c', nail: '#d9b98a', ink: '#17100a' }
export const BOOST_COLOR = '#b4f25a'
const MARK = '#e0b26c'
/** Half as wide as it's drawn, on the map. */
const half = ({ big, holds }: Pick<SeenFind, 'big' | 'holds'>): number => (big ? 30 : holds === 'boost' ? 13 : 17)
/** As last seen, out of sight. */
const FADED = 0.55

function crate(g: G, holds: Exclude<FindHolds, 'boost'>, x: number, foot: number, size: number): void {
  const tall = size * 1.45
  const deep = size * 0.55
  const top = foot - tall
  g.lineJoin = 'round'
  g.fillStyle = WOOD.ink
  g.fillRect(x - size - 2, top - deep - 2, size * 2 + 4, tall + deep + 4)
  g.fillStyle = WOOD.lid
  g.fillRect(x - size, top - deep, size * 2, deep)
  g.fillStyle = WOOD.front
  g.fillRect(x - size, top, size * 2, tall)
  g.strokeStyle = WOOD.edge
  g.lineWidth = Math.max(1, size / 14)
  g.beginPath()
  g.moveTo(x - size, top - deep / 2)
  g.lineTo(x + size, top - deep / 2)
  for (const part of [1 / 3, 2 / 3]) {
    g.moveTo(x - size, top + tall * part)
    g.lineTo(x + size, top + tall * part)
  }
  g.stroke()
  // the frame, with a nail in each corner
  const wide = size * 0.24
  g.fillStyle = WOOD.lid
  g.fillRect(x - size, top, wide, tall)
  g.fillRect(x + size - wide, top, wide, tall)
  g.fillRect(x - size, top, size * 2, wide)
  g.fillRect(x - size, foot - wide, size * 2, wide)
  for (const side of [-1, 1]) for (const y of [top + wide / 2, foot - wide / 2]) dot(g, x + side * (size - wide / 2), y, size / 14, WOOD.nail)
  // what's inside, on a dark plate
  const plate = size - wide
  g.fillStyle = '#20180f'
  g.fillRect(x - plate, top + wide, plate * 2, tall - wide * 2)
  const scale = plate / 11
  g.save()
  g.translate(x, top + wide + (tall - wide * 2) / 2 + 7 * scale)
  g.scale(scale, scale)
  drawItem(g, holds, 0, 0)
  g.restore()
}

function flask(g: G, x: number, foot: number, size: number, now: number): void {
  const middle = foot - size
  g.save()
  g.fillStyle = BOOST_COLOR
  g.globalAlpha *= 0.2 + 0.08 * Math.sin(now / 300)
  g.beginPath()
  g.arc(x, middle, size * 1.9, 0, Math.PI * 2)
  g.fill()
  g.restore()
  dot(g, x, middle, size + 2, WOOD.ink)
  g.fillStyle = WOOD.ink
  g.fillRect(x - size * 0.45 - 2, middle - size * 1.9 - 2, size * 0.9 + 4, size * 1.2)
  g.fillStyle = '#cfe3d8'
  g.fillRect(x - size * 0.45, middle - size * 1.6, size * 0.9, size)
  dot(g, x, middle, size, '#cfe3d8')
  dot(g, x, middle, size * 0.82, BOOST_COLOR)
  g.fillStyle = WOOD.lid
  g.fillRect(x - size * 0.4, middle - size * 1.9, size * 0.8, size * 0.4)
  g.fillStyle = '#1c3a10'
  polygon(g, [[x + size * 0.15, middle - size * 0.65], [x - size * 0.45, middle + size * 0.12], [x - size * 0.05, middle + size * 0.12], [x - size * 0.15, middle + size * 0.65], [x + size * 0.45, middle - size * 0.12], [x + size * 0.05, middle - size * 0.12]])
}

/** `foot` is where it stands. */
function paint(g: G, find: Pick<SeenFind, 'holds' | 'big'>, x: number, foot: number, now: number, size = half(find)): void {
  if (find.holds === 'boost') flask(g, x, foot, size, now)
  else crate(g, find.holds, x, foot, size)
}

const oval = (g: G, x: number, y: number, radius: number, from = 0, to = Math.PI * 2): void => {
  g.beginPath()
  g.ellipse(x, y * SLANT, radius, radius * SLANT, 0, from, to)
}

const footOf = (find: SeenFind): number => find.y * SLANT + half(find) * 0.4

/** They stand on the ground, so everyone is drawn over them. */
export function drawFinds(g: G, { view, map }: Known, viewAt: number, now: number): void {
  for (const find of view.finds) {
    const { x, y, inSight, grab } = find
    const { reach } = FINDS
    g.save()
    g.globalAlpha = inSight ? 1 : FADED
    g.strokeStyle = find.holds === 'boost' ? BOOST_COLOR : MARK
    g.lineWidth = 1.5
    g.setLineDash([4, 6])
    oval(g, x, y, reach)
    g.stroke()
    g.setLineDash([])
    shadow(g, x, footOf(find), half(find) * 1.1)
    paint(g, find, x, footOf(find), now)
    g.restore()
    if (!grab) continue
    const share = Math.min(1, ((view.tick - grab.since) * TICK + Math.min(0.15, (now - viewAt) / 1000)) / (ticks(FINDS.grab) * TICK))
    g.strokeStyle = '#0b1114'
    g.lineWidth = 9
    oval(g, x, y, reach + 7)
    g.stroke()
    g.strokeStyle = sideLook(grab.team).color
    g.lineWidth = 6
    oval(g, x, y, reach + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * share)
    g.stroke()
  }
  const { bigFind, tick } = view
  if (!bigFind) return
  g.save()
  g.strokeStyle = MARK
  g.lineWidth = 3
  g.setLineDash([10, 8])
  g.lineDashOffset = -now / 60
  oval(g, bigFind.x, bigFind.y, map.tile * 1.4)
  g.stroke()
  g.restore()
  label(g, `${Math.max(0, Math.ceil((bigFind.landsAt - tick) / TICKS_PER_SECOND))}`, bigFind.x, bigFind.y * SLANT + 6, MARK)
}

export function drawFindsOnMinimap(g: G, { view }: Known, scale: number, now: number): void {
  for (const { x, y, holds, big, inSight } of view.finds) {
    const [at, on, size] = [x * scale, y * scale, big ? 5 : 3.5]
    g.globalAlpha = inSight ? 1 : 0.8
    if (holds === 'boost') {
      dot(g, at, on, size + 1.5, WOOD.ink)
      dot(g, at, on, size, BOOST_COLOR)
    } else {
      g.fillStyle = WOOD.ink
      g.fillRect(at - size - 1.5, on - size - 1.5, size * 2 + 3, size * 2 + 3)
      g.fillStyle = MARK
      g.fillRect(at - size, on - size, size * 2, size * 2)
      stroke(g, [[at - size, on], [at + size, on]], 1, WOOD.edge)
    }
    g.globalAlpha = 1
  }
  if (!view.bigFind) return
  g.strokeStyle = MARK
  g.lineWidth = 2
  g.beginPath()
  g.arc(view.bigFind.x * scale, view.bigFind.y * scale, 4 + ((now / 120) % 7), 0, Math.PI * 2)
  g.stroke()
}

const pictures = new Map<FindHolds, string>()
/** For a panel. */
export function findPicture(holds: FindHolds): HTMLElement {
  let made = pictures.get(holds)
  if (!made) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 64
    paint(canvas.getContext('2d')!, { holds, big: false }, 32, holds === 'boost' ? 58 : 60, 0, holds === 'boost' ? 18 : 26)
    pictures.set(holds, (made = canvas.toDataURL()))
  }
  const img = el('img') as HTMLImageElement
  img.src = made
  img.alt = ''
  return img
}

export const findName = ({ holds, count }: Pick<SeenFind, 'holds' | 'count'>): string => (holds === 'boost' ? 'Boost' : `${count} ${ITEM_NAMES[holds]}`)

export function findLines(holds: FindHolds): HTMLElement[] {
  const { heals, faster, lasts } = FINDS.boost
  return holds === 'boost'
    ? [el('span', '', `Heals ${Math.round(heals * 100)}% of your health, and ${Math.round((faster - 1) * 100)}% faster for ${lasts}s`)]
    : [el('span', '', 'Goes straight to Team storage')]
}

export const findSays = (find: SeenFind, { me }: Known): Child[] => [
  ...findLines(find.holds), !find.inSight && el('span', '', 'As last seen'),
  takesFinds(me.role) ? doing(`Stand still on it for ${FINDS.grab}s with your Champion`) : el('span', '', 'Only your Hero can take it'),
]

/** The one under the mouse, and the square it takes up on the screen. */
export function findUnder({ view }: Known, camera: Camera, mouse: Point): { find: SeenFind; left: number; top: number; size: number } | null {
  let found: ReturnType<typeof findUnder> = null
  for (const find of view.finds) {
    const { x, y } = toScreen(camera, { x: find.x, y: (footOf(find) - half(find)) / SLANT })
    const wide = Math.max(14, half(find) * 1.15 * camera.zoom)
    if (Math.abs(mouse.x - x) <= wide && Math.abs(mouse.y - y) <= wide) found = { find, left: x - wide, top: y - wide, size: wide * 2 }
  }
  return found
}

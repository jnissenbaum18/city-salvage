// The flags where Camps were cleared for good, on the map and on the minimap. Yours is whole and the enemy's has a notch, so that they're told
// apart without color, and a crossing's stands taller, on stones. A ring fills up as one is taken.

import { distance, ticks, type Point } from '../sim/basics.ts'
import { FLAGS } from '../sim/content/camps.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { Known } from '../sim/shared/known.ts'
import type { SeenFlag, View } from '../sim/view.ts'
import { toScreen, type Camera } from './camera.ts'
import { el, type Child } from './dom.ts'
import { SLANT, sideLook } from './look.ts'
import { dot, polygon, shadow, type G } from './paint.ts'
import { doing } from './tips.ts'

const INK = '#12161c'
const POLE = '#b9a98a'
const NOBODY = '#8f98a3'
/** As last seen, out of sight. */
const FADED = 0.55
const CHOOSE = '#d7f4ff'

const colorOf = (owner: SeenFlag['owner']): string => (owner === null ? NOBODY : sideLook(owner).color)
const tallOf = (big: boolean): number => (big ? 96 : 64)

/** From the pole's top to the right. */
function cloth(g: G, x: number, y: number, wide: number, high: number, notched: boolean, color: string): void {
  g.fillStyle = color
  polygon(g, [[x, y], [x + wide, y], ...(notched ? [[x + wide * 0.62, y + high / 2] as [number, number]] : []), [x + wide, y + high], [x, y + high]])
}

function flag(g: G, { big, owner }: Pick<SeenFlag, 'big' | 'owner'>, ours: boolean, x: number, foot: number, sway: number): void {
  const tall = tallOf(big)
  const [wide, high] = big ? [46, 30] : [32, 21]
  if (big) for (const [dx, size] of [[-11, 8], [10, 9], [0, 10]] as const) {
    dot(g, x + dx, foot, size + 2, INK)
    dot(g, x + dx, foot - 1, size, '#6f7680')
  }
  g.fillStyle = INK
  g.fillRect(x - 4, foot - tall - 4, 8, tall + 4)
  g.fillStyle = POLE
  g.fillRect(x - 2, foot - tall - 2, 4, tall + 2)
  const notched = owner !== null && !ours
  cloth(g, x + 1, foot - tall - 2, wide + 4 + sway, high + 4, notched, INK)
  cloth(g, x + 3, foot - tall, wide + sway, high, notched, colorOf(owner))
}

const oval = (g: G, { x, y }: Point, radius: number, from = 0, to = Math.PI * 2): void => {
  g.beginPath()
  g.ellipse(x, y * SLANT, radius, radius * SLANT, 0, from, to)
  g.stroke()
}

/** Those its Hero may recall to instead, while it's recalling. */
export function recallFlags({ view, champion }: Known): SeenFlag[] {
  return champion?.recalling == null ? [] : (view.flags ?? []).filter(({ big, owner, taking }) => big && owner === view.you.team && !taking)
}

/** The one that's clicked, this near it. */
export function flagToRecall(known: Known, at: Point, within: number): SeenFlag | null {
  const near = recallFlags(known).filter((it) => distance(it, at) <= within)
  return near.length ? near.reduce((best, it) => (distance(it, at) < distance(best, at) ? it : best)) : null
}

export function drawFlags(g: G, known: Known, now: number): void {
  const { view } = known
  const choices = recallFlags(known)
  for (const it of view.flags ?? []) {
    const { x, y, inSight, owner, taking, big } = it
    g.save()
    g.globalAlpha = inSight ? 1 : FADED
    g.strokeStyle = colorOf(owner)
    g.lineWidth = 2
    g.setLineDash([5, 8])
    oval(g, it, FLAGS.reach)
    g.setLineDash([])
    shadow(g, x, y * SLANT, big ? 20 : 11)
    flag(g, it, owner === view.you.team, x, y * SLANT, inSight ? Math.sin(now / 420 + x) * 3 : 0)
    g.restore()
    if (choices.includes(it)) {
      g.strokeStyle = CHOOSE
      g.lineWidth = view.you.recallTo === it.tile ? 7 : 3 + Math.sin(now / 160)
      oval(g, it, FLAGS.reach * 0.5)
    }
    if (!taking) continue
    g.strokeStyle = '#0b1114'
    g.lineWidth = 11
    oval(g, it, FLAGS.reach)
    g.strokeStyle = sideLook(taking.team).color
    g.lineWidth = 7
    oval(g, it, FLAGS.reach, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, taking.done / ticks(FLAGS.takes)))
  }
}

export function drawFlagsOnMinimap(g: G, known: Known, scale: number, now: number): void {
  const { view } = known
  const choices = recallFlags(known)
  for (const it of view.flags ?? []) {
    const [x, y, size] = [it.x * scale, it.y * scale, it.big ? 7 : 5]
    g.globalAlpha = it.inSight ? 1 : 0.75
    g.fillStyle = INK
    g.fillRect(x - 2, y - size * 1.6 - 1, 3, size * 1.6 + 2)
    cloth(g, x - 1, y - size * 1.6 - 1.5, size * 1.5 + 3, size + 3, false, INK)
    g.fillStyle = '#e9e2d0'
    g.fillRect(x - 1, y - size * 1.6, 1.5, size * 1.6)
    cloth(g, x + 0.5, y - size * 1.6, size * 1.5, size, it.owner !== null && it.owner !== view.you.team, colorOf(it.owner))
    g.globalAlpha = 1
    if (!it.taking && !choices.includes(it)) continue
    g.strokeStyle = it.taking ? sideLook(it.taking.team).color : CHOOSE
    g.lineWidth = view.you.recallTo === it.tile ? 3 : 2
    g.beginPath()
    g.arc(x, y - size / 2, size + (it.taking ? (now / 110) % 7 : 3), 0, Math.PI * 2)
    g.stroke()
  }
}

/** One went up, or changed hands. `part` goes from 0 to 1. */
export function drawFlagEvent(g: G, { what, at, team }: Extract<View['events'][number], { type: 'flag' }>, part: number): void {
  if (what === 'taking') return
  g.save()
  g.globalAlpha = 1 - part
  g.strokeStyle = sideLook(team).color
  g.lineWidth = 8 * (1 - part) + 1
  oval(g, at, FLAGS.reach * (0.3 + 0.9 * part))
  g.restore()
}

export const flagName = ({ big }: Pick<SeenFlag, 'big'>): string => (big ? 'Crossing' : 'Camp')

export function flagSays({ big, owner, inSight }: SeenFlag, { view, me }: Known): Child[] {
  const ours = owner === view.you.team
  return [
    el('span', ours ? 'has' : 'plain', ours ? 'Your Team’s: you see round it' : owner === null ? 'Nobody’s' : 'The enemy’s'),
    !ours && doing(`Stand here for ${FLAGS.takes}s with a Champion or army, and none of theirs, to take it`),
    ours && big && me.role === 'hero' && doing(`Recall here: B, then click it within ${TUNING.champion.recall.lasts}s`),
    !inSight && el('span', '', 'As last seen'),
  ]
}

/** The one under the mouse, and the square it takes up on the screen. */
export function flagUnder({ view }: Known, camera: Camera, mouse: Point): { flag: SeenFlag; left: number; top: number; size: number } | null {
  let found: ReturnType<typeof flagUnder> = null
  for (const it of view.flags ?? []) {
    const half = (tallOf(it.big) / 2) * camera.zoom
    const foot = toScreen(camera, it)
    const middle = { x: foot.x + half * 0.5, y: foot.y - half }
    if (Math.abs(mouse.x - middle.x) <= half && Math.abs(mouse.y - middle.y) <= half * 1.1) found = { flag: it, left: middle.x - half, top: middle.y - half, size: half * 2 }
  }
  return found
}

const pictures = new Map<string, string>()
/** For a panel. */
export function flagPicture(it: SeenFlag, ours: boolean): HTMLElement {
  const key = `${it.big} ${it.owner}`
  let made = pictures.get(key)
  if (!made) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 72
    const g = canvas.getContext('2d')!
    g.scale(it.big ? 0.66 : 0.95, it.big ? 0.66 : 0.95)
    flag(g, it, ours, it.big ? 34 : 20, it.big ? 100 : 71, 0)
    pictures.set(key, (made = canvas.toDataURL()))
  }
  const img = el('img') as HTMLImageElement
  img.src = made
  img.alt = ''
  return img
}

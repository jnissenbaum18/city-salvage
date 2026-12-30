// Shows the Orders you give with the mouse, in the way that's picked in the Menu.

import type { EntityId, Point } from '../../sim/basics.ts'
import type { Known } from '../../sim/shared/known.ts'
import type { Mark, Meaning } from '../controls.ts'
import type { Motion } from '../motion.ts'
import type { G } from '../paint.ts'
import type { Noise } from '../sound.ts'
import { arrows } from './arrows.ts'
import { brackets } from './brackets.ts'
import { footprint } from './footprint.ts'
import { quiet } from './quiet.ts'
import { colorOf, drawNo, placeOf, type Look, type OrderStyle } from './style.ts'
import { threadStyle } from './thread.ts'
import { today } from './today.ts'

/** By the number in the Menu. */
export const ORDER_STYLES: readonly OrderStyle[] = [today, arrows, quiet, threadStyle, footprint, brackets]

/** ?orders=3, or null. */
export function askedFor(search: string): number | null {
  const asked = new URLSearchParams(search).get('orders')
  return asked !== null && /^\d$/.test(asked) && Number(asked) < ORDER_STYLES.length ? Number(asked) : null
}

/** Clicking fast leaves this many at most. */
const MOST = 4
const LEAN_MS = 260
const BLIP_MS = 700
const FLASH_MS = 240
/** About as long as the server takes to answer. */
const ASKING_MS = 200

/** What a frame has to hand. */
type Around = { known: Known; motion: Motion; camera: { zoom: number }; now: number }
/** How far through its lean one is, 0 to 1 and back, and which way. */
export type Nod = { amount: number; angle: number }

export function createOrderMarks(chosen: () => number, play: (noises: readonly Noise[]) => void) {
  let live: Mark[] = []
  let latest: Mark | null = null
  let hovered: Meaning | null = null

  const style = (): OrderStyle => ORDER_STYLES[chosen()] ?? today
  const lookAt = (g: G, { known, motion, camera, now }: Around): Look => ({ g, now, zoom: camera.zoom, known, motion })
  // a press can be later than the start of the frame that shows it
  const ageOf = (mark: Mark, now: number): number => Math.max(0, now - mark.since)
  function each(g: G, around: Around, part: 'under' | 'ground' | 'above'): void {
    const look = lookAt(g, around)
    for (const mark of live) style()[part]?.(look, mark, ageOf(mark, around.now))
  }

  return {
    style,
    clear(): void {
      live = []
      latest = null
      hovered = null
    },
    /** Each frame: the latest Order given, and what one here would mean. `line` is while one is being drawn. */
    notice(mark: Mark | null, meaning: Meaning | null, now: number, line = false): void {
      hovered = meaning
      if (mark && mark !== latest) {
        const { hold } = style()
        if (!mark.held && !mark.after) play(style().noise(mark))
        // one that follows the pointer is a single mark, moved
        if ((mark.held || mark.after) && hold?.shown === 'follows') live = live.filter((it) => !it.held && it !== latest)
        if (!(mark.held || mark.after) || (hold?.shown === 'follows') || (hold?.shown === 'again' && mark.held)) live.push(mark)
        latest = mark
      }
      live = line && style().places ? [] : live.filter((it) => ageOf(it, now) < style().lasts).slice(-MOST)
    },
    under(g: G, around: Around): void {
      const { destination } = around.known.view.you
      if (destination && chosen() === 0) style().destination?.(lookAt(g, around), destination)
      each(g, around, 'under')
    },
    ground(g: G, around: Around): void {
      const look = lookAt(g, around)
      const { destination } = around.known.view.you
      // what's just been asked for shows the place itself, and the server still says the one before
      const asking = latest && (latest.held || ageOf(latest, around.now) < ASKING_MS)
      if (destination && !asking && chosen() !== 0) style().destination?.(look, destination)
      if (hovered && !live.some(({ target }) => target && target.id === hovered?.target?.id)) style().hover?.(look, hovered)
      each(g, around, 'ground')
    },
    above(g: G, around: Around): void {
      each(g, around, 'above')
      if (chosen() !== 0) for (const mark of live) if (!mark.held) drawNo(lookAt(g, around), mark, ageOf(mark, around.now))
    },
    /** How brightly a body that was just picked out to attack is lit, 0 to 1. */
    flash(id: EntityId, now: number): number {
      if (!latest || latest.cant || latest.kind !== 'attack' || latest.target?.id !== id || !style().flashes) return 0
      return Math.max(0, 1 - ageOf(latest, now) / FLASH_MS)
    },
    /** Whoever was sent turns and leans at once. It doesn't move: where it is stays the server's to say. */
    nod(id: EntityId, from: Point, { known, motion, now }: Omit<Around, 'camera'>): Nod | null {
      if (!latest || latest.held || latest.after || latest.cant || !style().leans || !latest.goes.includes(id)) return null
      const age = ageOf(latest, now)
      if (age >= LEAN_MS) return null
      const to = placeOf({ g: null as never, now, zoom: 1, known, motion }, latest)
      if (Math.hypot(to.x - from.x, to.y - from.y) < 4) return null
      return { amount: Math.sin(Math.PI * Math.min(1, (age + 16) / LEAN_MS) ** 0.6), angle: Math.atan2(to.y - from.y, to.x - from.x) }
    },
    /** On the minimap, where an Order given there would otherwise go unanswered. */
    minimap(g: G, scale: number, now: number): void {
      if (chosen() === 0 || !latest || latest.held || ageOf(latest, now) > BLIP_MS) return
      const { x, y } = latest.at
      const fight = latest.kind === 'attack' || latest.kind === 'attackMove'
      g.save()
      g.translate(x * scale, y * scale)
      if (!fight) g.rotate(Math.PI / 4)
      g.beginPath()
      if (fight) {
        g.moveTo(-4, -4)
        g.lineTo(4, 4)
        g.moveTo(4, -4)
        g.lineTo(-4, 4)
      } else g.rect(-3, -3, 6, 6)
      g.strokeStyle = colorOf(latest)
      g.lineWidth = 2
      g.stroke()
      g.restore()
    },
  }
}

export type OrderMarks = ReturnType<typeof createOrderMarks>

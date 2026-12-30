// What an answer to a right-click is made of. Peter picks one of the five in this folder, and the others are deleted.
// Everything here is only shown in this browser: the server decides what happens.

import type { EntityId, Point } from '../../sim/basics.ts'
import { bodyOf, kindOf, type BodyKind } from '../../sim/content/kinds.ts'
import type { Known } from '../../sim/shared/known.ts'
import type { Mark, Meaning } from '../controls.ts'
import { SLANT } from '../look.ts'
import type { Motion } from '../motion.ts'
import type { G } from '../paint.ts'
import type { Noise } from '../sound.ts'

export type Look = { g: G; now: number; zoom: number; known: Known; motion: Motion }

export type OrderStyle = {
  /** For the picker's tooltip. */
  name: string
  /** How long a mark is drawn, in ms. */
  lasts: number
  /** Below the buildings. Only today's needs it. */
  under?(look: Look, mark: Mark, age: number): void
  /** On the ground, over Belts and under whatever stands. */
  ground?(look: Look, mark: Mark, age: number): void
  /** Over everything. */
  above?(look: Look, mark: Mark, age: number): void
  /** Where your Champion is walking to, until it gets there. */
  destination?(look: Look, at: Point): void
  /** Before any press: what one here would mean. */
  hover?(look: Look, meaning: Meaning): void
  /** A CSS cursor. Null is over nothing of the map's, or while aiming. */
  cursor(meaning: Meaning | null): string
  noise(mark: Mark): readonly Noise[]
  /** Holding the button down, with one Unit: sent again every so often, or once on letting go. */
  hold: Hold | null
  /** Whoever was sent turns and leans that way at once, before the server answers. */
  leans: boolean
  /** It shows where everyone will stand, which a line being drawn shows too, and by then in other places. */
  places?: boolean
  /** A body that's attacked lights up for a moment. */
  flashes?: boolean
}
/** `shown`: a new mark each time, one that follows the pointer, or none. */
export type Hold = { every: number | 'release'; shown: 'again' | 'follows' | 'none' }

export const COLOR = { move: '#a8ffc6', attackMove: '#ffb35c', attack: '#ff6b5c', act: '#ffd766', cant: '#d3d8e0' } as const
export const colorOf = ({ kind, cant }: Pick<Mark, 'kind' | 'cant'>): string => (cant ? COLOR.cant : COLOR[kind])
const INK = 'rgba(10,14,22,.75)'

/** Fast at first and settling: 0 to 1 over so many ms. */
export const settle = (age: number, over: number): number => 1 - (1 - Math.min(1, Math.max(0, age) / over)) ** 3
/** 1, then down to 0 between these. */
export const fade = (age: number, from: number, to: number): number => 1 - Math.min(1, Math.max(0, (age - from) / (to - from)))

/** Where it is now: a target may be walking. */
export function placeOf({ motion, known, now }: Look, { target, at }: Pick<Mark, 'target' | 'at'>): Point {
  if (!target) return at
  const seen = target.id === null ? undefined : known.byId.get(target.id)
  return seen ? motion.position(seen, now) : target
}

/** Those who were sent, where they are drawn. */
export function senders({ known, motion, now }: Look, goes: readonly EntityId[]): { at: Point; radius: number }[] {
  return goes.flatMap((id) => {
    const seen = known.byId.get(id)
    return seen && kindOf(seen.kind).shape === 'body' ? [{ at: motion.position(seen, now), radius: bodyOf(seen.kind as BodyKind).radius }] : []
  })
}

/** The size marks are drawn at, so that they're neither lost nor huge when zoomed. */
export const sizeAt = (zoom: number): number => Math.min(1.9, Math.max(0.75, 1 / zoom))

/** Paints lying flat on the ground at a point. `size` is 1 for what has to fit something on the map. */
export function flat({ g }: Look, at: Point, alpha: number, size: number, paint: (g: G) => void): void {
  if (alpha <= 0) return
  g.save()
  g.translate(at.x, at.y * SLANT)
  g.scale(size, size * SLANT)
  g.globalAlpha = alpha
  g.lineCap = 'round'
  g.lineJoin = 'round'
  paint(g)
  g.restore()
}

/** A line with a dark edge, which reads on grass, dirt and fog alike. */
export function edged(g: G, color: string, width: number): void {
  g.strokeStyle = INK
  g.lineWidth = width + 2.5
  g.stroke()
  g.strokeStyle = color
  g.lineWidth = width
  g.stroke()
}

export function circle(g: G, radius: number): void {
  g.beginPath()
  g.arc(0, 0, radius, 0, Math.PI * 2)
}

export function cross(g: G, reach: number): void {
  g.beginPath()
  g.moveTo(-reach, -reach)
  g.lineTo(reach, reach)
  g.moveTo(reach, -reach)
  g.lineTo(-reach, reach)
}

/** Whether nobody can stand where it was clicked, so that they'll go beside it. */
export const beside = ({ at, clicked, target, cant }: Mark): boolean => !target && !cant && Math.hypot(at.x - clicked.x, at.y - clicked.y) > 16

/** Nobody goes, or not as far as there. The same small cross in every option. */
export function drawNo(look: Look, mark: Mark, age: number): void {
  if (!mark.cant && !beside(mark)) return
  flat(look, mark.clicked, fade(age, 200, 400), sizeAt(look.zoom), (g) => {
    cross(g, 6 + 3 * (1 - settle(age, 120)))
    edged(g, COLOR.cant, 2.5)
  })
}

/** The four corners of a square. */
export function corners(g: G, half: number, arm: number): void {
  g.beginPath()
  for (const x of [-1, 1]) for (const y of [-1, 1]) {
    g.moveTo(x * (half - arm), y * half)
    g.lineTo(x * half, y * half)
    g.lineTo(x * half, y * (half - arm))
  }
}

export const NO: readonly Noise[] = [{ pitch: 170, seconds: 0.09, wave: 'triangle', loud: 0.05, to: 120 }]

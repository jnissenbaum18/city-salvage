// Relics on the map, on the minimap, over whoever carries the strong one, and in the Shop. The weak one is a slim shard and the strong
// one a big star in a ring, so that they're told apart without color.

import { TICK, ticks } from '../sim/basics.ts'
import { RELIC_NAMES, RELICS, type RelicKind } from '../sim/content/relics.ts'
import { SHOP, TIERS } from '../sim/content/gear.ts'
import type { Known } from '../sim/shared/known.ts'
import type { SeenRelic } from '../sim/view.ts'
import { toScreen, type Camera } from './camera.ts'
import { el } from './dom.ts'
import { gearLines } from './gear-pictures.ts'
import { SLANT, sideLook } from './look.ts'
import { polygon, shadow, type G } from './paint.ts'
import { SIGNS, signOf, type Sign } from './talent-icons.ts'
import { doing, tipped } from './tips.ts'

export const RELIC_COLOR = '#5ff0df'
const INK = '#06201e'
const RELIC_SIGNS: Readonly<Record<RelicKind, Sign>> = { weak: 'shard', strong: 'relic' }
/** Half as wide as its picture, on the map. */
const SIZE: Readonly<Record<RelicKind, number>> = { weak: 15, strong: 27 }
const UP: Readonly<Record<RelicKind, number>> = { weak: 30, strong: 40 }
/** So much higher while somebody stands on it, clear of their name. */
const OVER_NAME = 52
/** As last seen, out of sight. */
const FADED = 0.55

let shapes: Record<RelicKind, Path2D> | null = null

/** Its picture round a point, with a dark edge so that it shows on any ground. */
function paint(g: G, kind: RelicKind, x: number, y: number, half: number): void {
  shapes ??= { weak: new Path2D(SIGNS.shard), strong: new Path2D(SIGNS.relic) }
  g.save()
  g.translate(x - half, y - half)
  g.scale(half / 12, half / 12)
  g.lineJoin = 'round'
  g.strokeStyle = INK
  g.lineWidth = 4
  g.stroke(shapes[kind])
  g.fillStyle = RELIC_COLOR
  g.fill(shapes[kind], 'evenodd')
  g.restore()
}

export function relicPicture(kind: RelicKind): SVGElement {
  const made = signOf(RELIC_SIGNS[kind])
  made.style.fill = RELIC_COLOR
  return made
}

const oval = (g: G, x: number, y: number, radius: number, from = 0, to = Math.PI * 2): void => {
  g.beginPath()
  g.ellipse(x, y * SLANT, radius, radius * SLANT, 0, from, to)
}

/** On the ground under everyone: where to stand, and how long whoever stands there still has to. */
export function drawRelicSpots(g: G, { view, champion }: Known, viewAt: number, now: number): void {
  for (const { x, y, guarded, inSight, grab } of view.relics) {
    if (guarded) continue
    const { reach } = RELICS
    g.save()
    g.globalAlpha = inSight ? 1 : FADED
    g.fillStyle = 'rgba(6,20,22,.5)'
    oval(g, x, y, reach)
    g.fill()
    // red when it's you, and you have no place for it
    const full = champion !== null && inSight && Math.hypot(champion.x - x, champion.y - y) <= reach && view.you.gear.length + view.you.relics >= SHOP.holds
    g.strokeStyle = full ? '#ff6b5c' : RELIC_COLOR
    g.lineWidth = 2
    g.setLineDash([7, 5])
    oval(g, x, y, reach)
    g.stroke()
    g.restore()
    if (!grab) continue
    const share = Math.min(1, ((view.tick - grab.since) * TICK + Math.min(0.15, (now - viewAt) / 1000)) / (ticks(RELICS.grab) * TICK))
    g.strokeStyle = '#0b1114'
    g.lineWidth = 9
    oval(g, x, y, reach + 7)
    g.stroke()
    g.strokeStyle = sideLook(grab.team).color
    g.lineWidth = 6
    oval(g, x, y, reach + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * share)
    g.stroke()
  }
}

/** Where its picture is, in the map's own pixels as drawn. It floats, so that monsters round it don't hide it. */
const floats = ({ kind, x, y, grab }: SeenRelic, now: number): { x: number; y: number } => ({ x, y: y * SLANT - UP[kind] - (grab ? OVER_NAME : 0) + Math.sin(now / 500) * 3 })

export function drawRelics(g: G, { view }: Known, now: number): void {
  for (const relic of view.relics) {
    const { kind, x, y, inSight } = relic
    g.globalAlpha = inSight ? 1 : FADED
    shadow(g, x, y * SLANT, SIZE[kind] * 0.6)
    const at = floats(relic, now)
    paint(g, kind, at.x, at.y, SIZE[kind])
    g.globalAlpha = 1
  }
}

/** Over whoever carries it, for everyone who sees them. `y` is above their name. */
export function drawCarriedRelic(g: G, x: number, y: number): void {
  paint(g, 'strong', x, y - 14, 15)
  g.fillStyle = RELIC_COLOR
  polygon(g, [[x - 5, y + 2], [x + 5, y + 2], [x, y + 7]])
}

export function drawRelicsOnMinimap(g: G, { view }: Known, scale: number): void {
  for (const { kind, x, y, inSight } of view.relics) {
    g.globalAlpha = inSight ? 1 : 0.8
    paint(g, kind, x * scale, y * scale, kind === 'strong' ? 11 : 8)
    g.globalAlpha = 1
  }
  for (const { relics, x, y } of view.entities) if (relics) paint(g, 'strong', x * scale, y * scale, 9)
}

const steel = (): number => TIERS.top.goods.steel

/** What it does, and what to do about it. */
export function relicLines(kind: RelicKind): HTMLElement[] {
  return kind === 'weak' ? gearLines('weakRelic') : [el('span', '', `In your Core, top Gear needs no steel (${steel()} each), for every Champion on your Team`)]
}

const howTo = ({ kind, guarded }: SeenRelic): string =>
  guarded ? 'Clear its Camp, then stand still on it' : `Stand still on it for ${RELICS.grab}s${kind === 'strong' ? ', and carry it to your Core' : ''}`

/** One you carry, in a place among your Gear. */
export function carriedTile(make: (picture: SVGElement) => HTMLElement): HTMLElement {
  return tipped(make(relicPicture('strong')), RELIC_NAMES.strong, () => [...relicLines('strong'), doing('Bring it to your Core. You drop it if you fall')])
}

/** The Core's place for it, in the Shop: dark until it's there. */
export function coreRelic(has: boolean): HTMLElement {
  const made = el('span', `relic ${has ? 'has' : ''}`)
  made.append(relicPicture('strong'))
  return tipped(made, has ? 'The strong Relic is in your Core' : 'No strong Relic in your Core', () =>
    has ? [el('span', '', `Top Gear needs no steel (${steel()} each)`)] : [...relicLines('strong'), doing('It comes to the middle when the big monster first falls')])
}

/**
 * A tooltip for one on the map, which is no element of its own: an unseen one goes where it is, and is told that the mouse is over it.
 * It never takes a click.
 */
export function createRelicTips(canvas: HTMLCanvasElement, camera: Camera) {
  const spot = el('div', 'relic-spot')
  document.body.append(spot)
  let mouse: { x: number; y: number } | null = null
  let shown: string | null = null
  addEventListener('mousemove', (event) => { mouse = event.target === canvas ? { x: event.clientX, y: event.clientY } : null })

  const tell = (on: Element): void => { on.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })) }

  return (known: Known, now: number): void => {
    let found: SeenRelic | null = null
    let place = { left: 0, top: 0, half: 0 }
    for (const relic of mouse ? known.view.relics : []) {
      const at = floats(relic, now)
      const { x, y } = toScreen(camera, { x: at.x, y: at.y / SLANT })
      const half = Math.max(14, SIZE[relic.kind] * camera.zoom)
      if (Math.abs(mouse!.x - x) > half || Math.abs(mouse!.y - y) > half) continue
      found = relic
      place = { left: x - half, top: y - half, half }
    }
    const next = found && `${found.id} ${found.guarded} ${found.inSight}`
    if (next === shown) return
    const was = shown
    shown = next
    if (!found) {
      // over something else by now, that has said so itself
      if (was && mouse) tell(canvas)
      return
    }
    const relic = found
    Object.assign(spot.style, { left: `${place.left}px`, top: `${place.top}px`, width: `${place.half * 2}px`, height: `${place.half * 2}px` })
    tipped(spot, RELIC_NAMES[relic.kind], () => [...relicLines(relic.kind), !relic.inSight && el('span', '', 'As last seen'), doing(howTo(relic))])
    tell(spot)
  }
}

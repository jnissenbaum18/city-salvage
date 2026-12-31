// Relics on the map in their chests (chest-shape.ts), on the minimap, over whoever carries the strong one, and in the Shop. The weak
// one's sign is a slim shard and the strong one's a big star in a ring, so that they're told apart without color.

import { TICK, ticks, type Point } from '../sim/basics.ts'
import { RELIC_NAMES, RELICS, type RelicKind } from '../sim/content/relics.ts'
import { TIERS } from '../sim/content/gear.ts'
import type { Known } from '../sim/shared/known.ts'
import type { SeenRelic, View } from '../sim/view.ts'
import { toScreen, type Camera } from './camera.ts'
import { CHEST, chestTall, drawChest, drawOpened, drawSign, RELIC_COLOR } from './chest-shape.ts'
import { el, type Child } from './dom.ts'
import { gearLines } from './gear-pictures.ts'
import { SLANT, sideLook } from './look.ts'
import { polygon, shadow, type G } from './paint.ts'
import { signOf, type Sign } from './talent-icons.ts'
import { doing, tipped } from './tips.ts'

export { RELIC_COLOR }
const RELIC_SIGNS: Readonly<Record<RelicKind, Sign>> = { weak: 'shard', strong: 'relic' }
/** As last seen, out of sight. */
const FADED = 0.55

export function relicPicture(kind: RelicKind): SVGElement {
  const made = signOf(RELIC_SIGNS[kind])
  made.style.fill = RELIC_COLOR
  return made
}

const footOf = ({ kind, y }: Pick<SeenRelic, 'kind' | 'y'>): number => y * SLANT + CHEST[kind] * 0.5

/** How much of the opening is done, 0 to 1. Between two Views it goes on by itself. */
const shareOf = (since: number, tick: number, viewAt: number, now: number): number =>
  Math.min(1, ((tick - since) * TICK + Math.min(0.15, (now - viewAt) / 1000)) / (ticks(RELICS.opens) * TICK))

/** The chests stand on the ground, so everyone is drawn over them. */
export function drawChests(g: G, { view }: Known, viewAt: number, now: number): void {
  for (const relic of view.relics) {
    const { kind, x, inSight, opening } = relic
    const size = CHEST[kind]
    g.save()
    g.globalAlpha = inSight ? 1 : FADED
    shadow(g, x, footOf(relic), size * 1.1)
    drawChest(g, kind, x, footOf(relic), size, now, opening ? 0.1 + 0.4 * shareOf(opening.since, view.tick, viewAt, now) : 0)
    g.restore()
  }
}

/** Over everyone: how far an opening is, for all who see it, and the Relic's sign while monsters stand round its chest. */
export function drawChestMarks(g: G, { view }: Known, viewAt: number, now: number): void {
  for (const relic of view.relics) {
    const { kind, x, guarded, inSight, opening } = relic
    const top = footOf(relic) - chestTall(CHEST[kind])
    if (guarded) {
      g.globalAlpha = inSight ? 1 : FADED
      drawSign(g, kind, x, top - 16 + Math.sin(now / 500) * 3, 12)
      g.globalAlpha = 1
    }
    if (!opening) continue
    const { x: left, y, wide, tall } = barOver(kind, x, top)
    g.fillStyle = '#0b1114'
    g.fillRect(left - 3, y - 3, wide + 6, tall + 6)
    g.fillStyle = '#2a343b'
    g.fillRect(left, y, wide, tall)
    g.fillStyle = sideLook(opening.team).color
    g.fillRect(left, y, wide * shareOf(opening.since, view.tick, viewAt, now), tall)
  }
}

const barOver = (kind: RelicKind, x: number, top: number): { x: number; y: number; wide: number; tall: number } => {
  const wide = CHEST[kind] * 3
  return { x: x - wide / 2, y: top - 62, wide, tall: 8 }
}

/** What happened to one, for a moment. `part` goes from 0 to 1. */
export function drawChestEvent(g: G, { what, kind, at }: Extract<View['events'][number], { type: 'relic' }>, now: number, part: number): void {
  const foot = footOf({ kind, y: at.y })
  if (what === 'opened') drawOpened(g, kind, at.x, foot, now, part)
  if (what === 'cancelled') {
    // the bar in two, red, falling apart
    const { x, y, wide, tall } = barOver(kind, at.x, foot - chestTall(CHEST[kind]))
    g.save()
    g.globalAlpha = 1 - part
    for (const side of [-1, 1]) {
      g.save()
      g.translate(x + wide / 2 + side * (wide / 4 + 3 + part * 12), y + tall / 2 + part * 16)
      g.rotate(side * (0.12 + part * 0.5))
      g.fillStyle = '#0b1114'
      g.fillRect(-wide / 4 - 2, -tall / 2 - 3, wide / 2 + 4, tall + 6)
      g.fillStyle = '#ff6b5c'
      g.fillRect(-wide / 4, -tall / 2, wide / 2, tall)
      g.restore()
    }
    g.restore()
    return
  }
  g.strokeStyle = `rgba(95,240,223,${1 - part})`
  g.lineWidth = 7 * (1 - part) + 1
  const radius = (kind === 'strong' ? 110 : 55) * (0.3 + 0.7 * part)
  g.beginPath()
  g.ellipse(at.x, at.y * SLANT, radius, radius * SLANT, 0, 0, Math.PI * 2)
  g.stroke()
}

/** Over whoever carries it, for everyone who sees them. `y` is above their name. */
export function drawCarriedRelic(g: G, x: number, y: number): void {
  drawSign(g, 'strong', x, y - 14, 15)
  g.fillStyle = RELIC_COLOR
  polygon(g, [[x - 5, y + 2], [x + 5, y + 2], [x, y + 7]])
}

export function drawRelicsOnMinimap(g: G, { view }: Known, scale: number): void {
  for (const { kind, x, y, inSight } of view.relics) {
    g.globalAlpha = inSight ? 1 : 0.8
    drawSign(g, kind, x * scale, y * scale, kind === 'strong' ? 11 : 8)
    g.globalAlpha = 1
  }
  for (const { relics, x, y } of view.entities) if (relics) drawSign(g, 'strong', x * scale, y * scale, 9)
}

const steel = (): number => TIERS.top.goods.steel

/** What it does, and what to do about it. */
export function relicLines(kind: RelicKind): HTMLElement[] {
  return kind === 'weak' ? gearLines('weakRelic') : [el('span', '', `In your Core, top Gear needs no steel (${steel()} each), for every Champion on your Team`)]
}

const howTo = ({ guarded }: SeenRelic): string =>
  guarded ? 'Clear its Camp, then right-click it' : `Right-click to open it: ${RELICS.opens}s, and any harm cancels it`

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

/** The one under the mouse, and the square its chest takes up on the screen. */
export function relicUnder(known: Known, camera: Camera, mouse: Point): { relic: SeenRelic; left: number; top: number; size: number } | null {
  let found: ReturnType<typeof relicUnder> = null
  for (const relic of known.view.relics) {
    const wide = CHEST[relic.kind]
    const { x, y } = toScreen(camera, { x: relic.x, y: (footOf(relic) - chestTall(wide) / 2) / SLANT })
    const half = Math.max(14, wide * 1.1 * camera.zoom)
    if (Math.abs(mouse.x - x) <= half && Math.abs(mouse.y - y) <= half) found = { relic, left: x - half, top: y - half, size: half * 2 }
  }
  return found
}

export const relicSays = (relic: SeenRelic): Child[] => [
  ...relicLines(relic.kind), el('span', '', relic.kind === 'weak' ? 'One for every Hero on your Team' : 'Carry it to your Core'), !relic.inSight && el('span', '', 'As last seen'), doing(howTo(relic)),
]

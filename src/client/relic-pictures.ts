// How each Relic looks: its picture on the panels, and a small sign of the same color on whoever holds it (every upgrade shows).

import { ABILITIES, MADE } from '../sim/content/abilities.ts'
import { GAINS, RELICS, RELIC_IDS, type Gain, type RelicId } from '../sim/content/relics.ts'
import { TICKS_PER_SECOND } from '../sim/basics.ts'
import type { GearKind } from '../sim/shared/prices.ts'
import { RELIC_KEYS } from './commands.ts'
import { el } from './dom.ts'
import { itemPicture } from './item-shapes.ts'
import { block, dot, polygon, stroke, type G } from './paint.ts'
import { signOf, type Sign } from './talent-icons.ts'
import { tipped } from './tips.ts'

type Picture = { sign: Sign; color: string; paint(g: G, color: string): void }

/** Each is worn in a place of its own, so that all of them show at once. */
export const RELIC_PICTURES: Readonly<Record<RelicId, Picture>> = {
  whetstone: { sign: 'whetstone', color: '#c3ccd8', paint(g, color) {
    stroke(g, [[-13, -17], [-15, -8]], 2, '#3a2b20')
    block(g, -15, -4, 5, 3, 7, color)
  } },
  heartwood: { sign: 'oak', color: '#7ed083', paint(g, color) {
    g.fillStyle = color
    for (const side of [-1, 1]) polygon(g, [[side * 8, -20], [side * 12, -30], [side * 20, -32], [side * 17, -23]])
  } },
  boots: { sign: 'boot', color: '#eaa85a', paint(g, color) {
    for (const side of [-1, 1]) {
      block(g, side * 7, 6, 5, 3, 7, color)
      g.fillStyle = '#fff'
      polygon(g, [[side * 11, 3], [side * 22, -5], [side * 19, 2], [side * 21, 6]])
    }
  } },
  bracers: { sign: 'bracer', color: '#ffd23f', paint(g, color) {
    for (const side of [-1, 1]) stroke(g, [[side * 11, -14], [side * 17, -11]], 6, color)
  } },
  hourglass: { sign: 'glass', color: '#7fd8ff', paint(g, color) {
    g.fillStyle = color
    polygon(g, [[5, -11], [14, -11], [9.5, -5]])
    polygon(g, [[9.5, -5], [14, 1], [5, 1]])
    for (const y of [-11.5, 1.5]) stroke(g, [[4, y], [15, y]], 2, '#7a4c22')
  } },
  flask: { sign: 'flask', color: '#ff6f8f', paint(g, color) {
    dot(g, -5, -3, 5, color)
    stroke(g, [[-5, -7], [-5, -12]], 3, '#f4f1e4')
  } },
  wardStone: { sign: 'shield', color: '#8fb0ff', paint(g, color) {
    g.fillStyle = color
    polygon(g, [[-31, -40], [-20, -40], [-20, -32], [-25.5, -25], [-31, -32]])
  } },
  blinkStone: { sign: 'gem', color: '#cf95ff', paint(g, color) {
    g.fillStyle = color
    polygon(g, [[28, -36], [35, -27], [28, -18], [21, -27]])
  } },
}

export function drawRelics(g: G, relics: readonly RelicId[]): void {
  for (const relic of RELIC_IDS) if (relics.includes(relic)) RELIC_PICTURES[relic].paint(g, RELIC_PICTURES[relic].color)
}

export function relicPicture(relic: RelicId): SVGElement {
  const { sign, color } = RELIC_PICTURES[relic]
  const made = signOf(sign)
  made.style.fill = color
  return made
}

const GAIN_SIGNS: Readonly<Record<Gain, Sign>> = { damage: 'sword', health: 'heart', speed: 'boot', rate: 'faster', sooner: 'glass' }
const GAIN_WORDS: Readonly<Record<Gain, (percent: string) => string>> = {
  damage: (percent) => `Your attacks and abilities do ${percent} more damage`,
  health: (percent) => `You have ${percent} more health`,
  speed: (percent) => `You walk ${percent} faster`,
  rate: (percent) => `You attack ${percent} faster`,
  sooner: (percent) => `Your abilities are ready ${percent} sooner`,
}
const percent = (share: number): string => `${Math.round(share * 100)}%`

/** How the key of a Relic's ability is written, or null without one. */
export const relicKey = (relic: RelicId): string | null => (RELIC_KEYS[relic] ? `⇧${RELIC_KEYS[relic].toUpperCase()}` : null)

/** What it says under its picture, from its own numbers. */
export function relicLabel(relic: RelicId): { text: string; signs: Sign[] } {
  const { gains, ability } = RELICS[relic]
  for (const gain of GAINS) if (gains?.[gain]) return { text: `${gain === 'sooner' ? '−' : '+'}${percent(gains[gain])}`, signs: [GAIN_SIGNS[gain]] }
  const { healShare, barrier } = MADE[ability!]
  if (healShare) return { text: `+${percent(healShare)}`, signs: ['heart'] }
  if (barrier) return { text: `+${percent(barrier)}`, signs: ['shield'] }
  return { text: ABILITIES[ability!].name.toUpperCase(), signs: [] }
}

export function relicAbout(relic: RelicId): string {
  const { gains, ability } = RELICS[relic]
  const says = GAINS.flatMap((gain) => (gains?.[gain] ? [GAIN_WORDS[gain](percent(gains[gain]))] : []))
  if (ability) says.push(ABILITIES[ability].about)
  return says.join('. ')
}

const PIECES: Readonly<Record<GearKind, { item: 'weapons' | 'plates'; name: string }>> = { weapon: { item: 'weapons', name: 'Sword' }, armor: { item: 'plates', name: 'Armor' } }
export const gearName = (gear: GearKind): string => PIECES[gear].name

export function gearPicture(gear: GearKind): HTMLImageElement {
  const made = el('img')
  made.alt = ''
  made.src = itemPicture(PIECES[gear].item)
  return made
}

/** What somebody's Champion has, small and in a row, or null if that's nothing. */
export function carriedRow({ gear, relics = [] }: { gear?: Record<GearKind, number>; relics?: readonly RelicId[] }): HTMLElement | null {
  const made = el('div', 'carried')
  for (const kind of ['weapon', 'armor'] as const) {
    if (!gear?.[kind]) continue
    const piece = el('span', '', gearPicture(kind), el('b', '', String(gear[kind])))
    made.append(tipped(piece, `${gearName(kind)} ${gear[kind]}`))
  }
  for (const relic of relics) {
    const piece = el('span')
    piece.append(relicPicture(relic))
    made.append(tipped(piece, RELICS[relic].name, () => [el('span', '', relicAbout(relic))]))
  }
  return made.childElementCount ? made : null
}

export const secondsLeft = (readyAt: number | undefined, tick: number): number => Math.max(0, Math.ceil(((readyAt ?? 0) - tick) / TICKS_PER_SECOND))

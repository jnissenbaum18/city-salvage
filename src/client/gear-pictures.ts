// How each piece of Gear looks: its picture on the panels, and something of the same color on whoever wears it (every upgrade shows).
// And what it does in words, from its own numbers.

import { ABILITIES, madeFor } from '../sim/content/abilities.ts'
import { GAINS, GEAR, GEAR_IDS, isFound, type Effects, type Gain, type GearButton, type GearId, type GearWait } from '../sim/content/gear.ts'
import { TICKS_PER_SECOND } from '../sim/basics.ts'
import { TUNING } from '../sim/content/tuning.ts'
import { effectIn, insideOf } from '../sim/shared/gear.ts'
import { GEAR_KEYS } from './commands.ts'
import { el } from './dom.ts'
import { block, dot, flag, polygon, stroke, type G } from './paint.ts'
import { signOf, type Sign } from './talent-icons.ts'
import { tipped } from './tips.ts'

type Picture = { sign: Sign; color: string; paint(g: G, color: string, count: number): void }

const SIDES = [-1, 1] as const
const WOOD = '#5b4630'
const STEEL = '#d5dae3'

/** Each is worn in a place of its own, so that all of them show at once. */
export const GEAR_PICTURES: Readonly<Record<GearId, Picture>> = {
  sharpEdge: { sign: 'dagger', color: '#c3ccd8', paint(g, color, count) {
    for (const side of SIDES.slice(-count)) {
      stroke(g, [[side * 14, -9], [side * 14, -29]], 4, color)
      stroke(g, [[side * 10, -12], [side * 18, -12]], 2.5, WOOD)
    }
  } },
  thickCoat: { sign: 'coat', color: '#c9955c', paint(g, color, count) {
    block(g, 0, 1, 14, 5, 4 + count * 3, color)
    for (const x of [-9, -3, 3, 9]) dot(g, x, -22, 3.5, '#f0e2c4')
  } },
  quickBand: { sign: 'bracer', color: '#b8e34f', paint(g, color, count) {
    for (const side of SIDES.slice(-count)) stroke(g, [[side * 11, -14], [side * 17, -11]], 6, color)
  } },
  redGrip: { sign: 'fist', color: '#ff5a4d', paint(g, color) {
    for (const side of SIDES) {
      dot(g, side * 17, -9, 6.5, color)
      stroke(g, [[side * 13, -6], [side * 21, -6]], 2.5, '#5a1510')
    }
  } },
  twinBlade: { sign: 'blades', color: '#8fd0ff', paint(g, color) {
    for (const side of SIDES) {
      stroke(g, [[side * 13, -16], [side * 29, -47]], 4.5, color)
      stroke(g, [[side * 11, -23], [side * 20, -18]], 3, WOOD)
    }
  } },
  guardPlate: { sign: 'breastplate', color: '#8f9dff', paint(g, color) {
    block(g, 0, -4, 12, 3, 14, color)
    for (const side of SIDES) dot(g, side * 13, -21, 6, STEEL)
  } },
  stepBoots: { sign: 'boot', color: '#57d0a0', paint(g, color) {
    for (const side of SIDES) {
      block(g, side * 7, 7, 5, 3, 7, color)
      g.fillStyle = '#fff'
      polygon(g, [[side * 11, 4], [side * 23, -5], [side * 20, 2], [side * 22, 7]])
    }
  } },
  emberShell: { sign: 'ember', color: '#ff9a3c', paint(g, color) {
    block(g, 0, -2, 14, 4, 17, '#6e2b18')
    stroke(g, [[-8, -6], [-3, -14], [2, -7], [8, -16]], 3, color)
    g.fillStyle = color
    for (const side of SIDES) for (const [x, y] of [[13, -22], [20, -17], [22, -8]] as const) polygon(g, [[side * (x - 4), y], [side * (x + 3), y + 5], [side * (x + 7), y - 14]])
  } },
  swiftTalon: { sign: 'talon', color: '#cf95ff', paint(g, color) {
    for (const side of SIDES) {
      for (const [x, y] of [[13, -30], [20, -27], [26, -20]] as const) stroke(g, [[side * 15, -10], [side * (x + 6), (y - 8) / 2], [side * (x + 5), y - 8]], 3.5, color)
      g.fillStyle = '#efe0ff'
      polygon(g, [[side * 5, 5], [side * 20, -1], [side * 25, 8]])
    }
  } },
  teamBanner: { sign: 'banner', color: '#ff8fc8', paint(g, color) {
    flag(g, -15, -4, 62, color, 26)
    dot(g, -15, -68, 3.5, STEEL)
  } },
  weakRelic: { sign: 'shard', color: '#5ff0df', paint(g, color, count) {
    // floating beside the head, where nothing else is worn
    g.fillStyle = color
    for (const side of SIDES.slice(-count)) polygon(g, [[side * 24, -58], [side * 29, -48], [side * 25, -36], [side * 19, -46]])
  } },
}

export function drawGear(g: G, gear: readonly GearId[]): void {
  for (const id of GEAR_IDS) {
    const count = gear.filter((it) => it === id).length
    if (count) GEAR_PICTURES[id].paint(g, GEAR_PICTURES[id].color, count)
  }
}

export function gearPicture(gear: GearId): SVGElement {
  const { sign, color } = GEAR_PICTURES[gear]
  const made = signOf(sign)
  made.style.fill = color
  return made
}

const GAIN_SIGNS: Readonly<Record<Gain, Sign>> = { damage: 'sword', health: 'heart', speed: 'boot', rate: 'faster', sooner: 'glass' }
const GAIN_WORDS: Readonly<Record<Gain, string>> = { damage: 'damage', health: 'health', speed: 'walking speed', rate: 'attack speed', sooner: 'ability waits' }
const share = (part: number): string => `${Math.round(part * 100)}%`
const secs = (seconds: number): string => `${Math.round(seconds * 10) / 10}s`

/** What it's good for at a glance, the most first. */
export const gainSigns = (gear: GearId): Sign[] => GAINS.filter((gain) => GEAR[gear].gains[gain])
  .sort((a, b) => GEAR[gear].gains[b]! - GEAR[gear].gains[a]!).map((gain) => GAIN_SIGNS[gain])

const gainsOf = (gear: GearId): { sign: Sign; text: string }[] => GAINS.filter((gain) => GEAR[gear].gains[gain])
  .map((gain) => ({ sign: GAIN_SIGNS[gain], text: `${gain === 'sooner' ? '−' : '+'}${share(GEAR[gear].gains[gain]!)} ${GAIN_WORDS[gain]}` }))

export const gainText = (gear: GearId): string => gainsOf(gear).map(({ text }) => text).join(', ')

/** The same with its signs, for the Shop. */
export const gainRow = (gear: GearId): HTMLElement => el('div', 'gains', ...gainsOf(gear).map(({ sign, text }) => {
  const made = el('span', '', text)
  made.prepend(signOf(sign))
  return made
}))

/** What it's for, in a few words, for whoever only points at it. */
export const GEAR_SHORT: Readonly<Record<GearId, string>> = {
  sharpEdge: 'Your first attack after a pause is much stronger',
  thickCoat: 'Heals you when nobody is hurting you',
  quickBand: 'Using an ability speeds you up',
  redGrip: 'Your attacks heal you',
  twinBlade: 'Your attack right after an ability hits harder and slows',
  guardPlate: 'A barrier when your health gets low',
  stepBoots: 'Gives you a button to jump',
  emberShell: 'Burns every enemy close to you',
  swiftTalon: 'Killing a Champion makes Q, W and E ready again',
  teamBanner: 'Your jump gives friends a barrier and speeds them up',
  weakRelic: 'Found in Camps, and never sold here',
}

/** How the key of a button is written on its tile. */
export const gearKey = (button: GearButton): string => `⇧${GEAR_KEYS[button].toUpperCase()}`

const EFFECT_WORDS: { [E in keyof Effects]-?: (of: NonNullable<Effects[E]>) => string } = {
  opener: ({ after, more }) => `Your first attack after ${secs(after)} without one does ${share(more)} more`,
  rest: ({ heal }) => `Left alone for ${secs(TUNING.champion.awayAfter)}, you heal ${share(heal)} a second`,
  stride: ({ faster, lasts }) => `Using an ability makes you ${share(faster)} faster for ${secs(lasts)}`,
  leech: ({ share: part }) => `Your attacks heal you for ${share(part)} of their damage`,
  followUp: ({ more, slow }) => `Your attack after an ability does ${share(more)} more and slows for ${secs(slow)}`,
  guard: ({ below, barrier, lasts, every }) => `Below ${share(below)} health, a ${share(barrier)} barrier for ${secs(lasts)}, once every ${secs(every)}`,
  ring: ({ share: part, every }) => `Every ${secs(every)}, enemies close to you take ${share(part)} of your attack damage`,
  reset: () => 'Killing a Champion or siege engine readies Q, W, E and your jump',
}

function buttonText({ button }: (typeof GEAR)[GearId]): string | null {
  if (!button) return null
  const { jump, barrier, lasts, haste, cooldown } = madeFor(button.ability, [])
  const says = `Shift+${GEAR_KEYS[button.of].toUpperCase()} jumps up to ${jump}, every ${secs(cooldown)}`
  if (!barrier) return says
  return `${says}. Friends where you land get a ${share(barrier)} barrier for ${secs(lasts ?? 0)}${haste ? ` and are ${share(ABILITIES.warCry.haste - 1)} faster for ${secs(haste)}` : ''}`
}

const wordsFor = <E extends keyof Effects>(effects: Effects, effect: E): string => (EFFECT_WORDS[effect] as (of: Effects[E]) => string)(effects[effect])

/** Everything it does besides its gains, each by the name of the piece that brings it: its own first, then what it keeps of what it's made of. */
export function gearSays(gear: GearId): { by: GearId; text: string }[] {
  const said = new Set<string>()
  const says: { by: GearId; text: string }[] = []
  // the one closest to it is the better one, and whose it is stays the piece that had it first
  const jump = GEAR[gear].button?.ability
  for (const by of insideOf(gear)) {
    const { effects = {}, button, from } = GEAR[by]
    for (const effect of Object.keys(effects) as (keyof Effects)[]) {
      if (said.has(effect)) continue
      said.add(effect)
      says.push({ by, text: wordsFor(effects, effect) })
    }
    if (button && button.ability === jump && !said.has(button.of) && !from.some((part) => GEAR[part].button?.ability === jump)) {
      said.add(button.of)
      says.push({ by, text: buttonText(GEAR[by])! })
    }
  }
  return says
}

export const effectTexts = (gear: GearId): string[] => gearSays(gear).map(({ text }) => text)

/** The same as lines, with the names in bold wherever there's more than its own. */
export function gearSayings(gear: GearId): HTMLElement[] {
  if (isFound(gear)) return [el('span', 'says', GEAR_SHORT[gear])]
  const says = gearSays(gear)
  return says.map(({ by, text }) => el('span', 'says', says.length > 1 && el('b', '', GEAR[by].name), says.length > 1 && ' ', text))
}

export const gearLines = (gear: GearId): HTMLElement[] => [el('span', 'plain', gainText(gear)), ...(isFound(gear) ? [] : gearSayings(gear))]

/** What somebody's Champion has, small and in a row, or null if that's nothing. */
export function carriedRow({ gear = [] }: { gear?: readonly GearId[] }): HTMLElement | null {
  const made = el('div', 'carried')
  for (const id of gear) {
    const piece = el('span')
    piece.append(gearPicture(id))
    made.append(tipped(piece, GEAR[id].name, () => gearLines(id)))
  }
  return made.childElementCount ? made : null
}

/** What waits on the tile of a piece that's in use: its button, or what it does by itself. */
export const waitIn = (gear: GearId): GearWait | null => GEAR[gear].button?.of ?? (effectIn(gear, 'guard') ? 'guard' : null)

export const secondsLeft = (readyAt: number | undefined, tick: number): number => Math.max(0, Math.ceil(((readyAt ?? 0) - tick) / TICKS_PER_SECOND))

// How each piece of Gear looks: its picture on the panels, and something of the same color on whoever wears it (every upgrade shows).
// And what it does in words, from its own numbers.

import { ABILITIES, madeFor } from '../sim/content/abilities.ts'
import { GAINS, GEAR, GEAR_IDS, type Effects, type Gain, type GearButton, type GearId, type GearWait } from '../sim/content/gear.ts'
import { TICKS_PER_SECOND } from '../sim/basics.ts'
import { TUNING } from '../sim/content/tuning.ts'
import { effectIn } from '../sim/shared/gear.ts'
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
  opener: ({ after, more }) => `After ${secs(after)} without attacking, your next attack does ${share(more)} more`,
  rest: ({ heal }) => `Left alone for ${secs(TUNING.champion.awayAfter)}, you heal ${share(heal)} of your health a second`,
  stride: ({ faster, lasts }) => `Using an ability makes you walk ${share(faster)} faster for ${secs(lasts)}`,
  leech: ({ share: part }) => `Your attacks heal you for ${share(part)} of their damage`,
  followUp: ({ within, more, slow }) => `After an ability, your next attack within ${secs(within)} does ${share(more)} more and slows for ${secs(slow)}`,
  guard: ({ below, barrier, lasts, every }) => `Hurt to below ${share(below)} health, you get a barrier worth ${share(barrier)} for ${secs(lasts)}, once every ${secs(every)}`,
  ring: ({ radius, share: part, every }) => `Every ${secs(every)}, enemies close to you (within ${radius}) take ${share(part)} of your attack damage`,
  reset: () => 'Killing a Champion or a siege engine makes Q, W, E and your jump ready at once',
}

/** What a top piece still does of its parts, in a word or two. */
const KEPT_WORDS: Readonly<Record<keyof Effects | GearButton, string>> = {
  opener: 'stronger first attack', rest: 'healing when left alone', stride: 'speed after an ability', leech: 'healing from attacks',
  followUp: 'stronger, slowing attack after an ability', guard: 'barrier', ring: 'ring of fire', reset: 'ready abilities', jump: 'jump',
}

function buttonText(gear: GearId): string | null {
  const { button } = GEAR[gear]
  if (!button) return null
  const { jump, radius, barrier, lasts, haste, cooldown } = madeFor(button.ability, [])
  const says = [`Shift+${GEAR_KEYS[button.of].toUpperCase()}: jump up to ${jump} toward the mouse, every ${secs(cooldown)}`]
  if (radius && barrier) {
    says.push(`You and every friend within ${radius} of where you land get a barrier worth ${share(barrier)} of your health for ${secs(lasts ?? 0)}`)
    if (haste) says.push(`They move and hit ${share(ABILITIES.warCry.haste - 1)} faster for ${secs(haste)}`)
  }
  return says.join('. ')
}

function wordsFor<E extends keyof Effects>(gear: GearId, effect: E): string | null {
  const of = effectIn(gear, effect)
  return of ? (EFFECT_WORDS[effect] as (of: Effects[E]) => string)(of) : null
}

/** What it does besides its gains, a line for each. */
export function effectTexts(gear: GearId): string[] {
  const button = buttonText(gear)
  return [...(Object.keys(EFFECT_WORDS) as (keyof Effects)[]).map((effect) => wordsFor(gear, effect)), button].filter((text) => text !== null)
}

/** The same for the Shop, where what a top one keeps of each part is only named: the part is right under it. */
export function gearSays(gear: GearId): string[] {
  const { tier, from, effects, button } = GEAR[gear]
  if (tier === 'found') return [GEAR_SHORT[gear]]
  if (tier !== 'top') return effectTexts(gear)
  const says = Object.keys(EFFECT_WORDS).flatMap((effect) => (effects?.[effect as keyof Effects] ? [wordsFor(gear, effect as keyof Effects)!] : []))
  const same = from.find((part) => button && GEAR[part].button?.ability === button.ability)
  if (button && !same) says.push(buttonText(gear)!)
  const kept = from.flatMap((part) => {
    const words = Object.keys(GEAR[part].effects ?? {}).filter((effect) => !effects?.[effect as keyof Effects]).map((effect) => KEPT_WORDS[effect as keyof Effects])
    if (part === same) words.push(KEPT_WORDS[button!.of])
    return words.length ? [`the ${words.join(' and ')} of ${GEAR[part].name}`] : []
  })
  return kept.length ? [...says, `Keeps ${kept.join(', and ')}`] : says
}

export const gearLines = (gear: GearId): HTMLElement[] => [el('span', 'plain', gainText(gear)), ...effectTexts(gear).map((text) => el('span', '', text))]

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

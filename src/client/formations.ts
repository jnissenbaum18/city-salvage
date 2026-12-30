// Formations on the screen: their buttons and what those say, the mark on the ground as yours change, and the one over a group of the other Team's.

import { type EntityId, type Point } from '../sim/basics.ts'
import { FORMATION_KINDS, FORMATIONS, FORMING, type FormationEffects, type FormationKind } from '../sim/content/formations.ts'
import type { BodyKind } from '../sim/content/kinds.ts'
import { gathered } from '../sim/shared/formation.ts'
import type { Seen, View } from '../sim/view.ts'
import type { Controls } from './controls.ts'
import { el, type Child } from './dom.ts'
import { bodyRole, heightOf, SLANT } from './look.ts'
import type { Motion } from './motion.ts'
import type { G } from './paint.ts'
import { keyOf, sign, tile } from './pieces.ts'
import { stamp } from './stamps.ts'
import { soldiersIn } from './stance.ts'
import { SIGNS, type Sign } from './talent-icons.ts'
import { problem, tipped } from './tips.ts'

export const FORMATION_KEYS: Readonly<Record<string, FormationKind | 'together'>> = { z: 'wide', x: 'tight', c: 'loose', f: 'together' }
const keyFor = (of: FormationKind | 'together'): string => Object.keys(FORMATION_KEYS).find((key) => FORMATION_KEYS[key] === of)!

/** Whoever a formation's button is for: the army Units you've picked, or all of them with none picked. */
export function formersIn(view: View, has: (id: EntityId) => boolean): Seen[] {
  const picked = soldiersIn(view, has)
  return picked.length ? picked : soldiersIn(view, () => true)
}

/** `all` of them, only `some`, or `none`. */
type Share = 'all' | 'some' | 'none'
const shareOf = (count: number, of: number): Share => (count === 0 ? 'none' : count === of ? 'all' : 'some')

export type FormationState = {
  count: number
  /** How many are in each, and for how many it counts now. */
  in: Record<FormationKind, { share: Share; count: number; works: number }>
  together: Share
}

export function formationState(view: View, has: (id: EntityId) => boolean): FormationState {
  const all = formersIn(view, has)
  const together = shareOf(all.filter((it) => it.together).length, all.length)
  const each = (kind: FormationKind): FormationState['in'][FormationKind] => {
    const count = all.filter((it) => it.formation === kind).length
    return { share: shareOf(count, all.length), count, works: all.filter((it) => it.formed === kind).length }
  }
  return { count: all.length, in: { wide: each('wide'), tight: each('tight'), loose: each('loose') }, together }
}

export const FORMATION_NAMES = { wide: 'Wide', tight: 'Tight', loose: 'Loose' } as const satisfies Record<FormationKind, string>
/** What its shape does by itself. The numbers are read from the rules. */
const SHAPES: Record<FormationKind, { helps?: string; costs?: string; loses: string }> = {
  wide: { costs: 'Thin, so it breaks in the middle', loses: 'Tight, once that gets to it' },
  tight: { costs: 'Bursts and abilities hit more of them, as hard as ever', loses: 'any burst, or Wide from a distance' },
  loose: { helps: 'Bursts hit about half as many', loses: 'a front row that reaches it' },
}

const percent = (times: number): string => `${Math.round(Math.abs(times - 1) * 100)}%`

/** What it helps and what it costs, in words. */
export function effectsOf(kind: FormationKind): { helps: string[]; costs: string[] } {
  const { speed, shootersRate, takesClose, takesAfar }: FormationEffects = FORMATIONS[kind].effects
  const helps: string[] = []
  const costs: string[] = []
  const say = (good: boolean, text: string): void => void (good ? helps : costs).push(text)
  if (shootersRate) say(shootersRate > 1, `Shooters hit ${percent(shootersRate)} ${shootersRate > 1 ? 'faster' : 'slower'}`)
  const takes = (times: number, from: string): void => say(times < 1, `${percent(times)} ${times < 1 ? 'less' : 'more'} damage from ${from}`)
  if (takesClose && takesClose === takesAfar) takes(takesClose, 'attacks')
  else {
    if (takesClose) takes(takesClose, 'attacks up close')
    if (takesAfar) takes(takesAfar, 'attacks from afar')
  }
  if (speed) say(speed > 1, `${percent(speed)} ${speed > 1 ? 'faster' : 'slower'}`)
  const shape = SHAPES[kind]
  if (shape.helps) helps.unshift(shape.helps)
  if (shape.costs) costs.push(shape.costs)
  return { helps, costs }
}

/** The four buttons. `taken` are the letters that mean something else just now. */
export function formationTiles(state: FormationState, controls: Controls, taken: readonly string[], then: (act: () => void) => (event: MouseEvent) => void): HTMLElement[] {
  const none = state.count === 0
  const make = (of: FormationKind | 'together', name: string, icon: Sign, className: string, act: () => void, more: () => Child[]): HTMLElement => {
    const key = keyFor(of)
    const made = tipped(tile(`order ${none ? 'none' : className}`, none ? null : then(act), sign(icon), !taken.includes(key) && keyOf(key)), name, more)
    made.dataset['formation'] = of
    return made
  }
  const tiles = FORMATION_KINDS.map((kind) => {
    const { share, count, works } = state.in[kind]
    // Free, they have the setting and nothing from it
    const lit = share === 'all' && state.together === 'all' ? 'on' : share === 'none' ? '' : 'some'
    return make(kind, FORMATION_NAMES[kind], kind, `${lit} ${works ? 'works' : ''}`, () => controls.form(kind), () => {
      const { helps, costs } = effectsOf(kind)
      return [
        ...helps.map((text) => el('span', 'plain', `+ ${text}`)),
        ...costs.map((text) => el('span', '', `− ${text}`)),
        el('span', '', `Loses to ${SHAPES[kind].loses}`),
        share === 'some' && el('em', '', `${count} of ${state.count} are in it`),
        problem(share !== 'none' && !works && state.together === 'none' ? 'Off while they march Free' : count > 0 && count < FORMING.needs ? `Needs ${FORMING.needs} near each other` : null),
        count === 0 && el('span', '', `Needs ${FORMING.needs} near each other. Takes ${FORMING.change}s`),
      ]
    })
  })
  const { together } = state
  return [...tiles, make('together', together === 'all' ? 'Together' : together === 'some' ? 'Some Together, some Free' : 'Free', together === 'none' ? 'free' : 'together',
    together === 'all' ? 'on' : together === 'some' ? 'some' : '', () => controls.toggleTogether(), () => [
      el('span', together === 'none' ? '' : 'plain', 'Together: in formation, as fast as the slowest'),
      el('span', together === 'none' ? 'plain' : '', 'Free: each at its own speed, and no formation. To retreat or chase'),
    ])]
}

/** Yours, just changed. */
export type Formed = { sign: FormationKind | 'together' | 'free'; units: readonly EntityId[]; since: number }

const PLATE = { left: 14, up: 14, right: 14, down: 14 }
const AFTER_MS = 500

function plate(g: G, icon: Sign, color: string, x: number, y: number): void {
  stamp(g, `formation ${icon} ${color}`, PLATE, 0, (to) => {
    to.fillStyle = 'rgba(13,15,18,.82)'
    to.beginPath()
    to.arc(0, 0, 12, 0, Math.PI * 2)
    to.fill()
    to.scale(0.62, 0.62)
    to.translate(-12, -12)
    to.fillStyle = color
    to.fill(new Path2D(SIGNS[icon]))
  }, x, y)
}

/** Over the middle of a group: above whoever is highest on the screen near there, so that one far off doesn't pull it away. */
function over(units: readonly { kind: BodyKind; at: Point }[]): Point {
  const x = units.reduce((sum, { at }) => sum + at.x, 0) / units.length
  const middle = units.filter(({ at }) => Math.abs(at.x - x) < 40)
  return { x, y: Math.min(...(middle.length ? middle : units).map(({ kind, at }) => at.y * SLANT - heightOf(kind))) - 20 }
}

export function drawFormations(g: G, view: View, motion: Motion, formed: Formed | null, now: number): void {
  const standing = (it: Seen) => ({ kind: it.kind as BodyKind, at: motion.position(it, now) })
  const theirs = view.entities.filter((it) => it.formed && it.team !== view.you.team)
  for (const kind of FORMATION_KINDS) {
    for (const owner of new Set(theirs.map((it) => it.owner))) {
      const group = theirs.filter((it) => it.formed === kind && it.owner === owner)
      for (const some of gathered(group, FORMING.near)) {
        const { x, y } = over(some.map((i) => standing(group[i]!)))
        plate(g, kind, '#ff8d7a', x, y)
      }
    }
  }

  if (!formed) return
  const takes = formed.sign === 'free' ? 0 : FORMING.change * 1000
  const age = now - formed.since
  if (age > takes + AFTER_MS) return
  const units = view.entities.filter((it) => formed.units.includes(it.id))
  if (!units.length) return
  const { x, y } = over(units.map(standing))
  const works = age > takes && (formed.sign === 'free' || units.some((it) => it.formed))
  g.globalAlpha = age > takes ? 1 - (age - takes) / AFTER_MS : 1
  plate(g, formed.sign, works ? '#f2c14e' : '#f1f3f5', x, y)
  if (age <= takes) {
    g.strokeStyle = '#f2c14e'
    g.lineWidth = 2.5
    g.beginPath()
    g.arc(x, y, 12.5, -Math.PI / 2, -Math.PI / 2 + (age / takes) * Math.PI * 2)
    g.stroke()
  }
  g.globalAlpha = 1
}

/** Whether a letter is one of a formation's for these: only with army Units picked, so that it's what it always was for whoever builds. */
export const formsWith = (view: View, has: (id: EntityId) => boolean, key: string): FormationKind | 'together' | null =>
  (Object.hasOwn(FORMATION_KEYS, key) && view.entities.some((it) => it.owner === view.you.player && has(it.id) && bodyRole(it.kind) === 'army') && FORMATION_KEYS[key]) || null

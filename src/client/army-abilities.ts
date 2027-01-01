// The Army player's abilities on the screen: the row of four in the Army panel, what each says, and what they look like on the map.

import { distance, TICKS_PER_SECOND, type Point } from '../sim/basics.ts'
import { SLOTS, type Slot } from '../sim/content/abilities.ts'
import { ARMY_ABILITIES, isArmyAbility, type ArmyAbility } from '../sim/content/army-abilities.ts'
import type { BodyKind } from '../sim/content/kinds.ts'
import { middleOf, needsText, takingPart, wayFrom } from '../sim/shared/army-abilities.ts'
import type { Known } from '../sim/shared/known.ts'
import type { Seen, UnderNow, View } from '../sim/view.ts'
import { ABILITY_ICONS, abilityPicture } from './ability-pictures.ts'
import type { Controls } from './controls.ts'
import { numbersOf } from './details.ts'
import { createPanel, el } from './dom.ts'
import { formersIn } from './formations.ts'
import { secondsLeft } from './gear-pictures.ts'
import { heightOf, ownerLook, SLANT } from './look.ts'
import type { Motion } from './motion.ts'
import type { G } from './paint.ts'
import { keyOf, sign, tile } from './pieces.ts'
import type { Selection } from './selection.ts'
import { isSimple, stamp } from './stamps.ts'
import { SIGNS, type Sign } from './talent-icons.ts'
import { problem, tipped } from './tips.ts'

/** Who would do it now: those picked, or the whole army. */
export function partIn(view: View, has: Selection['has'], ability: ArmyAbility, to: Point | null): { those: Seen[]; lacks: string | null } {
  const forward = view.you.team === 0 ? 1 : -1
  const units = formersIn(view, has) as (Seen & { kind: BodyKind })[]
  return takingPart(ability, { units, to, reachOf: (unit) => numbersOf(view, unit).reach, before: (a, b) => (a.x - b.x || a.y - b.y) * forward > 0 })
}

const percent = (share: number): string => `${Math.round(share * 100)}%`

/** What it does, in numbers. */
export function numbersIn(ability: ArmyAbility): string {
  const it = ARMY_ABILITIES
  switch (ability) {
    case 'rush': return `${percent(it.rush.speed - 1)} faster for ${it.rush.lasts}s`
    case 'skyward': {
      const { takesAfar, speed, lasts, more } = it.skyward
      return `${percent(1 - takesAfar)} less damage from afar for ${lasts}s, at ${percent(speed)} speed. Up to ${percent(1 - takesAfar + more.most)} with Shieldbearers`
    }
    case 'patchUp': return `${percent(it.patchUp.healShare)} of their health over ${it.patchUp.lasts}s. Up to ${percent(it.patchUp.healShare + it.patchUp.more.most)} with Healers`
    case 'standFast': return `${percent(1 - it.standFast.takesClose)} less damage from up close for ${it.standFast.lasts}s`
    case 'markTarget': return `${percent(it.markTarget.takes - 1)} more damage for ${it.markTarget.lasts}s`
    case 'volley': return `${it.volley.damage} damage in ${it.volley.waves} waves, after ${it.volley.delay}s. Up to ${it.volley.damage + it.volley.more.most} with more Archers`
    case 'breakthrough': return `${it.breakthrough.damage} damage and a ${it.breakthrough.stun}s stun, after ${it.breakthrough.delay}s. Damage ×${it.breakthrough.againstShields} to raised shields`
  }
}

/** The row of four. `update` with each View, and `aiming` every frame. */
export function createArmyAbilities(controls: Controls, selection: Selection, changed: () => void) {
  const row = el('div', 'abilities')
  const show = createPanel(row)
  let tiles: { slot: Slot; tile: HTMLElement; veil: HTMLElement; text: HTMLElement }[] = []

  return {
    row,
    /** `taken` are the letters that mean something else just now. */
    update({ view, me }: Known, taken: readonly string[]): void {
      const { you, tick } = view
      const look = ownerLook(view, you.team, me.id)
      show([you.abilities, taken, look, isSimple()], () => {
        tiles = SLOTS.map((slot) => {
          const ability = you.abilities[slot]
          const made = tile(`ability ${slot} ${ability ? '' : 'none'}`, () => {
            controls.castButton(slot)
            changed()
          }, ability ? abilityPicture(ability, look) : sign('lock'), !taken.includes(slot) && keyOf(slot))
          const veil = el('i', 'veil')
          const text = el('b', 'wait')
          made.append(veil, text)
          made.dataset['ability'] = ability ?? ''
          return { slot, tile: made, veil, text }
        })
        return tiles.map((it) => it.tile)
      })
      for (const { slot, tile: made, veil, text } of tiles) {
        const ability = you.abilities[slot]
        if (!ability || !isArmyAbility(ability)) {
          tipped(made, slot.toUpperCase(), () => [problem('An Army talent gives it (Tab)')])
          continue
        }
        const { name, about, cooldown } = ARMY_ABILITIES[ability]
        const { lacks } = partIn(view, selection.has, ability, null)
        const left = secondsLeft(you.ready[slot], tick)
        const words = left ? String(left) : ''
        if (text.textContent !== words) text.textContent = words
        veil.style.setProperty('--left', String(Math.min(1, left / cooldown)))
        made.classList.toggle('waits', left > 0 || lacks !== null)
        tipped(made, name, () => [
          el('span', '', about), el('span', 'plain', numbersIn(ability)), el('span', 'plain', `${cooldown}s between uses`),
          lacks ? problem(lacks) : el('span', '', `Needs ${needsText(ability)}`),
        ])
      }
    },
    aiming(by: string | null): void {
      for (const { slot, tile: made } of tiles) made.classList.toggle('on', slot === by)
    },
  }
}

const GOLD = '#f2c14e'
const RED = '#ff6b5c'
const OURS = '#ffd98a'

function circle(g: G, at: Point, radius: number, color: string, filled: number, dashed = false): void {
  g.beginPath()
  g.ellipse(at.x, at.y * SLANT, radius, radius * SLANT, 0, 0, Math.PI * 2)
  g.globalAlpha = filled
  g.fillStyle = color
  g.fill()
  g.globalAlpha = 1
  g.strokeStyle = color
  g.lineWidth = 2.5
  if (dashed) g.setLineDash([10, 7])
  g.stroke()
  g.setLineDash([])
}

/** A strip on the ground, with arrows along it. `part` of it is filled brighter. */
function strip(g: G, from: Point, to: Point, radius: number, color: string, part: number, dashed = false): void {
  const long = distance(from, to)
  if (long < 1) return
  const way = wayFrom(from, to, 1)
  const at = (along: number, beside: number): [number, number] => [from.x + way.x * along - way.y * beside, (from.y + way.y * along + way.x * beside) * SLANT]
  const area = (length: number): void => {
    g.beginPath()
    for (const [along, beside] of [[0, -radius], [length, -radius], [length, radius], [0, radius]] as const) g.lineTo(...at(along, beside))
    g.closePath()
  }
  g.fillStyle = color
  g.globalAlpha = 0.16
  area(long)
  g.fill()
  g.globalAlpha = 0.22
  area(long * part)
  g.fill()
  g.globalAlpha = 1
  g.strokeStyle = color
  g.lineWidth = 2.5
  if (dashed) g.setLineDash([10, 7])
  area(long)
  g.stroke()
  g.setLineDash([])
  g.globalAlpha = 0.75
  g.lineWidth = 5
  for (let along = 45; along < long; along += 60) {
    g.beginPath()
    for (const [back, beside] of [[-16, -radius * 0.45], [0, 0], [-16, radius * 0.45]] as const) g.lineTo(...at(along + back, beside))
    g.stroke()
  }
  g.globalAlpha = 1
}

/** A Volley or a Breakthrough on its way: it fills up until it comes. */
export function drawStrike(g: G, zone: View['zones'][number], view: View): void {
  if (zone.ability !== 'volley' && zone.ability !== 'breakthrough') return
  const color = zone.team === view.you.team ? OURS : RED
  const part = Math.max(0, Math.min(1, 1 - (zone.from - view.tick) / TICKS_PER_SECOND / ARMY_ABILITIES[zone.ability].delay))
  if (zone.ability === 'breakthrough') {
    if (zone.to) strip(g, zone, zone.to, zone.radius, color, part)
    return
  }
  circle(g, zone, zone.radius, color, 0.14)
  circle(g, zone, zone.radius * part, color, 0.18)
}

/** One wave of a Volley coming down. The places are the same for everyone. */
export function drawArrows(g: G, at: Point, radius: number, part: number): void {
  g.lineCap = 'round'
  for (let i = 0; i < 26; i++) {
    const angle = i * 2.399
    const out = radius * Math.sqrt((i + 0.5) / 26) * 0.95
    const x = at.x + Math.cos(angle) * out
    const y = (at.y + Math.sin(angle) * out) * SLANT
    const up = Math.max(0, 1 - part * 2.5 - (i % 5) * 0.06) * 150
    g.globalAlpha = part < 0.6 ? 1 : (1 - part) / 0.4
    g.strokeStyle = '#2b2118'
    g.lineWidth = 4
    g.beginPath()
    g.moveTo(x + up * 0.2, y - up)
    g.lineTo(x + up * 0.2 + 5, y - up - 24)
    g.stroke()
    g.strokeStyle = '#ffe9b8'
    g.lineWidth = 2
    g.stroke()
  }
  g.lineCap = 'butt'
  g.globalAlpha = 1
}

/** While one is being aimed: gold where it can be done, and red where it can't. */
export function drawArmyAim(g: G, { view }: Known, has: Selection['has'], motion: Motion, ability: ArmyAbility, at: Point | null, now: number): void {
  if (!at) return
  const { those, lacks } = partIn(view, has, ability, at)
  if (ability === 'volley') circle(g, at, ARMY_ABILITIES.volley.radius, lacks ? RED : GOLD, 0.14, true)
  else if (ability === 'breakthrough') {
    if (lacks) return
    const from = middleOf(those.map((it) => motion.position(it, now)))
    const way = wayFrom(from, at, view.you.team === 0 ? 1 : -1)
    const { length, radius } = ARMY_ABILITIES.breakthrough
    strip(g, from, { x: from.x + way.x * length, y: from.y + way.y * length }, radius, GOLD, 0, true)
  } else if (ability === 'markTarget') circle(g, at, 16, GOLD, 0.2)
}

const UNDER_SIGNS: Readonly<Record<UnderNow, { sign: Sign; color: string }>> = {
  rush: { sign: signFor('rush'), color: '#ffb04a' }, skyward: { sign: signFor('skyward'), color: '#9fd0ff' }, patchUp: { sign: signFor('patchUp'), color: '#8dffb6' },
  standFast: { sign: signFor('standFast'), color: '#e8ddc8' }, breakthrough: { sign: signFor('breakthrough'), color: '#ffb04a' }, marked: { sign: signFor('markTarget'), color: RED },
}
function signFor(ability: ArmyAbility): Sign {
  const icon = ABILITY_ICONS[ability]
  return 'sign' in icon ? icon.sign : 'bang'
}
const PLATE = { left: 13, up: 13, right: 13, down: 13 }

/** What the Army's abilities do to it now, side by side above its head: the same signs as on the buttons. */
export function drawUnder(g: G, { under, kind }: Seen, at: Point): void {
  if (!under?.length) return
  const y = at.y * SLANT - heightOf(kind) - 21
  under.forEach((it, i) => {
    const { sign: icon, color } = UNDER_SIGNS[it]
    stamp(g, `under ${it}`, PLATE, 0, (to) => {
      to.fillStyle = 'rgba(13,15,18,.85)'
      to.beginPath()
      to.arc(0, 0, 11, 0, Math.PI * 2)
      to.fill()
      to.strokeStyle = color
      to.lineWidth = 1.5
      to.stroke()
      to.scale(0.62, 0.62)
      to.translate(-12, -12)
      to.fillStyle = color
      to.fill(new Path2D(SIGNS[icon]))
    }, at.x + (i - (under.length - 1) / 2) * 23, y)
  })
}

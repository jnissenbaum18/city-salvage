// Short-lived marks of what this Team witnessed. Nothing here is invented: it's all from the View's events.

import { ABILITIES, isMade, MADE } from '../sim/content/abilities.ts'
import { isArmyAbility } from '../sim/content/army-abilities.ts'
import type { EntityId, Point } from '../sim/basics.ts'
import type { GearId } from '../sim/content/gear.ts'
import { isHero } from '../sim/content/heroes.ts'
import { kindOf } from '../sim/content/kinds.ts'
import type { View } from '../sim/view.ts'
import { drawArrows } from './army-abilities.ts'
import { SHOOTS_FROM } from './heard.ts'
import { SLANT, sideLook } from './look.ts'
import { drawFlagEvent } from './flag-marks.ts'
import { drawRecallEvent } from './recall-marks.ts'
import { drawChestEvent } from './relic-marks.ts'

type Event = View['events'][number]

const countOf = (gear: readonly GearId[], one: GearId): number => gear.filter((it) => it === one).length

function lifeOf(event: Event): number {
  if (event.type === 'shot') return 160
  if (event.type === 'fell') return 500
  if (event.type === 'landed') return 600
  if (event.type === 'relic' || event.type === 'find') return 900
  if (event.type === 'recall' || event.type === 'flag') return 700
  return 400
}

export function createEffects() {
  let live: { event: Event; since: number; life: number }[] = []
  let alarms: { at: Point; since: number }[] = []
  let upgraded: { at: Point; since: number }[] = []
  let looks = new Map<EntityId, { look: string; gear: readonly GearId[] }>()

  return {
    clear(): void {
      live = []
      upgraded = []
      alarms = []
      looks = new Map()
    },
    noticeAlarms(events: readonly Event[], now: number): void {
      for (const event of events) if (event.type === 'alarm') alarms.push({ at: event.at, since: now })
    },
    /** Where it was under attack lately, for the minimap. */
    alarms(now: number): readonly { at: Point }[] {
      alarms = alarms.filter(({ since }) => now - since < ALARM_MS)
      return alarms
    },
    /** On buying an upgrade, a burst on whatever got better. */
    noticeUpgrades(view: View | null, now: number): void {
      const next: typeof looks = new Map()
      for (const { id, x, y, tier, marks, gear = [] } of view?.entities ?? []) {
        const look = `${tier} ${marks}`
        const before = looks.get(id)
        if (before && (before.look !== look || gear.some((it) => countOf(gear, it) > countOf(before.gear, it)))) upgraded.push({ at: { x, y }, since: now })
        next.set(id, { look, gear })
      }
      looks = next
    },
    add(events: readonly Event[], now: number): void {
      for (const event of events) if (event.type !== 'alarm') live.push({ event, since: now, life: lifeOf(event) })
    },
    draw(g: CanvasRenderingContext2D, now: number): void {
      live = live.filter(({ since, life }) => now - since < life)
      for (const { event, since, life } of live) drawOne(g, event, (now - since) / life, now)
      upgraded = upgraded.filter(({ since }) => now - since < UPGRADE_MS)
      for (const { at, since } of upgraded) sparkle(g, at, (now - since) / UPGRADE_MS)
    },
  }
}

const ALARM_MS = 8000
const UPGRADE_MS = 900

function sparkle(g: CanvasRenderingContext2D, at: Point, part: number): void {
  g.strokeStyle = `rgba(255,226,122,${1 - part})`
  g.lineWidth = 3
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2
    const near = 12 + part * 30
    const x = Math.cos(angle)
    const y = Math.sin(angle) * SLANT
    g.beginPath()
    g.moveTo(at.x + x * near, at.y * SLANT - part * 30 + y * near)
    g.lineTo(at.x + x * (near + 12), at.y * SLANT - part * 30 + y * (near + 12))
    g.stroke()
  }
}

export type Effects = ReturnType<typeof createEffects>

function ring(g: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  g.beginPath()
  g.ellipse(x, y * SLANT, radius, radius * SLANT, 0, 0, Math.PI * 2)
}

function drawOne(g: CanvasRenderingContext2D, event: Event, part: number, now: number): void {
  switch (event.type) {
    case 'shot': {
      const { from, to, by, team } = event
      const color = sideLook(team).color
      if (from && to && by && (kindOf(by).attack?.reach ?? 0) > SHOOTS_FROM) {
        const up = by === 'core' ? 84 : kindOf(by).shape === 'building' ? 54 : 18
        const end = Math.min(1, part + 0.4)
        const at = (t: number): [number, number] => [from.x + (to.x - from.x) * t, (from.y + (to.y - from.y) * t) * SLANT - up * (1 - t) - 12 * t]
        g.strokeStyle = team === null ? color : '#eaf4ff'
        g.lineWidth = isHero(by) ? 3 : 4.5
        g.beginPath()
        g.moveTo(...at(part))
        g.lineTo(...at(end))
        g.stroke()
      } else if (to) {
        g.fillStyle = from ? '#fff0c8' : '#ffb36b'
        g.fillRect(to.x - 3, to.y * SLANT - 17, 6 * (1 - part) + 2, 6 * (1 - part) + 2)
      }
      return
    }
    case 'healed': {
      g.fillStyle = `rgba(125,255,170,${1 - part})`
      const y = event.at.y * SLANT - 26 - part * 22
      g.fillRect(event.at.x - 2, y - 6, 4, 12)
      g.fillRect(event.at.x - 6, y - 2, 12, 4)
      return
    }
    case 'relic':
      drawChestEvent(g, event, now, part)
      return
    case 'flag':
      drawFlagEvent(g, event, part)
      return
    case 'recall':
      drawRecallEvent(g, event, part)
      return
    case 'find':
      g.strokeStyle = event.holds === 'boost' ? `rgba(180,242,90,${1 - part})` : `rgba(224,178,108,${1 - part})`
      g.lineWidth = 7 * (1 - part) + 1
      ring(g, event.at.x, event.at.y, (event.big ? 100 : 55) * (0.3 + 0.7 * part))
      g.stroke()
      return
    case 'fell':
      g.fillStyle = `rgba(245,240,225,${0.6 * (1 - part)})`
      ring(g, event.at.x, event.at.y, (event.kind === 'core' ? 70 : event.kind === 'tower' ? 45 : 14) * (0.6 + part))
      g.fill()
      return
    case 'landed':
      g.fillStyle = `rgba(255,${Math.round(170 - part * 90)},70,${0.75 * (1 - part)})`
      ring(g, event.at.x, event.at.y, ABILITIES.meteor.radius * (0.5 + part * 0.5))
      g.fill()
      return
    case 'burst': {
      const { ability, at, radius, team } = event
      if (ability === 'volley') {
        drawArrows(g, at, radius, part)
        return
      }
      const made = isMade(ability) ? MADE[ability] : null
      const helps = made && (made.heal || made.healShare || made.barrier || made.haste || made.mend || made.overclock)
      g.strokeStyle = helps ? '#8dffb6' : sideLook(team).color
      g.fillStyle = helps ? `rgba(141,255,182,${0.28 * (1 - part)})` : `rgba(255,190,110,${0.4 * (1 - part)})`
      g.lineWidth = 6 * (1 - part) + 1
      ring(g, at.x, at.y, Math.max(20, radius) * (0.5 + part * 0.5))
      g.fill()
      g.stroke()
      return
    }
    case 'cast': {
      // the others burst where they are, which is drawn as that
      if (isMade(event.ability) || isArmyAbility(event.ability)) return
      const ability = ABILITIES[event.ability]
      const radius = 'radius' in ability && event.ability !== 'meteor' ? ability.radius : 40
      g.strokeStyle = event.ability === 'warCry' || event.ability === 'rage' ? '#ff9d3c' : sideLook(event.team).color
      g.lineWidth = 7 * (1 - part) + 1
      ring(g, event.at.x, event.at.y, radius * (0.3 + 0.7 * part))
      g.stroke()
    }
  }
}

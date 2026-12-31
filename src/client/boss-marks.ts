// What comes to be fought over: the big monster, or in his own match the monster lord and his little boss. Where, when, and what he says.

import { TICKS_PER_SECOND } from '../sim/basics.ts'
import { kindOf } from '../sim/content/kinds.ts'
import { LORD } from '../sim/content/lord.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { Known } from '../sim/shared/known.ts'
import { bossHere, nextBoss, warningOf, type BossNews } from '../sim/shared/lord.ts'
import type { Grid } from '../sim/map/shape.ts'
import type { View } from '../sim/view.ts'
import { SLANT } from './look.ts'
import { label, type G } from './paint.ts'

const COLOR = '#d6a2ff'
const PALE = '#e3c0ff'

/** In his own match the big monster is the monster lord. */
export const bossName = (view: Pick<View, 'lord'>, kind: BossNews['kind']): string => (view.lord && kind === 'bigMonster' ? 'Monster lord' : kindOf(kind).name)

/** For the clock: seconds until the next one comes, or 0 and `here`. */
export function bossClock(view: View, map: Grid): BossNews & { left: number } {
  const boss = nextBoss(view, map)
  return { ...boss, left: boss.here ? 0 : Math.max(0, Math.ceil((boss.at - view.tick) / TICKS_PER_SECOND)) }
}

/** On the map: a ring where it will stand, from when both Teams are told. */
export function drawBossDue(g: G, { view, map }: Known, now: number): void {
  const { here, left, where, kind } = bossClock(view, map)
  if (here || !where || left > warningOf(view, kind)) return
  g.strokeStyle = COLOR
  g.lineWidth = 2.5
  const radius = 90 + Math.sin(now / 200) * 8
  g.beginPath()
  g.ellipse(where.x, where.y * SLANT, radius, radius * SLANT, 0, 0, Math.PI * 2)
  g.stroke()
  label(g, `${bossName(view, kind)} in ${left}`, where.x, where.y * SLANT, PALE, 15)
}

export function drawBossOnMinimap(g: G, { view, map }: Known, scale: number, now: number): void {
  const next = bossClock(view, map)
  const due = !next.here && next.where && next.left <= warningOf(view, next.kind) ? next.where : null
  for (const at of [bossHere(view, map)?.where, due]) {
    if (!at) continue
    g.strokeStyle = PALE
    g.lineWidth = 2
    g.beginPath()
    g.arc(at.x * scale, at.y * scale, 5 + ((now / 120) % 7), 0, Math.PI * 2)
    g.stroke()
  }
}

type Note = { text: string; bad: boolean }
const says = (text: string): Note => ({ text: `Monster lord: "${text}"`, bad: true })

/** What the lord says when a View differs from the one before. Only in his own match. */
function lordNotes(before: View, view: View): Note[] {
  const [was, now] = [before.lord, view.lord]
  if (!was || !now) return []
  const notes: Note[] = []
  const passed = (tick: number): boolean => before.tick < tick && view.tick >= tick
  if (now.minions.sent > 0 && was.minions.sent === 0) notes.push(says('Get off my land.'))
  if (!now.little.done && passed(now.little.at - LORD.little.warning * TICKS_PER_SECOND)) notes.push(says('My guard will deal with you.'))
  if (now.little.here && !was.little.here) notes.push(says('My guard is here.'))
  const [lord, old] = [view.bigMonster, before.bigMonster]
  if (!lord.here && passed(lord.backAt - LORD.lord.warning * TICKS_PER_SECOND)) notes.push(says(lord.fallen ? 'I am coming back.' : 'Enough. I am coming myself.'))
  if (lord.here && !old.here) notes.push(says(lord.fallen ? 'Again.' : 'I am here.'))
  const ours = (team: number | null): boolean => team === view.you.team
  if (now.little.done && !was.little.done && now.little.lastKilledBy !== null)
    notes.push({ text: `${ours(now.little.lastKilledBy) ? 'You' : 'The other Team'} beat the little boss`, bad: !ours(now.little.lastKilledBy) })
  if (lord.fallen > old.fallen) {
    notes.push(says('This is not over.'))
    if (lord.lastKilledBy !== null) notes.push({ text: `${ours(lord.lastKilledBy) ? 'You' : 'The other Team'} beat the monster lord`, bad: !ours(lord.lastKilledBy) })
  }
  return notes
}

/** What to say of the bosses when a View differs from the one before. */
export function bossNotes(before: View, view: View): Note[] {
  if (view.lord) return lordNotes(before, view)
  const [now, was] = [view.bigMonster, before.bigMonster]
  const notes: Note[] = []
  const warnAt = now.backAt - TUNING.bigMonster.warning * TICKS_PER_SECOND
  if (!now.here && before.tick < warnAt && view.tick >= warnAt) notes.push({ text: `The big monster comes in ${TUNING.bigMonster.warning}s`, bad: false })
  if (now.here && !was.here) notes.push({ text: 'The big monster is in the middle', bad: true })
  if (now.fallen > was.fallen && now.lastKilledBy !== null) notes.push(now.lastKilledBy === view.you.team
    ? { text: 'You killed the big monster: more damage, to buildings most of all', bad: false }
    : { text: 'The other Team killed the big monster: they hit harder, buildings most of all', bad: true })
  return notes
}

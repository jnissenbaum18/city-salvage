// Where this Team's next wave comes from: on the minimap, on the map, and in words. All of it is from the View.

import { TICKS_PER_SECOND, type Point } from '../sim/basics.ts'
import { worldSize } from '../sim/map/shape.ts'
import type { Known } from '../sim/shared/known.ts'
import type { View } from '../sim/view.ts'
import { SLANT } from './look.ts'
import { label, type G } from './paint.ts'

const COLOR = '#ff8f3c'

/** Seconds until the wave that's coming sets out, 0 once it has, or null if none is. */
function dueIn({ tick, wave }: View): number | null {
  return wave.coming && Math.max(0, Math.ceil((wave.coming.at - tick) / TICKS_PER_SECOND))
}

/** For the clock: seconds until the next sets out, 0 while one is on its way to you, and whether that's soon. */
export function waveClock(view: View): { left: number; soon: boolean } {
  const due = dueIn(view)
  return due === null ? { left: Math.max(0, Math.ceil((view.wave.at - view.tick) / TICKS_PER_SECOND)), soon: false } : { left: due, soon: true }
}

/** What to say when a View differs from the one before. */
export function waveNote(before: View, view: View): string | null {
  const [was, now] = [dueIn(before), dueIn(view)]
  if (now === null) return null
  if (was === null && now > 0) return `Monsters set out for your base in ${now}s`
  if (was !== null && was > 0 && now === 0) return 'Monsters are on their way to your base'
  return null
}

const coreOf = ({ buildings, view }: Known): Point | undefined => buildings.find((it) => it.kind === 'core' && it.team === view.you.team)

/** An arrow from where they set out toward the Core, moving the way they go. */
export function drawWaveOnMinimap(g: G, known: Known, scale: number, now: number): void {
  const { coming } = known.view.wave
  const core = coreOf(known)
  if (!coming || !core) return
  const from = { x: coming.from.x * scale, y: coming.from.y * scale }
  const angle = Math.atan2(core.y * scale - from.y, core.x * scale - from.x)
  const length = Math.hypot(core.x * scale - from.x, core.y * scale - from.y) * 0.72
  g.save()
  g.translate(from.x, from.y)
  g.strokeStyle = g.fillStyle = COLOR
  g.lineWidth = 2
  g.beginPath()
  g.arc(0, 0, 4 + ((now / 120) % 7), 0, Math.PI * 2)
  g.stroke()
  // before its Lair is found, all it knows is that they come to its Core
  if (length < 4) {
    g.restore()
    return
  }
  g.rotate(angle)
  g.setLineDash([5, 4])
  g.lineDashOffset = -now / 60
  g.beginPath()
  g.moveTo(5, 0)
  g.lineTo(length - 6, 0)
  g.stroke()
  g.beginPath()
  g.moveTo(length + 2, 0)
  g.lineTo(length - 7, -5)
  g.lineTo(length - 7, 5)
  g.fill()
  g.restore()
}

/** On the map: a ring where they'll be, until they are. */
export function drawWaveDue(g: G, { view, map }: Known, now: number): void {
  const due = dueIn(view)
  if (!view.wave.coming || !due) return
  const { x, y } = view.wave.coming.from
  g.strokeStyle = COLOR
  g.lineWidth = 2.5
  const radius = 80 + Math.sin(now / 200) * 8
  g.beginPath()
  g.ellipse(x, y * SLANT, radius, radius * SLANT, 0, 0, Math.PI * 2)
  g.stroke()
  // on the side with more map
  const above = y > worldSize(map).height / 2
  label(g, `Wave in ${due}`, x, y * SLANT + (above ? -8 : 14), '#ffc79a', 15)
}

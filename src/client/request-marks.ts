// Where teammates want help: a shield in the asker's color on the map and the minimap, and all of the line when it's a Belt.

import type { Point } from '../sim/basics.ts'
import { buildingOf } from '../sim/content/kinds.ts'
import { beltsThrough } from '../sim/shared/belts.ts'
import type { Known } from '../sim/shared/known.ts'
import { centreOf, tileUnder } from '../sim/shared/tiles.ts'
import type { SeenRequest, View } from '../sim/view.ts'
import { ownerLook, SLANT } from './look.ts'
import type { G } from './paint.ts'
import { SIGNS } from './talent-icons.ts'

export type HelpMark = { at: Point; color: string; going: boolean; belts: Point[] }

function beltsOf(known: Known, { at, building }: SeenRequest): Point[] {
  const thing = known.buildings.find((it) => it.id === building)
  if (!at || !thing || !buildingOf(thing.kind).flat) return []
  const { width } = known.map
  return beltsThrough(known.lines(), tileUnder(known.map, at)).map((tile) => centreOf(known.map, 'belt', { x: tile % width, y: Math.floor(tile / width) }))
}

let last: { view: View; marks: HelpMark[] } | null = null

/** What you said you can't do isn't marked for you. Worked out once for each View. */
export function helpMarks(known: Known): HelpMark[] {
  const { view, me } = known
  if (last?.view === view) return last.marks
  const marks = view.requests.flatMap((request): HelpMark[] => {
    const { need, at, asks, cant, onIt } = request
    if (need !== null || !at || (cant.includes(me.id) && !asks.some(({ by }) => by === me.id))) return []
    return [{ at, color: ownerLook(view, view.you.team, asks[0]!.by).color, going: onIt.length > 0, belts: beltsOf(known, request) }]
  })
  last = { view, marks }
  return marks
}

/** On the ground, under whoever stands there: every Belt of the line. */
export function drawHelpLines(g: G, known: Known, now: number): void {
  const { tile } = known.map
  for (const { belts, color } of helpMarks(known)) {
    const half = tile / 2
    for (const { x, y } of belts) {
      const left = x - half
      const top = (y - half) * SLANT
      g.globalAlpha = 0.34 + Math.sin(now / 260) * 0.1
      g.fillStyle = color
      g.fillRect(left, top, tile, tile * SLANT)
      g.globalAlpha = 1
      g.strokeStyle = '#fff'
      g.lineWidth = 1.5
      g.strokeRect(left + 1, top + 1, tile - 2, tile * SLANT - 2)
    }
  }
}

const shieldShape = typeof Path2D === 'undefined' ? null : new Path2D(SIGNS.shield)

function shield(g: G, x: number, y: number, size: number, color: string): void {
  if (!shieldShape) return
  g.save()
  g.translate(x - size / 2, y - size / 2)
  g.scale(size / 24, size / 24)
  g.lineJoin = 'round'
  g.lineWidth = 5
  g.strokeStyle = '#10141c'
  g.stroke(shieldShape)
  g.lineWidth = 2
  g.fillStyle = color
  g.fill(shieldShape)
  g.strokeStyle = '#fff'
  g.stroke(shieldShape)
  g.restore()
}

/** Over everything: the shield, and a ring that stops moving once someone is on it. */
export function drawHelp(g: G, known: Known, now: number): void {
  for (const { at, color, going } of helpMarks(known)) {
    const radius = going ? 46 : 38 + ((now / 28) % 26)
    g.strokeStyle = color
    g.lineWidth = 3
    g.globalAlpha = going ? 0.9 : 1 - (radius - 38) / 34
    g.beginPath()
    g.ellipse(at.x, at.y * SLANT, radius, radius * SLANT, 0, 0, Math.PI * 2)
    g.stroke()
    g.globalAlpha = 1
    shield(g, at.x, at.y * SLANT - 46, 34, color)
  }
}

export function drawHelpOnMinimap(g: G, known: Known, scale: number, now: number): void {
  const size = Math.max(2, known.map.tile * scale)
  for (const { at, color, going, belts } of helpMarks(known)) {
    g.fillStyle = '#fff'
    for (const { x, y } of belts) g.fillRect(x * scale - size / 2, y * scale - size / 2, size, size)
    if (!going) {
      g.strokeStyle = color
      g.lineWidth = 2
      g.beginPath()
      g.arc(at.x * scale, at.y * scale, 6 + ((now / 130) % 8), 0, Math.PI * 2)
      g.stroke()
    }
    shield(g, at.x * scale, at.y * scale, 14, color)
  }
}

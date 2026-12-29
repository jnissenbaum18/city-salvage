// What's being trained, at a glance: a strip above the minimap, and pictures above the buildings on the map.
// It's all from what the View says is inside your own Team's buildings.

import type { EntityId, PlayerId } from '../sim/basics.ts'
import { bodyOf, buildingOf, type BodyKind, type BuildingKind } from '../sim/content/kinds.ts'
import { trainingSpeed } from '../sim/shared/training.ts'
import type { Inside, Seen, View } from '../sim/view.ts'
import { drawBody } from './body-shapes.ts'
import { button, createPanel, el } from './dom.ts'
import { heightOf, ownerLook, type Look } from './look.ts'
import type { G } from './paint.ts'
import { inDetail, isSimple, onRestyle } from './stamps.ts'

/** One Player's Units of one kind at one place. */
export type TrainingEntry = {
  at: EntityId
  place: string
  kind: BodyKind
  by: PlayerId
  /** The ones being trained, by id. Empty if they all wait. */
  training: number[]
  /** Seconds until the next is out, and how much of it is done, 0 to 1. Null if they all wait. */
  left: number | null
  done: number
  waiting: number
}

type Job = Inside['jobs'][number]

/** How much of a job is done. The seconds left are rounded up, so this is where it gets to within the second. */
export function doneOf(view: View, at: Seen, { kind, by, left }: Job): number {
  const picks = view.players.find((player) => player.id === by)?.picks ?? []
  const full = (bodyOf(kind).time ?? 1) / trainingSpeed(picks, at.hasted)
  return Math.min(1, Math.max(0, (full - left + 1) / full))
}

/**
 * What the strip shows: nothing until something of yours is training or waiting. Then yours at every place, and
 * your teammates' at the Core, each beside yours of the same kind because it may be what yours waits for.
 */
export function trainingOf(view: View): TrainingEntry[] {
  const me = view.you.player
  const places = view.entities.filter((it) => it.team === view.you.team && it.inside && buildingOf(it.kind as BuildingKind).trains)
  if (!places.some((it) => it.inside!.jobs.some((job) => job.by === me))) return []
  const mine = places.filter((it) => it.owner === me)
  const entries: TrainingEntry[] = []
  for (const it of [...places.filter((it) => it.owner === null), ...mine]) {
    const { name } = buildingOf(it.kind as BuildingKind)
    const place = it.owner !== null && mine.length > 1 ? `${name} ${mine.indexOf(it) + 1}` : name
    const { jobs } = it.inside!
    for (const kind of new Set(jobs.map((job) => job.kind))) {
      const ofKind = jobs.filter((job) => job.kind === kind)
      for (const by of new Set(ofKind.map((job) => job.by))) {
        const theirs = ofKind.filter((job) => job.by === by)
        const training = theirs.filter((job) => job.training)
        const next = training.reduce<Job | null>((best, job) => (best && best.left <= job.left ? best : job), null)
        entries.push({
          at: it.id, place, kind, by,
          training: training.map((job) => job.id),
          left: next && next.left,
          done: next ? doneOf(view, it, next) : 0,
          waiting: theirs.length - training.length,
        })
      }
    }
  }
  return entries
}

const PICTURE = 24
const pictures = new Map<string, string>()
onRestyle(() => pictures.clear())

/** Drawn small enough to fit this height, standing at a place. */
function drawSmall(g: G, kind: BodyKind, look: Look, x: number, base: number, height: number): void {
  const scale = height / Math.max(30, heightOf(kind) + 4)
  g.save()
  g.translate(x, base)
  g.scale(scale, scale)
  drawBody(g, kind, look, 1, 0, 0, 0)
  g.restore()
}

function pictureOf(kind: BodyKind, look: Look): string {
  const key = `${kind} ${look.color}`
  let picture = pictures.get(key)
  if (!picture) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = PICTURE * 2
    const g = canvas.getContext('2d')!
    g.scale(2, 2)
    inDetail(2.2, () => drawSmall(g, kind, look, PICTURE / 2, PICTURE - 3, PICTURE - 3))
    pictures.set(key, (picture = canvas.toDataURL()))
  }
  return picture
}

/** More than this would reach what's at the top left, on a small screen. */
const MOST_ROWS = 7

export function createTrainingStrip(box: HTMLElement, select: (id: EntityId) => void) {
  const show = createPanel(box)
  let moving: { left: HTMLElement; fill: HTMLElement }[] = []

  return (view: View): void => {
    const entries = trainingOf(view)
    const shown = entries.slice(0, MOST_ROWS)
    box.hidden = shown.length === 0
    // rebuilt only when what's in it changes. The seconds and the bars move by themselves
    const fixed = shown.map(({ left, done, ...rest }) => rest)
    show([fixed, entries.length, isSimple()], () => {
      moving = []
      const made: HTMLElement[] = []
      let last: EntityId | null = null
      for (const { at, place, kind, by, training, waiting } of shown) {
        if (at !== last) made.push(el('small', '', place))
        last = at
        const { name } = bodyOf(kind)
        const theirs = by === view.you.player ? null : (view.players.find((player) => player.id === by)?.name ?? '')
        const look = ownerLook(view, view.you.team, by)
        const picture = el('img')
        picture.src = pictureOf(kind, look)
        picture.alt = name
        const left = el('b')
        const fill = el('i')
        const row = button(
          theirs === null ? 'training' : 'training theirs', () => select(at),
          picture, el('span', '', theirs ?? `${training.length > 1 ? `${training.length} ` : ''}${name}${training.length > 1 ? 's' : ''}`), left,
          waiting > 0 && el('em', '', training.length ? `+${waiting}` : `${waiting} wait${waiting > 1 ? '' : 's'}`), fill,
        )
        row.style.borderLeftColor = look.color
        const words = [training.length > 0 && `${training.length} training`, waiting > 0 && `${waiting} waiting`].filter(Boolean).join(', ')
        row.title = `${theirs === null ? 'Your' : `${theirs}'s`} ${name}${training.length + waiting > 1 ? 's' : ''} at the ${place}: ${words}. Click to see the queue${theirs === null ? ', or to cancel' : ''}`
        moving.push({ left, fill })
        made.push(row)
      }
      if (entries.length > shown.length) made.push(el('small', '', `and ${entries.length - shown.length} more`))
      return made
    })
    shown.forEach(({ left, done }, i) => {
      const { left: seconds, fill } = moving[i]!
      const text = left === null ? '' : `${left}s`
      if (seconds.textContent !== text) seconds.textContent = text
      fill.style.width = `${Math.round(done * 100)}%`
    })
  }
}

/** Above a Core or Barracks of your Team's: each Unit being trained there, over how far along it is. */
export function drawTraining(g: G, view: View, entity: Seen, top: number): void {
  const jobs = entity.inside?.jobs.filter((job) => job.training) ?? []
  const wide = 24
  jobs.forEach((job, i) => {
    const x = entity.x + (i - (jobs.length - 1) / 2) * (wide + 3)
    g.fillStyle = 'rgba(10,14,22,.75)'
    g.fillRect(x - wide / 2, top - 32, wide, 30)
    drawSmall(g, job.kind, ownerLook(view, entity.team, job.by), x, top - 9, 21)
    g.fillStyle = '#ffd23f'
    g.fillRect(x - wide / 2 + 1, top - 6, (wide - 2) * doneOf(view, entity, job), 3)
  })
}

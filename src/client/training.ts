// What's being trained: at each place, for the Army's panel, and as pictures above the buildings on the map.
// It's all from what the View says is inside your own Team's buildings.

import type { EntityId, PlayerId } from '../sim/basics.ts'
import { bodyOf, buildingOf, type BodyKind, type BuildingKind } from '../sim/content/kinds.ts'
import { trainsAt } from '../sim/shared/roles.ts'
import { trainingSpeed } from '../sim/shared/training.ts'
import type { Inside, Seen, View } from '../sim/view.ts'
import { drawBody } from './body-shapes.ts'
import { roleOf } from './panels.ts'
import { heightOf, ownerLook, type Look } from './look.ts'
import type { G } from './paint.ts'

/** One Player's Units of one kind at one place. */
export type TrainingEntry = {
  kind: BodyKind
  by: PlayerId
  /** The ones being trained, by id. Empty if they all wait. */
  training: number[]
  /** Seconds until the next is out, and how much of it is done, 0 to 1. Null if they all wait. */
  left: number | null
  done: number
  waiting: number
}

/** Somewhere you can train: the Core, a Barracks of yours, or with Roles any of your Team's. */
export type TrainingPlace = { at: EntityId; kind: BuildingKind; name: string; entries: TrainingEntry[] }

type Job = Inside['jobs'][number]

/** How much of a job is done. The seconds left are rounded up, so this is where it gets to within the second. */
export function doneOf(view: View, at: Seen, { kind, by, left }: Job): number {
  const picks = view.players.find((player) => player.id === by)?.picks ?? []
  const full = (bodyOf(kind).time ?? 1) / trainingSpeed(picks, at.hasted)
  return Math.min(1, Math.max(0, (full - left + 1) / full))
}

/** Every place you can train at, busy or not. At the Core it says what teammates train too, because yours of that kind waits for theirs. */
export function placesToTrain(view: View): TrainingPlace[] {
  const me = { id: view.you.player, team: view.you.team, role: roleOf(view) }
  const places = view.entities.filter((it) => it.inside && (it.built ?? 1) >= 1 && buildingOf(it.kind as BuildingKind).trains && trainsAt(me, it))
  const mine = places.filter((it) => it.owner !== null)
  return [...places.filter((it) => it.owner === null), ...mine].map((it) => {
    const { name } = buildingOf(it.kind as BuildingKind)
    const { jobs } = it.inside!
    const entries: TrainingEntry[] = []
    for (const kind of new Set(jobs.map((job) => job.kind))) {
      const ofKind = jobs.filter((job) => job.kind === kind)
      for (const by of new Set(ofKind.map((job) => job.by))) {
        const theirs = ofKind.filter((job) => job.by === by)
        const training = theirs.filter((job) => job.training)
        const next = training.reduce<Job | null>((best, job) => (best && best.left <= job.left ? best : job), null)
        entries.push({
          kind, by,
          training: training.map((job) => job.id),
          left: next && next.left,
          done: next ? doneOf(view, it, next) : 0,
          waiting: theirs.length - training.length,
        })
      }
    }
    return { at: it.id, kind: it.kind as BuildingKind, name: it.owner !== null && mine.length > 1 ? `${name} ${mine.indexOf(it) + 1}` : name, entries }
  })
}

/** What a place shows of yours: the one that's out next, and how many more there are. Null if it's idle. */
export function nextOut({ entries }: TrainingPlace, me: PlayerId): { entry: TrainingEntry; more: number } | null {
  const yours = entries.filter((entry) => entry.by === me)
  if (!yours.length) return null
  const entry = yours.reduce((best, it) => ((it.left ?? Infinity) < (best.left ?? Infinity) ? it : best))
  return { entry, more: yours.reduce((sum, it) => sum + it.training.length + it.waiting, 0) - 1 }
}

/** Drawn small enough to fit this height, standing at a place. */
function drawSmall(g: G, kind: BodyKind, look: Look, x: number, base: number, height: number): void {
  const scale = height / Math.max(30, heightOf(kind) + 4)
  g.save()
  g.translate(x, base)
  g.scale(scale, scale)
  drawBody(g, kind, look, 1, 0, 0, 0)
  g.restore()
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

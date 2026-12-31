// The neutral monsters, drawn from pictures of 3D models taken in Blender: docs/character-models.md. They're Thornbeasts, animals of
// the land that bristle with the thorns shutting the crossings. An attack is seen coming: eyes turn orange and a claw goes up.

import type { EntityId, Point } from '../sim/basics.ts'
import { bodyOf, type BodyKind, type Kind } from '../sim/content/kinds.ts'
import type { Seen, View } from '../sim/view.ts'
import { MOMENTS, momentOf, newPose, rowFor, type MonsterPose } from './monster-moments.ts'
import { MONSTERS } from './pictures/monsters-layout.ts'
import { isSimple, restyle, type G } from './stamps.ts'

/** A hit starts where its monster stood when the View was made. */
const NEAR = 30

// made as it loads: the scenarios read this file without a browser
let sheet: HTMLImageElement
let ready = false

/** Nothing waits for them: until they're here, monsters look as before. */
export async function loadMonsterPictures(): Promise<void> {
  sheet = new Image()
  sheet.src = '/monsters.webp'
  try {
    await sheet.decode()
    ready = true
    restyle()
  } catch {
    console.warn('No pictures of the monsters')
  }
}

/** Simple graphics keep the shapes from before. */
export const hasMonsterPictures = (kind: string): boolean => ready && !isSimple() && kind in MONSTERS

function show(g: G, kind: Kind, row: number, moment: number, x: number, y: number): void {
  const { detail, cells } = MONSTERS[kind]!
  const [fromX, fromY, width, height, left, up] = cells[row * MOMENTS + moment]!
  g.drawImage(sheet, fromX, fromY, width, height, x + left, y + up, width / detail, height / detail)
}

export function createMonsterPictures() {
  const poses = new Map<EntityId, MonsterPose>()

  return {
    /** Whoever a hit came from strikes: the nearest of its kind that isn't striking for another hit already. */
    notice(view: View | null, now: number): void {
      const monsters = (view?.entities ?? []).filter((it) => it.kind in MONSTERS)
      const struck = new Set<EntityId>()
      for (const event of view?.events ?? []) {
        if (event.type !== 'shot' || !event.from || !event.by || !(event.by in MONSTERS)) continue
        const { from, by } = event
        let nearest: Seen | null = null
        let away = NEAR
        for (const it of monsters) {
          const far = Math.hypot(it.x - from.x, it.y - from.y)
          if (it.kind === by && far < away && !struck.has(it.id)) [nearest, away] = [it, far]
        }
        if (!nearest) continue
        struck.add(nearest.id)
        const pose = poses.get(nearest.id)
        if (pose) pose.struckAt = now
      }
      const here = new Set(monsters.map((it) => it.id))
      for (const id of poses.keys()) if (!here.has(id)) poses.delete(id)
    },
    draw(g: G, entity: Seen, at: Point, slant: number, now: number): void {
      const pose = poses.get(entity.id) ?? newPose(at.x, at.y)
      poses.set(entity.id, pose)
      const step = Math.hypot(at.x - pose.x, at.y - pose.y)
      if (step > 0.05) {
        pose.walked += step
        pose.movedAt = now
      }
      pose.x = at.x
      pose.y = at.y
      pose.row = rowFor(pose.row, entity.facing)
      const { attack, girth, radius } = bodyOf(entity.kind as BodyKind)
      show(g, entity.kind, pose.row, momentOf(pose, now, (girth ?? radius) * 2.6, (attack?.cooldown ?? 1) * 1000), at.x, at.y * slant)
    },
  }
}

export type MonsterPictures = ReturnType<typeof createMonsterPictures>

// Updates come ten times a second, so everything glides from where it was drawn to where it is now.

import type { EntityId, Point } from '../sim/basics.ts'
import type { Seen, View } from '../sim/view.ts'

/** Nothing walks or leaps this far in one update: it was taken there, by a recall. */
const TAKEN = 700
const GLIDE_MS = 110 // a little over one update, so a late one doesn't stutter

type Glide = { from: Point; to: Point; since: number }

export function createMotion() {
  let glides = new Map<EntityId, Glide>()

  const at = (glide: Glide, now: number): Point => {
    const part = Math.min(1, (now - glide.since) / GLIDE_MS)
    return { x: glide.from.x + (glide.to.x - glide.from.x) * part, y: glide.from.y + (glide.to.y - glide.from.y) * part }
  }

  return {
    update(view: View | null, now: number): void {
      const next = new Map<EntityId, Glide>()
      for (const { id, x, y } of view?.entities ?? []) {
        const known = glides.get(id)
        const old = known && Math.hypot(known.to.x - x, known.to.y - y) < TAKEN ? known : undefined
        // something just come into sight appears where it is, rather than gliding from where it was last seen
        next.set(id, { from: old ? at(old, now) : { x, y }, to: { x, y }, since: now })
      }
      glides = next
    },
    position(entity: Seen, now: number): Point {
      const glide = glides.get(entity.id)
      return glide ? at(glide, now) : entity
    },
  }
}

export type Motion = ReturnType<typeof createMotion>

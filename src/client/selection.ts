// What's selected: only ever your own, and only what's still there.

import type { EntityId, Point } from '../sim/basics.ts'
import { kindOf, type BodyKind, type Kind } from '../sim/content/kinds.ts'
import type { View } from '../sim/view.ts'
import { toScreen, type Camera } from './camera.ts'
import { bodyRole, HEIGHT, SLANT } from './look.ts'
import type { Motion } from './motion.ts'

export type Clicked = { id: EntityId; kind: Kind; enemy: boolean; mine: boolean }

/** What's under the pointer: seen things first, then enemy buildings remembered out of sight. */
export function thingAt(view: View, camera: Camera, motion: Motion, tile: number, pointer: Point, now: number): Clicked | null {
  let best: Clicked | null = null
  let bestAway = Infinity
  const consider = (kind: Kind, at: Point, found: Clicked): void => {
    const stats = kindOf(kind)
    const screen = toScreen(camera, at)
    const height = HEIGHT[kind] * camera.zoom
    const wide = (stats.shape === 'body' ? stats.radius + 6 : (stats.size * tile) / 2) * camera.zoom
    const deep = wide * SLANT
    if (Math.abs(pointer.x - screen.x) > wide || pointer.y > screen.y + deep || pointer.y < screen.y - height - (stats.shape === 'body' ? 0 : deep)) return
    // a body in front of a building is the one meant
    const away = Math.hypot(pointer.x - screen.x, pointer.y - (screen.y - height / 2)) + (stats.shape === 'body' ? 0 : 1000)
    if (away >= bestAway) return
    best = found
    bestAway = away
  }
  for (const it of view.entities) {
    consider(it.kind, motion.position(it, now), {
      id: it.id, kind: it.kind,
      enemy: it.team !== view.you.team,
      mine: it.owner === view.you.player && kindOf(it.kind).shape === 'body',
    })
  }
  for (const it of view.remembered) consider(it.kind, it, { id: it.id, kind: it.kind, enemy: true, mine: false })
  return best
}

export function createSelection() {
  let chosen = new Set<EntityId>()
  let lastChampion: EntityId | null = null

  const set = (ids: Iterable<EntityId>, add = false): void => {
    chosen = new Set(add ? [...chosen, ...ids] : ids)
  }

  return {
    ids: (): EntityId[] => [...chosen],
    has: (id: EntityId): boolean => chosen.has(id),
    set,
    toggle(id: EntityId): void {
      if (!chosen.delete(id)) chosen.add(id)
    },
    /** A new View: forget what's gone, and pick up a Champion that has come back. */
    update(view: View | null): void {
      if (!view) {
        chosen.clear()
        lastChampion = null
        return
      }
      const mine = new Set(view.entities.filter((e) => e.owner === view.you.player).map((e) => e.id))
      for (const id of chosen) if (!mine.has(id)) chosen.delete(id)
      const champion = view.you.champion
      if (champion === lastChampion || !mine.has(champion)) return
      lastChampion = champion
      if (chosen.size === 0) chosen.add(champion)
    },
    champion(view: View): void {
      set(view.entities.filter((e) => e.id === view.you.champion).map((e) => e.id))
    },
    army(view: View): void {
      set(view.entities.filter((e) => e.owner === view.you.player && bodyRole(e.kind) === 'army').map((e) => e.id))
    },
    sameKind(view: View, kind: Kind, camera: Camera): void {
      const onScreen = view.entities.filter((e) => {
        if (e.owner !== view.you.player || e.kind !== (kind as BodyKind)) return false
        const at = toScreen(camera, e)
        return at.x >= 0 && at.y >= 0 && at.x <= camera.width && at.y <= camera.height
      })
      set(onScreen.map((e) => e.id))
    },
    box(view: View, camera: Camera, a: Point, b: Point, add: boolean): void {
      const found = view.entities.filter((e) => {
        if (e.owner !== view.you.player || kindOf(e.kind).shape !== 'body') return false
        const at = toScreen(camera, e)
        const top = at.y - HEIGHT[e.kind] * camera.zoom
        return at.x >= Math.min(a.x, b.x) && at.x <= Math.max(a.x, b.x) && at.y >= Math.min(a.y, b.y) && top <= Math.max(a.y, b.y)
      })
      set(found.map((e) => e.id), add)
    },
  }
}

export type Selection = ReturnType<typeof createSelection>

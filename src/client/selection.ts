// What's selected. Several can be picked only of your own Units. Anything in sight can be picked alone, to look at,
// and so can an enemy building that's only remembered, and part of the map.

import type { EntityId, PlayerId, Point, Side } from '../sim/basics.ts'
import { buildingOf, kindOf, type Kind } from '../sim/content/kinds.ts'
import type { View } from '../sim/view.ts'
import { toScreen, type Camera } from './camera.ts'
import { bodyRole, heightOf, SLANT } from './look.ts'
import type { Spot } from './details.ts'
import type { Motion } from './motion.ts'

export type Clicked = { id: EntityId; wreck?: true; kind: Kind; team: Side; enemy: boolean; owner: PlayerId | null; seen: boolean; x: number; y: number }

/** What's under the pointer: seen things first, then enemy buildings remembered out of sight. Flat ones come last. */
export function thingAt(view: View, camera: Camera, motion: Motion, tile: number, pointer: Point, now: number): Clicked | null {
  let best: Clicked | null = null
  let bestAway = Infinity
  const consider = (kind: Kind, at: Point, found: Omit<Clicked, 'x' | 'y'>): void => {
    const stats = kindOf(kind)
    const screen = toScreen(camera, at)
    const body = stats.shape === 'body'
    const flat = stats.shape === 'building' && stats.flat === true
    const height = (flat ? 0 : body ? heightOf(kind) : Math.min(70, heightOf(kind))) * camera.zoom
    const wide = (stats.shape === 'body' ? stats.radius + 6 : (stats.size * tile) / 2) * camera.zoom
    const deep = wide * SLANT
    if (Math.abs(pointer.x - screen.x) > wide || pointer.y > screen.y + deep || pointer.y < screen.y - height - (body ? 0 : deep)) return
    // a body in front of a building is the one meant
    const away = Math.hypot(pointer.x - screen.x, pointer.y - (screen.y - height / 2)) + (body ? 0 : flat ? 2000 : 1000)
    if (away >= bestAway) return
    best = { ...found, x: at.x, y: at.y }
    bestAway = away
  }
  for (const it of view.entities) {
    consider(it.kind, motion.position(it, now), {
      id: it.id, kind: it.kind, team: it.team, owner: it.owner, seen: true, enemy: it.team !== view.you.team,
    })
  }
  if (!best) {
    for (const it of view.wrecks) {
      const screen = toScreen(camera, it)
      const half = (buildingOf(it.kind).size * tile * camera.zoom) / 2
      if (Math.abs(pointer.x - screen.x) > half || Math.abs(pointer.y - screen.y) > half * SLANT) continue
      return { id: it.id, wreck: true, kind: it.kind, team: it.team, owner: null, seen: true, enemy: false, x: it.x, y: it.y }
    }
  }
  for (const it of view.remembered) consider(it.kind, it, { id: it.id, kind: it.kind, team: it.team, owner: null, seen: false, enemy: true })
  return best
}

export function createSelection() {
  let chosen = new Set<EntityId>()
  let lastChampion: EntityId | null = null
  let begun = false
  const groups = new Map<number, EntityId[]>()
  /** Part of the map, picked with nothing else. */
  let spot: Spot | null = null

  const set = (ids: Iterable<EntityId>, add = false): void => {
    chosen = new Set(add ? [...chosen, ...ids] : ids)
    spot = null
  }
  const ownBodies = (view: View) => view.entities.filter((e) => e.owner === view.you.player && kindOf(e.kind).shape === 'body')

  return {
    ids: (): EntityId[] => [...chosen],
    has: (id: EntityId): boolean => chosen.has(id),
    set,
    spot: (): Spot | null => spot,
    setSpot(to: Spot | null): void {
      set([])
      spot = to
    },
    toggle(id: EntityId): void {
      spot = null
      if (!chosen.delete(id)) chosen.add(id)
    },
    /** The selected that take Orders: your own Units. */
    units: (view: View): EntityId[] => ownBodies(view).filter((e) => chosen.has(e.id) && bodyRole(e.kind) !== 'turret').map((e) => e.id),
    /** A new View: forget what's gone or out of sight, and pick up a Champion that has come back. */
    update(view: View | null): void {
      if (!view) {
        set([])
        groups.clear()
        lastChampion = null
        begun = false
        return
      }
      const present = new Set([...view.entities, ...view.wrecks, ...view.remembered].map((e) => e.id))
      for (const id of chosen) if (!present.has(id)) chosen.delete(id)
      // whoever has an army and no Champion begins with it in hand
      if (!begun && view.you.champion === null) this.army(view)
      begun = true
      const champion = view.you.champion
      if (champion === null || champion === lastChampion || !present.has(champion)) return
      lastChampion = champion
      if (chosen.size === 0 && !spot) chosen.add(champion)
    },
    champion(view: View): void {
      set(ownBodies(view).filter((e) => e.id === view.you.champion).map((e) => e.id))
    },
    army(view: View): void {
      set(ownBodies(view).filter((e) => bodyRole(e.kind) === 'army').map((e) => e.id))
    },
    /** All of yours of one kind, on the screen or not. */
    kind(view: View, kind: Kind): void {
      set(ownBodies(view).filter((e) => e.kind === kind).map((e) => e.id))
    },
    builders(view: View): void {
      set(ownBodies(view).filter((e) => bodyRole(e.kind) === 'builder').map((e) => e.id))
    },
    saveGroup(view: View, group: number): boolean {
      const ids = view.entities.filter((e) => chosen.has(e.id) && e.owner === view.you.player).map((e) => e.id)
      if (ids.length === 0) return false
      groups.set(group, ids)
      return true
    },
    /** Its number means what it did before. */
    dropGroup: (group: number): boolean => groups.delete(group),
    /** The saved groups with anyone left, by number. */
    groups(view: View): { group: number; ids: EntityId[] }[] {
      const present = new Set(view.entities.map((e) => e.id))
      return [...groups].map(([group, ids]) => ({ group, ids: ids.filter((id) => present.has(id)) })).filter(({ ids }) => ids.length > 0).sort((a, b) => a.group - b.group)
    },
    /** False if there's no such group, or nobody left in it. */
    pickGroup(view: View, group: number): boolean {
      const found = this.groups(view).find((it) => it.group === group)
      if (found) set(found.ids)
      return found !== undefined
    },
    sameKind(view: View, kind: Kind, camera: Camera): void {
      const onScreen = view.entities.filter((e) => {
        if (e.owner !== view.you.player || e.kind !== kind) return false
        const at = toScreen(camera, e)
        return at.x >= 0 && at.y >= 0 && at.x <= camera.width && at.y <= camera.height
      })
      set(onScreen.map((e) => e.id))
    },
    wrecksLike(view: View, kind: Kind, camera: Camera): void {
      const onScreen = view.wrecks.filter((wreck) => {
        if (wreck.team !== view.you.team || wreck.kind !== kind) return false
        const at = toScreen(camera, wreck)
        return at.x >= 0 && at.y >= 0 && at.x <= camera.width && at.y <= camera.height
      })
      set(onScreen.map((wreck) => wreck.id))
    },
    box(view: View, camera: Camera, a: Point, b: Point, add: boolean): void {
      let found = ownBodies(view).filter((e) => {
        if (bodyRole(e.kind) === 'turret') return false
        const at = toScreen(camera, e)
        const top = at.y - heightOf(e.kind) * camera.zoom
        return at.x >= Math.min(a.x, b.x) && at.x <= Math.max(a.x, b.x) && at.y >= Math.min(a.y, b.y) && top <= Math.max(a.y, b.y)
      })
      // Builders are left to their work, unless they're all there is
      if (found.some((e) => bodyRole(e.kind) !== 'builder')) found = found.filter((e) => bodyRole(e.kind) !== 'builder')
      set(found.map((e) => e.id), add)
    },
  }
}

export type Selection = ReturnType<typeof createSelection>

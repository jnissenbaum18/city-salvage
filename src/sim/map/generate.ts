// A new map every match, always the same for both Teams.

import type { Area, Point } from '../basics.ts'
import { MAP, type NodeKind } from '../content/map.ts'
import type { Random } from '../random.ts'
import { connected, createTerrain } from './terrain.ts'
import type { Camp, GameMap, MapNode } from './types.ts'

const ATTEMPTS = 500
const TRIES_PER_SPOT = 120

export function generateMap(random: Random): GameMap {
  for (let i = 0; i < ATTEMPTS; i++) {
    const map = attempt(random)
    if (map && connected(map, createTerrain(map))) return map
  }
  throw new Error("Couldn't make a map")
}

/** The same area for the other Team: the map turned half round. */
export const turned = <T extends Area>(area: T): T => ({ ...area, x: MAP.width - area.x - area.w, y: MAP.height - area.y - area.h })

export const touches = (a: Area, b: Area, gap = 0): boolean =>
  a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap

const middle = (a: Area): Point => ({ x: a.x + a.w / 2, y: a.y + a.h / 2 })
const between = (a: Area, b: Area): number => Math.hypot(middle(a).x - middle(b).x, middle(a).y - middle(b).y)

function attempt(random: Random): GameMap | null {
  const flip = random.next() < 0.5
  const swap = random.next() < 0.5
  const atHome = <T extends Area>(a: T): T => (flip ? { ...a, y: MAP.flipAround - a.y - a.h } : a)

  const used: Area[] = []
  const use = (area: Area) => { used.push(area, turned(area)) }
  const nodes: MapNode[] = []
  const addNode = (kind: NodeKind, area: Area, contested = false) => {
    const { x, y, w, h } = area
    nodes.push({ kind, x, y, w, h, contested })
  }

  use(MAP.home)
  for (const choices of MAP.homeGold) addNode('gold', atHome({ ...random.pick<Point>(choices), w: 2, h: 2 }))
  addNode(swap ? 'forest' : 'rock', atHome({ ...MAP.homeRock }))
  addNode(swap ? 'rock' : 'forest', atHome({ ...MAP.homeForest }))
  addNode('iron', atHome({ ...MAP.homeIron }))
  addNode('coal', atHome({ ...MAP.homeCoal }))

  for (const piece of random.pick<readonly (Area & { kind: NodeKind })[]>(MAP.contested)) {
    addNode(piece.kind, piece, true)
    use(piece)
  }

  /** A free place on this Team's side, the given distance from its Core. */
  const findSpot = (w: number, h: number, gap: number, from = 0, to = Infinity): Area | null => {
    for (let i = 0; i < TRIES_PER_SPOT; i++) {
      const spot = { x: random.whole(MAP.edge, MAP.furthestX), y: random.whole(MAP.edge, MAP.height - MAP.edge - h), w, h }
      const own = between(spot, MAP.core)
      if (own <= from || own >= to) continue
      if (own >= between(spot, turned(MAP.core)) - MAP.ownSide) continue
      if (between(spot, { x: MAP.width / 2, y: MAP.height / 2, w: 0, h: 0 }) <= MAP.middleClear) continue
      if (spot.x + w > MAP.width - MAP.edge) continue
      // far enough from everything placed, and from its own twin on the other side
      if (touches(spot, turned(spot), gap) || used.some((u) => touches(spot, u, gap))) continue
      use(spot)
      return spot
    }
    return null
  }

  const expansion = findSpot(2, 2, 2, MAP.expansion.from, MAP.expansion.to)
  if (!expansion) return null
  addNode('gold', expansion)
  const storage = storageSpot(expansion, [...nodes, ...nodes.map(turned)])
  if (!storage) return null
  use(storage)

  for (const { kind, w, h, from, to } of MAP.outer) {
    const spot = findSpot(w, h, 2, from, to)
    if (!spot) return null
    addNode(kind, spot)
  }

  const camps: Camp[] = []
  for (const kind of MAP.camps) {
    const spot = findSpot(3, 3, 2, MAP.campFromCore)
    if (!spot) return null
    camps.push({ kind, x: spot.x + 1, y: spot.y + 1 })
  }

  const rocks: Area[] = []
  for (let i = random.whole(MAP.rockCount.fewest, MAP.rockCount.most); i > 0; i--) {
    const { w, h } = random.pick<{ w: number; h: number }>(MAP.rockShapes)
    const spot = findSpot(w, h, 3)
    if (spot) rocks.push(spot)
  }
  if (rocks.length < MAP.rockCount.needed) return null

  for (const { kind, w, h, from, to } of MAP.extra) {
    const spot = findSpot(w, h, 2, from, to)
    if (spot) addNode(kind, spot)
  }

  for (const kind of MAP.moreCamps) {
    const spot = findSpot(3, 3, 1, MAP.campFromCore)
    if (spot) camps.push({ kind, x: spot.x + 1, y: spot.y + 1 })
  }

  return {
    width: MAP.width,
    height: MAP.height,
    tile: MAP.tile,
    cores: [{ ...MAP.core, team: 0 }, { ...turned(MAP.core), team: 1 }],
    nodes: nodes.flatMap((n) => [n, turned(n)]),
    rocks: rocks.flatMap((r) => [r, turned(r)]),
    camps: camps.flatMap((c) => [c, { ...c, x: MAP.width - 1 - c.x, y: MAP.height - 1 - c.y }]),
  }
}

/** Somewhere for the Storage that makes the expansion reachable. */
function storageSpot(expansion: Area, taken: Area[]): Area | null {
  const rule = MAP.expansion
  let best: Area | null = null
  let bestAway = Infinity
  for (let y = MAP.edge; y < MAP.height - MAP.edge - 1; y++) {
    for (let x = MAP.edge; x < MAP.storageFurthestX; x++) {
      const spot = { x, y, w: 2, h: 2 }
      const fromCore = between(spot, MAP.core)
      const away = between(spot, expansion)
      if (fromCore < rule.storageFrom || fromCore > rule.storageTo) continue
      if (away < rule.storageNearest || away > rule.storageFurthest || away >= bestAway) continue
      if (taken.some((t) => touches(spot, t))) continue
      best = spot
      bestAway = away
    }
  }
  return best
}

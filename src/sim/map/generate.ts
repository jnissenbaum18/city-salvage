// A new map every match, always the same for both Teams.

import type { Area, Point } from '../basics.ts'
import { BIG_FROM, BIG_MAP, MAP, type MapPlan, type NodeKind } from '../content/map.ts'
import type { Random } from '../random.ts'
import type { Grid } from './shape.ts'
import { connected, createTerrain } from './terrain.ts'
import type { Camp, GameMap, MapNode } from './types.ts'

const ATTEMPTS = 500
const TRIES_PER_SPOT = 400

/** How big the map is follows how many Players the bigger Team has. */
export function generateMap(random: Random, biggestTeam: number): GameMap {
  const plan = biggestTeam >= BIG_FROM ? BIG_MAP : MAP
  for (let i = 0; i < ATTEMPTS; i++) {
    const map = attempt(random, plan)
    if (map && connected(map, createTerrain(map))) return map
  }
  throw new Error("Couldn't make a map")
}

/** The same area for the other Team: the map turned half round. */
export const turned = <T extends Area>(grid: Pick<Grid, 'width' | 'height'>, area: T): T => ({ ...area, x: grid.width - area.x - area.w, y: grid.height - area.y - area.h })

export const touches = (a: Area, b: Area, gap = 0): boolean =>
  a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap

const middle = (a: Area): Point => ({ x: a.x + a.w / 2, y: a.y + a.h / 2 })
const between = (a: Area, b: Area): number => Math.hypot(middle(a).x - middle(b).x, middle(a).y - middle(b).y)
/** How much room there is between two areas. */
const roomBetween = (a: Area, b: Area): number => Math.hypot(Math.max(0, a.x - b.x - b.w, b.x - a.x - a.w), Math.max(0, a.y - b.y - b.h, b.y - a.y - a.h))

function attempt(random: Random, plan: MapPlan): GameMap | null {
  const other = <T extends Area>(area: T): T => turned(plan, area)
  const flip = random.next() < 0.5
  const atHome = <T extends Area>(a: T): T => (flip ? { ...a, y: plan.flipAround - a.y - a.h } : a)

  const used: Area[] = []
  const use = (area: Area) => { used.push(area, other(area)) }
  const nodes: MapNode[] = []
  const addNode = (kind: NodeKind, area: Area, contested = false) => {
    const { x, y, w, h } = area
    nodes.push({ kind, x, y, w, h, contested })
  }

  const homes = [plan.home, other(plan.home)]
  const vein = atHome({ ...random.pick(plan.homeGold), w: 2, h: 2 })
  const forest = atHome({ ...random.pick(plan.homeForest) })
  addNode('gold', vein)
  addNode('forest', forest)
  use(vein)
  use(forest)

  for (const piece of random.pick(plan.contested)) {
    addNode(piece.kind, piece, true)
    use(piece)
  }

  /** A free place on this Team's side, the given distance from its Core. `fromHome` is how far it stays from a home's own ground. */
  const findSpot = (w: number, h: number, gap: number, from = 0, to = Infinity, fromHome = gap, emptiestOf = plan.emptiestOf): Area | null => {
    let best: Area | null = null
    let mostRoom = -1
    let found = 0
    for (let i = 0; i < TRIES_PER_SPOT && found < emptiestOf; i++) {
      const spot = { x: random.whole(plan.edge, plan.furthestX), y: random.whole(plan.edge, plan.height - plan.edge - h), w, h }
      const own = between(spot, plan.core)
      if (own <= from || own >= to) continue
      if (own >= between(spot, other(plan.core)) - plan.ownSide) continue
      if (between(spot, { x: plan.width / 2, y: plan.height / 2, w: 0, h: 0 }) <= plan.middleClear) continue
      if (spot.x + w > plan.width - plan.edge) continue
      // far enough from everything placed, and from its own twin on the other side
      if (touches(spot, other(spot), gap) || used.some((u) => touches(spot, u, gap)) || homes.some((home) => touches(spot, home, fromHome))) continue
      found++
      const room = Math.min(...used.map((u) => roomBetween(spot, u)))
      if (room <= mostRoom) continue
      best = spot
      mostRoom = room
    }
    if (best) use(best)
    return best
  }

  const expansion = findSpot(2, 2, plan.lane, plan.expansion.from, plan.expansion.to)
  if (!expansion) return null
  addNode('gold', expansion)
  const outOfSight = [expansion]
  for (const { kind, w, h, from, to } of plan.found) {
    const spot = findSpot(w, h, plan.lane, from, to, 0, plan.foundEmptiestOf)
    if (!spot) return null
    addNode(kind, spot)
    outOfSight.push(spot)
  }
  // each is in reach of a Storage there's room for, and one Storage may do for several
  const storages: Area[] = []
  for (const node of outOfSight) {
    if (storages.some((it) => between(it, node) <= plan.expansion.storageFurthest)) continue
    const storage = storageSpot(plan, node, [...nodes, ...nodes.map(other), ...storages])
    if (!storage) return null
    storages.push(storage)
  }
  storages.forEach(use)

  for (const { kind, w, h, from, to } of plan.outer) {
    const spot = findSpot(w, h, plan.lane, from, to)
    if (!spot) return null
    addNode(kind, spot)
  }

  const camps: Camp[] = []
  for (const kind of plan.camps) {
    const spot = findSpot(3, 3, plan.campRoom, plan.campFromCore)
    if (!spot) return null
    camps.push({ kind, x: spot.x + 1, y: spot.y + 1 })
  }

  for (const { kind, w, h, from, to } of plan.extra) {
    const spot = findSpot(w, h, plan.lane, from, to)
    if (spot) addNode(kind, spot)
  }

  for (const kind of plan.moreCamps) {
    const spot = findSpot(3, 3, plan.campRoom, plan.campFromCore)
    if (spot) camps.push({ kind, x: spot.x + 1, y: spot.y + 1 })
  }
  if (camps.length < plan.campsNeeded) return null

  // last, where there's room: every Node is in the way as well
  const rocks: Area[] = []
  for (let i = random.whole(plan.rockCount.fewest, plan.rockCount.most); i > 0; i--) {
    const { w, h } = random.pick(plan.rockShapes)
    const spot = findSpot(w, h, plan.lane)
    if (spot) rocks.push(spot)
  }
  if (rocks.length < plan.rockCount.needed) return null

  return {
    width: plan.width,
    height: plan.height,
    tile: plan.tile,
    cores: [{ ...plan.core, team: 0 }, { ...other(plan.core), team: 1 }],
    nodes: nodes.flatMap((n) => [n, other(n)]),
    rocks: rocks.flatMap((r) => [r, other(r)]),
    camps: camps.flatMap((c) => [c, { ...c, x: plan.width - 1 - c.x, y: plan.height - 1 - c.y }]),
  }
}

/** Somewhere for the Storage that makes a Node reachable. */
function storageSpot(plan: MapPlan, node: Area, taken: Area[]): Area | null {
  const rule = plan.expansion
  let best: Area | null = null
  let bestAway = Infinity
  for (let y = plan.edge; y < plan.height - plan.edge - 1; y++) {
    for (let x = plan.edge; x < plan.storageFurthestX; x++) {
      const spot = { x, y, w: 2, h: 2 }
      const fromCore = between(spot, plan.core)
      const away = between(spot, node)
      if (fromCore < rule.storageFrom || fromCore > rule.storageTo) continue
      if (away < rule.storageNearest || away > rule.storageFurthest || away >= bestAway) continue
      if (taken.some((t) => touches(spot, t, 1))) continue
      best = spot
      bestAway = away
    }
  }
  return best
}

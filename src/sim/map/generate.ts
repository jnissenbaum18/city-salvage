// A new map every match, always the same for both Teams.

import type { Area, Point } from '../basics.ts'
import { BIG_FROM, BIG_MAP, MAP, OPEN_MAP, type MapPlan, type CampKind, type NodeKind } from '../content/map.ts'
import type { Random } from '../random.ts'
import { makeRelief, MOUNTAIN, RIVER, runsOf, type Crossing, type Relief } from './relief.ts'
import { placeLord, type BossSpots } from './lord-places.ts'
import type { Grid } from './shape.ts'
import { connected, createTerrain } from './terrain.ts'
import type { Camp, GameMap, MapKind, MapNode } from './types.ts'

const ATTEMPTS = 500
const TRIES_PER_SPOT = 400

/** How big the map is follows how many Players the bigger Team has. */
export const generateMap = (random: Random, biggestTeam: number, land: MapKind = 'wild'): GameMap => surveyMap(random, biggestTeam, land).map

/** Where a crossing is shut: the tiles, in order, and the middle of it in tiles. */
export type Gateway = Point & { tiles: readonly number[] }
/** `crossings` are the ways through the first Team's line, and `gateways` those through both: one of the first Team's, then its twin. None on a map without lines. */
export type Surveyed = { map: GameMap; crossings: Crossing[]; gateways: Gateway[]; /** Where the monster lord and his little boss will stand, on a map with lines. */ spots: BossSpots | null }

/** And what isn't on the map, so that no Team is told it. */
export function surveyMap(random: Random, biggestTeam: number, land: MapKind = 'wild'): Surveyed {
  const plan = biggestTeam < BIG_FROM ? MAP : land === 'open' ? OPEN_MAP : BIG_MAP
  for (let i = 0; i < ATTEMPTS; i++) {
    const made = attempt(random, plan)
    if (!made) continue
    const { homeOf, ...survey } = made
    const terrain = createTerrain(made.map)
    if (!connected(made.map, terrain)) continue
    if (!homeOf) return survey
    // after everything else, so that nothing else depends on it
    const lord = placeLord(random, made.map, terrain, homeOf, made.gateways)
    if (lord) return { ...survey, map: { ...made.map, lairs: lord.lairs.map(({ x, y }) => ({ x: Math.floor(x), y: Math.floor(y) })) }, spots: lord.spots }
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

/** How many tiles that aren't open lie above and left of each corner, so that any rectangle can be asked about at once. */
function countsOf(ground: Uint8Array, width: number, height: number): Int32Array {
  const counts = new Int32Array((width + 1) * (height + 1))
  for (let y = 0; y < height; y++) {
    let row = 0
    for (let x = 0; x < width; x++) {
      if (ground[y * width + x]) row++
      counts[(y + 1) * (width + 1) + x + 1] = counts[y * (width + 1) + x + 1]! + row
    }
  }
  return counts
}

function attempt(random: Random, plan: MapPlan): (Surveyed & { homeOf: Uint8Array | null }) | null {
  const other = <T extends Area>(area: T): T => turned(plan, area)
  const flip = random.next() < 0.5
  const atHome = <T extends Area>(a: T): T => (flip ? { ...a, y: plan.flipAround - a.y - a.h } : a)

  const relief = plan.relief && makeRelief(random, plan, middle(plan.core), plan.relief)
  if (plan.relief && !relief) return null
  const crossings = relief?.crossings ?? []
  const ways = crossings.flatMap((it) => [it, { x: plan.width - it.x, y: plan.height - it.y }])
  /** Whether there's no mountain or river in it, or this near it. */
  const raised = relief && countsOf(relief.ground, plan.width, plan.height)
  const flat = ({ x, y, w, h }: Area, gap: number): boolean => {
    if (!raised) return true
    const [left, right] = [Math.max(0, x - gap), Math.min(plan.width, x + w + gap)]
    const [top, bottom] = [Math.max(0, y - gap) * (plan.width + 1), Math.min(plan.height, y + h + gap) * (plan.width + 1)]
    return raised[bottom + right]! - raised[bottom + left]! - raised[top + right]! + raised[top + left]! === 0
  }
  const sideOf = (area: Area): number => relief?.homeOf[Math.floor(area.y + area.h / 2) * plan.width + Math.floor(area.x + area.w / 2)] ?? 1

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

  /**
   * A free place on this Team's side, the given distance from its Core. `fromHome` is how far it stays from a home's own ground, and
   * `fits` is what else is asked of it.
   */
  const findSpot = (w: number, h: number, gap: number, from = 0, to = Infinity, fromHome = gap, emptiestOf = plan.emptiestOf, fits: ((spot: Area) => boolean) | null = null): Area | null => {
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
      if (relief && (!flat(spot, gap) || ways.some((way) => Math.hypot(way.x - middle(spot).x, way.y - middle(spot).y) < plan.relief!.clearOfCrossings + Math.max(w, h) / 2))) continue
      if (fits && !fits(spot)) continue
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
  // each is in reach of a Mini-Core there's room for, and one Mini-Core may do for several
  const miniCores: Area[] = []
  for (const node of outOfSight) {
    if (miniCores.some((it) => between(it, node) <= plan.expansion.miniCoreFurthest)) continue
    const miniCore = miniCoreSpot(plan, node, [...nodes, ...nodes.map(other), ...miniCores], flat)
    if (!miniCore) return null
    miniCores.push(miniCore)
  }
  miniCores.forEach(use)

  const centre = { x: plan.width / 2, y: plan.height / 2, w: 0, h: 0 }
  for (const [i, { kind, w, h, from, to }] of plan.contestedRings.entries()) {
    // the first is what one crossing leads to
    const way = i === 0 ? random.pick(crossings) : null
    const { guardedBy } = plan.relief!
    const spot = findSpot(w, h, plan.lane, 0, Infinity, plan.lane, plan.emptiestOf, (it) => {
      const out = between(it, centre)
      const past = way ? Math.hypot(middle(it).x - way.x, middle(it).y - way.y) : guardedBy.from
      return out >= from && out <= to && out < between(it, plan.core) && sideOf(it) === 0 && past >= guardedBy.from && past <= guardedBy.to
    })
    if (!spot) return null
    addNode(kind, spot, true)
  }

  const ring = ({ w, h, from, to, beyond }: MapPlan['outer'][number]): Area | null =>
    findSpot(w, h, plan.lane, from, to, plan.lane, plan.emptiestOf, relief && ((it) => sideOf(it) === (beyond ? 0 : 1)))
  for (const it of plan.outer) {
    const spot = ring(it)
    if (!spot) return null
    addNode(it.kind, spot)
  }

  const camps: Camp[] = []
  // the strong ones only beyond the line: a Hero alone can clear everything on its own side of it
  const campSpot = (kind: CampKind): Area | null =>
    findSpot(3, 3, plan.campRoom, plan.campFromCore, Infinity, plan.campRoom, plan.emptiestOf, relief && kind === 'brute' ? (it) => sideOf(it) === 0 : null)
  for (const kind of plan.camps) {
    const spot = campSpot(kind)
    if (!spot) return null
    camps.push({ kind, x: spot.x + 1, y: spot.y + 1 })
  }

  for (const it of plan.extra) {
    const spot = ring(it)
    if (spot) addNode(it.kind, spot)
  }

  for (const kind of plan.moreCamps) {
    const spot = campSpot(kind)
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

  const map: GameMap = {
    width: plan.width,
    height: plan.height,
    tile: plan.tile,
    cores: [{ ...plan.core, team: 0 }, { ...other(plan.core), team: 1 }],
    nodes: nodes.flatMap((n) => [n, other(n)]),
    rocks: rocks.flatMap((r) => [r, other(r)]),
    mountains: relief ? runsOf(relief.ground, plan.width, MOUNTAIN) : [],
    rivers: relief ? runsOf(relief.ground, plan.width, RIVER) : [],
    thorns: [],
    camps: camps.flatMap((c) => [c, { ...c, x: plan.width - 1 - c.x, y: plan.height - 1 - c.y }]),
    lairs: [],
  }
  return { map, crossings, gateways: relief ? gatewaysOf(relief, plan) : [], spots: null, homeOf: relief?.homeOf ?? null }
}

/** What each crossing is shut with: its open tiles. */
function gatewaysOf({ ground, shut, crossings }: Relief, { width, height }: MapPlan): Gateway[] {
  const last = ground.length - 1
  const tiles = crossings.map((): number[] => [])
  shut.forEach((it, tile) => {
    if (!it || ground[tile]) return
    const away = crossings.map(({ x, y }) => Math.hypot((tile % width) + 0.5 - x, Math.floor(tile / width) + 0.5 - y))
    tiles[away.indexOf(Math.min(...away))]!.push(tile)
  })
  return crossings.flatMap(({ x, y }, i) => [
    { x, y, tiles: tiles[i]! },
    { x: width - x, y: height - y, tiles: tiles[i]!.map((tile) => last - tile).reverse() },
  ])
}

/** Somewhere for the Mini-Core that makes a Node reachable. */
function miniCoreSpot(plan: MapPlan, node: Area, taken: Area[], flat: (area: Area, gap: number) => boolean): Area | null {
  const rule = plan.expansion
  let best: Area | null = null
  let bestAway = Infinity
  for (let y = plan.edge; y < plan.height - plan.edge - 1; y++) {
    for (let x = plan.edge; x < plan.miniCoreFurthestX; x++) {
      const spot = { x, y, w: 2, h: 2 }
      const fromCore = between(spot, plan.core)
      const away = between(spot, node)
      if (fromCore < rule.miniCoreFrom || fromCore > rule.miniCoreTo) continue
      if (away < rule.miniCoreNearest || away > rule.miniCoreFurthest || away >= bestAway) continue
      if (taken.some((t) => touches(spot, t, 1)) || !flat(spot, 1)) continue
      best = spot
      bestAway = away
    }
  }
  return best
}

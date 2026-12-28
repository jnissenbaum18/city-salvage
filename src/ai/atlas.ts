// Where a computer player could put things, worked out from what it knows.
//
// Every tie is broken as its Team faces, so the two Teams play alike.

import { distance, type Point } from '../sim/basics.ts'
import { buildingOf, type BuildingKind } from '../sim/content/kinds.ts'
import { areaCentre } from '../sim/map/shape.ts'
import type { GameMap, MapNode } from '../sim/map/types.ts'
import type { Known, KnownStanding } from '../sim/shared/known.ts'
import { buildArea, whyNotPlace, type Circle, type Site } from '../sim/shared/placement.ts'
import { centreOf, DIRS, indexOf, onGrid, stepFrom, surveyOf, tilesOf, type Dir, type Tile } from '../sim/shared/tiles.ts'
import { AI } from './tuning.ts'

const SAME = 1e-6

export type Atlas = {
  known: Known
  forward: number
  core: KnownStanding
  /** As `known.site()`, but as if it saw everywhere: for planning. The server still needs sight. */
  planning: Site
  ours: readonly KnownStanding[]
  dirs: readonly Dir[]
  /** `a` before `b` when they're as good. */
  before(a: Point, b: Point): number
  free(tile: Tile): boolean
  /** Nothing on it, wherever it is. */
  open(tile: Tile): boolean
  centre(tile: Tile): Point
}

export function atlasOf(known: Known): Atlas | null {
  const { view, map } = known
  const ours = known.buildings.filter((it) => it.team === view.you.team)
  const core = ours.find((it) => it.kind === 'core')
  if (!core) return null
  const forward = core.x < (map.width * map.tile) / 2 ? 1 : -1
  const planning: Site = { ...known.site(), canSee: () => true }
  const area: Circle[] = buildArea(planning, 'belt')
  const survey = surveyOf(map)
  const centre = (tile: Tile): Point => ({ x: (tile.x + 0.5) * map.tile, y: (tile.y + 0.5) * map.tile })
  return {
    known,
    forward,
    core,
    planning,
    ours,
    dirs: forward > 0 ? DIRS : [2, 3, 0, 1],
    before: (a, b) => (Math.abs(a.x - b.x) > SAME ? (b.x - a.x) * forward : (b.y - a.y) * forward),
    centre,
    open(tile) {
      if (!onGrid(map, tile)) return false
      const index = indexOf(map, tile)
      return !survey.rock[index] && !survey.node[index] && !known.standingOn(index)
    },
    free(tile) {
      if (!onGrid(map, tile)) return false
      const index = indexOf(map, tile)
      if (survey.rock[index] || survey.node[index] || known.standingOn(index)) return false
      const at = centre(tile)
      return area.some((circle) => distance(circle, at) <= circle.radius)
    },
  }
}

/** Ahead of the Core and aside, as the Team faces. */
export const fromHome = ({ core, forward }: Atlas, ahead: number, aside: number): Point => ({ x: core.x + forward * ahead, y: core.y + forward * aside })

export function nodesByDistance({ known, before }: Atlas, from: Point, wanted: (node: MapNode) => boolean): MapNode[] {
  const map: GameMap = known.map
  return map.nodes
    .filter(wanted)
    .map((node) => ({ node, at: areaCentre(map, node) }))
    .sort((a, b) => {
      const by = distance(a.at, from) - distance(b.at, from)
      return Math.abs(by) > SAME ? by : before(a.at, b.at)
    })
    .map(({ node }) => node)
}

/** Somewhere for a building near a place, with room to walk round it and off what the factory needs. */
export function openSpot(atlas: Atlas, kind: BuildingKind, near: Point, keptClear: ReadonlySet<number>): Tile | null {
  const { known, planning, before } = atlas
  const { map } = known
  const { size } = buildingOf(kind)
  const middle = { x: Math.round(near.x / map.tile - size / 2), y: Math.round(near.y / map.tile - size / 2) }
  const spots: { first: Tile; at: Point; away: number }[] = []
  for (let dy = -AI.build.spotRound; dy <= AI.build.spotRound; dy++) {
    for (let dx = -AI.build.spotRound; dx <= AI.build.spotRound; dx++) {
      const first = { x: middle.x + dx, y: middle.y + dy }
      const at = centreOf(map, kind, first)
      spots.push({ first, at, away: distance(at, near) })
    }
  }
  spots.sort((a, b) => (Math.abs(a.away - b.away) > SAME ? a.away - b.away : before(a.at, b.at)))
  // off the factory's ground if there's room, and anywhere with a way round it if there isn't
  for (const offLines of [true, false]) {
    for (const { first } of spots) {
      if (whyNotPlace(planning, kind, first)) continue
      const round = tilesOf({ x: first.x - 1, y: first.y - 1, w: size + 2, h: size + 2 })
      // the margin only has to be open ground, so it may reach past the build area
      if (!round.every((tile) => atlas.open(tile) && !(offLines && keptClear.has(indexOf(map, tile))))) continue
      return first
    }
  }
  return null
}

/** The ground between the Core and its rock and forest, kept for lines. */
export function factoryGround(atlas: Atlas): Set<number> {
  const { known, core, centre } = atlas
  const { map } = known
  const kept = new Set<number>()
  for (const kind of ['rock', 'forest'] as const) {
    const node = nodesByDistance(atlas, core, (it) => it.kind === kind && !it.contested)[0]
    if (!node) continue
    const to = areaCentre(map, node)
    const along = { x: to.x - core.x, y: to.y - core.y }
    const length = along.x * along.x + along.y * along.y
    const wide = map.tile * 3.5
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const at = centre({ x, y })
        const part = Math.max(0, Math.min(1, ((at.x - core.x) * along.x + (at.y - core.y) * along.y) / length))
        if (distance(at, { x: core.x + along.x * part, y: core.y + along.y * part }) < wide) kept.add(indexOf(map, { x, y }))
      }
    }
  }
  return kept
}

export const standsAt = ({ known }: Atlas, tile: Tile): KnownStanding | null =>
  onGrid(known.map, tile) ? known.standingOn(indexOf(known.map, tile)) : null

export type Way = { tiles: Tile[]; last: Dir }

/**
 * The shortest Belts from `start` to anywhere an item would be handed on to what's wanted.
 * `into` says which way the last Belt points from a tile, or null if that tile doesn't lead there.
 */
export function findWay(atlas: Atlas, start: Tile, into: (tile: Tile) => Dir | null, taken: ReadonlySet<number>): Way | null {
  const { known, dirs } = atlas
  const { map } = known
  if (!onGrid(map, start) || taken.has(indexOf(map, start))) return null
  if (!atlas.free(start)) {
    // it may begin by turning one of its own Belts
    const here = standsAt(atlas, start)
    if (here?.kind !== 'belt' || here.owner !== known.view.you.player) return null
  }
  const from = indexOf(map, start)
  const came = new Map<number, number>([[from, -1]])
  const queue: Tile[] = [start]
  for (let head = 0; head < queue.length && head < AI.build.searchTiles; head++) {
    const here = queue[head]!
    const last = into(here)
    const index = indexOf(map, here)
    if (last !== null) {
      const tiles: Tile[] = []
      for (let at = index; at !== -1; at = came.get(at)!) tiles.push({ x: at % map.width, y: Math.floor(at / map.width) })
      return { tiles: tiles.reverse(), last }
    }
    for (const dir of dirs) {
      const next = stepFrom(here, dir)
      if (!atlas.free(next)) continue
      const at = indexOf(map, next)
      if (came.has(at) || taken.has(at)) continue
      came.set(at, index)
      queue.push(next)
    }
  }
  return null
}

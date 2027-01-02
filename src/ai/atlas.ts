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
import { whyLocked } from '../sim/shared/talents.ts'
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
  const core = known.buildings.find((it) => it.team === view.you.team && it.kind === 'core')
  if (!core) return null
  const forward = core.x < (map.width * map.tile) / 2 ? 1 : -1
  const before = (a: Point, b: Point): number => (Math.abs(a.x - b.x) > SAME ? (b.x - a.x) * forward : (b.y - a.y) * forward)
  // as the Team faces, since they come by their ids, which are random
  const ours = known.buildings.filter((it) => it.team === view.you.team).sort(before)
  const planning: Site = { ...known.site(), explored: () => true, canSee: () => true }
  const area: Circle[] = buildArea(planning, 'belt')
  const survey = surveyOf(map)
  const centre = (tile: Tile): Point => ({ x: (tile.x + 0.5) * map.tile, y: (tile.y + 0.5) * map.tile })
  const freeTiles = new Uint8Array(map.width * map.height)
  const isFree = (tile: Tile, index: number): boolean => {
    if (survey.barrier[index] || survey.node[index] || known.standingOn(index)) return false
    const at = centre(tile)
    return area.some((circle) => distance(circle, at) <= circle.radius)
  }
  return {
    known,
    forward,
    core,
    planning,
    ours,
    dirs: forward > 0 ? DIRS : [2, 3, 0, 1],
    before,
    centre,
    open(tile) {
      if (!onGrid(map, tile)) return false
      const index = indexOf(map, tile)
      return !survey.barrier[index] && !survey.node[index] && !known.standingOn(index)
    },
    free(tile) {
      if (!onGrid(map, tile)) return false
      const index = indexOf(map, tile)
      // asked of the same tiles by every search in a look, which are thousands
      if (!freeTiles[index]) freeTiles[index] = isFree(tile, index) ? 1 : 2
      return freeTiles[index] === 1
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

/** The first tile of something this size centred on a place. Halves go as its Team faces, or one Team would look a tile further. */
export function firstNear({ known, forward }: Atlas, at: Point, size: number): Tile {
  const { width, height, tile } = known.map
  const [x, y] = [at.x / tile - size / 2, at.y / tile - size / 2]
  return forward > 0
    ? { x: Math.round(x), y: Math.round(y) }
    : { x: width - size - Math.round(width - size - x), y: height - size - Math.round(height - size - y) }
}

/** Somewhere for a building near a place, with room to walk round it and off what the factory needs, no further than `within` from another if asked. */
export function openSpot(atlas: Atlas, kind: BuildingKind, near: Point, keptClear: ReadonlySet<number>, within?: { of: Point; most: number }): Tile | null {
  const { known, planning, before } = atlas
  const { map } = known
  const { size } = buildingOf(kind)
  const middle = firstNear(atlas, near, size)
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
    for (const { first, at } of spots) {
      if (within && distance(at, within.of) > within.most) continue
      if (whyNotPlace(planning, kind, first)) continue
      const round = tilesOf({ x: first.x - 1, y: first.y - 1, w: size + 2, h: size + 2 })
      // the margin only has to be open ground, so it may reach past the build area
      if (!round.every((tile) => atlas.open(tile) && !(offLines && keptClear.has(indexOf(map, tile))))) continue
      return first
    }
  }
  return null
}

/** The ground between the Core and what it digs up at home, kept for lines. */
export function factoryGround(atlas: Atlas): Set<number> {
  const { known, core, centre } = atlas
  const { map } = known
  const kept = new Set<number>()
  for (const kind of ['rock', 'forest', 'iron', 'coal'] as const) {
    const node = nodesByDistance(atlas, core, (it) => it.kind === kind && !it.contested)[0]
    if (!node) continue
    const to = areaCentre(map, node)
    const along = { x: to.x - core.x, y: to.y - core.y }
    const length = along.x * along.x + along.y * along.y
    const wide = map.tile * 3.5
    // only round that line, which is a corner of a big map
    const from = (a: number, b: number): number => Math.max(0, Math.floor((Math.min(a, b) - wide) / map.tile))
    const until = (a: number, b: number, all: number): number => Math.min(all, Math.ceil((Math.max(a, b) + wide) / map.tile))
    for (let y = from(core.y, to.y); y < until(core.y, to.y, map.height); y++) {
      for (let x = from(core.x, to.x); x < until(core.x, to.x, map.width); x++) {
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

/** `crosses` are those of its tiles that go under a line that's there already. */
export type Way = { tiles: Tile[]; last: Dir; crosses: Tile[] }

/** Whether an Underpass could take the place of this Belt of its own, for something going `dir`: both have to go straight on. */
function canCross(atlas: Atlas, tile: Tile, dir: Dir): boolean {
  const { known } = atlas
  const here = standsAt(atlas, tile)
  if (here?.kind !== 'belt' || !here.built || here.owner !== known.view.you.player || here.dir % 2 === dir % 2) return false
  const feeds = (from: KnownStanding | null, way: Dir): boolean => from?.kind === 'belt' && from.team === here.team && from.dir === way
  const next = standsAt(atlas, stepFrom(tile, here.dir))
  // what comes in from the side now would go straight across instead
  if (feeds(standsAt(atlas, stepFrom(tile, dir, -1)), dir) || feeds(standsAt(atlas, stepFrom(tile, dir)), ((dir + 2) % 4) as Dir)) return false
  return feeds(standsAt(atlas, stepFrom(tile, here.dir, -1)), here.dir) && next?.kind === 'belt' && next.team === here.team && next.dir !== (here.dir + 2) % 4
}

// kept between searches, with a new mark for each, since a look can make hundreds
let came = new Int32Array(0)
let marks = new Int32Array(0)
let mark = 0
/** Tiles looked at so far by every search. A count and not a clock, so that both Teams give up alike. */
export const effort = { tiles: 0 }

/**
 * The shortest Belts from `start` to anywhere an item would be handed on to what's wanted, under its own lines if it
 * has Underpasses. `into` says which way the last Belt points from a tile, or null if that tile doesn't lead there.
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
  if (came.length !== map.width * map.height) {
    came = new Int32Array(map.width * map.height)
    marks = new Int32Array(map.width * map.height)
  }
  mark++
  const reach = (tile: Tile, from: number): void => {
    const at = indexOf(map, tile)
    marks[at] = mark
    came[at] = from
  }
  const crosses = !whyLocked(known.me.picks, 'underpass')
  const fresh = (tile: Tile): boolean => {
    if (!atlas.free(tile)) return false
    const at = indexOf(map, tile)
    return marks[at] !== mark && !taken.has(at)
  }
  reach(start, -1)
  const queue: Tile[] = [start]
  for (let head = 0; head < queue.length && head < AI.build.searchTiles; head++) {
    const here = queue[head]!
    effort.tiles++
    const last = into(here)
    const index = indexOf(map, here)
    if (last !== null) {
      const tiles: Tile[] = []
      for (let at = index; at !== -1; at = came[at]!) tiles.push({ x: at % map.width, y: Math.floor(at / map.width) })
      tiles.reverse()
      return { tiles, last, crosses: tiles.filter((tile, i) => i > 0 && !atlas.free(tile)) }
    }
    for (const dir of dirs) {
      const next = stepFrom(here, dir)
      if (fresh(next)) {
        reach(next, index)
        queue.push(next)
        continue
      }
      if (!crosses || !onGrid(map, next) || marks[indexOf(map, next)] === mark || taken.has(indexOf(map, next)) || !canCross(atlas, next, dir)) continue
      const beyond = stepFrom(next, dir)
      if (!fresh(beyond)) continue
      reach(next, index)
      reach(beyond, indexOf(map, next))
      queue.push(beyond)
    }
  }
  return null
}

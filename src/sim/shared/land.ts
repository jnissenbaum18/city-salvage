// What lies on the ground, tile by tile: Nodes, rocks, mountains, rivers, Camp places and Lairs. A Team is told of a tile's once it has seen that
// tile, and the server, the browser and the computer players all put the map together from those the same way.
//
// By tile and not by whole Node or rock, so that seeing one edge of a forest doesn't tell how far it goes.

import type { Area, TeamId } from '../basics.ts'
import type { GameMap, Land, Lasting, MapNode } from '../map/types.ts'
import { BARRIERS, indexOf, onGrid, setSurvey, tilesOf } from './tiles.ts'

/** What's solid, and nobody can use. */
export const isBarrier = (is: Land['is']): is is Lasting => (BARRIERS as readonly Land['is'][]).includes(is)

/** What's solid ground and dug or cut, unlike rocks and a Camp's place. */
export const isNode = (is: Land['is']): is is MapNode['kind'] => !isBarrier(is) && is !== 'beasts2' && is !== 'beasts3' && is !== 'brute' && is !== 'lair'

const lands = new WeakMap<GameMap, Pick<GameMap, 'rocks' | 'mountains' | 'rivers'> & { nodes: number; land: readonly Land[]; tiles: Int32Array }>()

/** All of a map's, in the order of its tiles. */
export const landOf = (map: GameMap): readonly Land[] => allOf(map).land

/** Which tiles that is, in the same order: there are thousands, and every tick looks through them. */
export const landTiles = (map: GameMap): Int32Array => allOf(map).tiles

function allOf(map: GameMap): { land: readonly Land[]; tiles: Int32Array } {
  const known = lands.get(map)
  if (known && known.rocks === map.rocks && known.mountains === map.mountains && known.rivers === map.rivers && known.nodes === map.nodes.length) return known
  const byTile = new Map<number, Land>()
  const put = (area: Area, land: Omit<Land, 'tile'>): void => {
    for (const at of tilesOf(area)) if (onGrid(map, at)) byTile.set(indexOf(map, at), { tile: indexOf(map, at), ...land })
  }
  // a Camp is found at its middle
  for (const { x, y, kind } of map.camps) put({ x, y, w: 1, h: 1 }, { is: kind })
  for (const { x, y } of map.lairs) put({ x, y, w: 1, h: 1 }, { is: 'lair' })
  for (const node of map.nodes) put(node, node.contested ? { is: node.kind, contested: true } : { is: node.kind })
  for (const rock of map.rocks) put(rock, { is: 'rocks' })
  for (const run of map.mountains) put(run, { is: 'mountain' })
  for (const run of map.rivers) put(run, { is: 'river' })
  const land = [...byTile.values()].sort((a, b) => a.tile - b.tile)
  const all = { rocks: map.rocks, mountains: map.mountains, rivers: map.rivers, nodes: map.nodes.length, land, tiles: Int32Array.from(land, ({ tile }) => tile) }
  lands.set(map, all)
  return all
}

/** What a Team knows of a map before it has looked: its size, and its own Core. */
export const startOf = ({ width, height, tile, cores }: GameMap, team: TeamId): GameMap =>
  ({ width, height, tile, cores: cores.filter((core) => core.team === team), nodes: [], rocks: [], mountains: [], rivers: [], thorns: [], camps: [], lairs: [] })

/** Before a Team has seen any thorns, and on every map without. */
export const NO_THORNS: readonly number[] = []
const learned = new WeakMap<readonly Land[], { team: TeamId; thorns: readonly number[]; map: GameMap }>()

/**
 * The map as a Team knows it, with what it has found. A Node is as big as what's been seen of it, and two parts not joined yet are two.
 * `thorns` are the tiles, in order, where it last saw some: all that's on the ground and can go away again.
 */
export function mapWith(start: GameMap, team: TeamId, land: readonly Land[], thorns: readonly number[] = NO_THORNS): GameMap {
  const known = learned.get(land)
  if (known?.team === team && known.thorns === thorns) return known.map
  const map = startOf(start, team)
  const node = new Array<MapNode['kind'] | null>(map.width * map.height).fill(null)
  const barrier = new Uint8Array(map.width * map.height)
  const lists = { rocks: map.rocks, mountain: map.mountains, river: map.rivers }
  const parts = new Map<number, Land & { is: MapNode['kind'] }>()
  for (const it of land) {
    const at = { x: it.tile % map.width, y: Math.floor(it.tile / map.width) }
    if (isBarrier(it.is)) {
      barrier[it.tile] = BARRIERS.indexOf(it.is) + 1
      const list = lists[it.is]
      const before = list.at(-1)
      // there are thousands, and they come row by row
      if (before && before.y === at.y && before.x + before.w === at.x) before.w++
      else list.push({ ...at, w: 1, h: 1 })
    } else if (it.is === 'lair') map.lairs.push(at)
    else if (!isNode(it.is)) map.camps.push({ ...at, kind: it.is })
    else {
      node[it.tile] = it.is
      parts.set(it.tile, { ...it, is: it.is })
    }
  }
  // Nodes of one kind never touch, so what touches is one Node
  for (const first of parts.values()) {
    if (!parts.delete(first.tile)) continue
    let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity]
    const todo = [first.tile]
    while (todo.length) {
      const tile = todo.pop()!
      const x = tile % map.width
      const y = Math.floor(tile / map.width)
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
      for (const near of tilesOf({ x: x - 1, y: y - 1, w: 3, h: 3 })) {
        if (!onGrid(map, near)) continue
        const beside = parts.get(indexOf(map, near))
        if (beside?.is !== first.is || beside.contested !== first.contested) continue
        parts.delete(beside.tile)
        todo.push(beside.tile)
      }
    }
    map.nodes.push({ kind: first.is, contested: first.contested === true, x: left, y: top, w: right - left + 1, h: bottom - top + 1 })
  }
  map.thorns = areasOf(map, thorns)
  for (const tile of thorns) barrier[tile] = BARRIERS.indexOf('thorns') + 1
  setSurvey(map, { node, barrier })
  learned.set(land, { team, thorns, map })
  return map
}

/** Tiles, in order, as areas one tile high. */
export function areasOf({ width }: Pick<GameMap, 'width'>, tiles: readonly number[]): Area[] {
  const areas: Area[] = []
  for (const tile of tiles) {
    const at = { x: tile % width, y: Math.floor(tile / width) }
    const before = areas.at(-1)
    if (before && before.y === at.y && before.x + before.w === at.x) before.w++
    else areas.push({ ...at, w: 1, h: 1 })
  }
  return areas
}

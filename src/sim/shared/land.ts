// What lies on the ground, tile by tile: Nodes, rocks and Camp places. A Team is told of a tile's once it has seen that
// tile, and the server, the browser and the computer players all put the map together from those the same way.
//
// By tile and not by whole Node or rock, so that seeing one edge of a forest doesn't tell how far it goes.

import type { Area, TeamId } from '../basics.ts'
import type { GameMap, Land, MapNode } from '../map/types.ts'
import { indexOf, onGrid, setSurvey, tilesOf } from './tiles.ts'

/** What's solid ground and dug or cut, unlike rocks and a Camp's place. */
export const isNode = (is: Land['is']): is is MapNode['kind'] => is !== 'rocks' && is !== 'beasts2' && is !== 'beasts3' && is !== 'brute'

const lands = new WeakMap<GameMap, { rocks: Area[]; nodes: number; land: readonly Land[] }>()

/** All of a map's, in the order of its tiles. */
export function landOf(map: GameMap): readonly Land[] {
  const known = lands.get(map)
  if (known && known.rocks === map.rocks && known.nodes === map.nodes.length) return known.land
  const byTile = new Map<number, Land>()
  const put = (area: Area, land: Omit<Land, 'tile'>): void => {
    for (const at of tilesOf(area)) if (onGrid(map, at)) byTile.set(indexOf(map, at), { tile: indexOf(map, at), ...land })
  }
  // a Camp is found at its middle
  for (const { x, y, kind } of map.camps) put({ x, y, w: 1, h: 1 }, { is: kind })
  for (const node of map.nodes) put(node, node.contested ? { is: node.kind, contested: true } : { is: node.kind })
  for (const rock of map.rocks) put(rock, { is: 'rocks' })
  const land = [...byTile.values()].sort((a, b) => a.tile - b.tile)
  lands.set(map, { rocks: map.rocks, nodes: map.nodes.length, land })
  return land
}

/** What a Team knows of a map before it has looked: its size, and its own Core. */
export const startOf = ({ width, height, tile, cores }: GameMap, team: TeamId): GameMap =>
  ({ width, height, tile, cores: cores.filter((core) => core.team === team), nodes: [], rocks: [], camps: [] })

const learned = new WeakMap<readonly Land[], { team: TeamId; map: GameMap }>()

/** The map as a Team knows it, with what it has found. A Node is as big as what's been seen of it, and two parts not joined yet are two. */
export function mapWith(start: GameMap, team: TeamId, land: readonly Land[]): GameMap {
  const known = learned.get(land)
  if (known?.team === team) return known.map
  const map = startOf(start, team)
  const node = new Array<MapNode['kind'] | null>(map.width * map.height).fill(null)
  const rock = new Uint8Array(map.width * map.height)
  const parts = new Map<number, Land & { is: MapNode['kind'] }>()
  for (const it of land) {
    const at = { x: it.tile % map.width, y: Math.floor(it.tile / map.width) }
    if (it.is === 'rocks') {
      rock[it.tile] = 1
      map.rocks.push({ ...at, w: 1, h: 1 })
    } else if (!isNode(it.is)) map.camps.push({ ...at, kind: it.is })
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
  setSurvey(map, { node, rock })
  learned.set(land, { team, map })
  return map
}

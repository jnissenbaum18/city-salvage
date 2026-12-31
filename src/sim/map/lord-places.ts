// Where the monster lord's things are: the Lairs his minions come out of, and the two spots where his little boss and he himself stand.
// Only on a map with a line of river and mountains in front of each home.

import { distance, type Point } from '../basics.ts'
import { LORD } from '../content/lord.ts'
import type { Random } from '../random.ts'
import { inMap, type Terrain } from '../shared/standing.ts'
import type { GameMap } from './types.ts'

/** The middles of the spots, in tiles. */
export type BossSpots = { little: Point; lord: Point }
export type LordPlaces = { lairs: [Point, Point]; spots: BossSpots }

const STRAIGHT = 5
const ASLANT = 7
const AROUND = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]] as const

/** How far each tile is to walk from one, in tiles. Infinity where nobody gets to. */
export function walkFrom(terrain: Terrain, from: Point): Float64Array {
  const { width, height, solid } = terrain
  const away = new Float64Array(width * height).fill(Infinity)
  const first = Math.floor(from.y) * width + Math.floor(from.x)
  away[first] = 0
  // by how far they are, so the nearest is always next
  const due: number[][] = [[first]]
  for (let far = 0; far < due.length; far++) {
    for (const tile of due[far] ?? []) {
      if (away[tile] !== far) continue
      const x = tile % width
      const y = Math.floor(tile / width)
      for (const [dx, dy] of AROUND) {
        if (!inMap(terrain, x + dx, y + dy)) continue
        const next = tile + dy * width + dx
        if (solid[next] || (dx && dy && (solid[tile + dx] || solid[tile + dy * width]))) continue
        const total = far + (dx && dy ? ASLANT : STRAIGHT)
        if (total >= away[next]!) continue
        away[next] = total
        ;(due[total] ??= []).push(next)
      }
    }
  }
  return away.map((it) => it / STRAIGHT)
}

/** `homeOf` says whose side of the lines each tile is on: 0 is between them. `ways` are all the crossings. Null if this map has no room for them. */
export function placeLord(random: Random, map: GameMap, terrain: Terrain, homeOf: Uint8Array, ways: readonly Point[]): LordPlaces | null {
  const { width, height } = map
  const core = map.cores.find(({ team }) => team === 0)!
  const home = { x: core.x + core.w / 2, y: core.y + core.h / 2 }
  const theirs = { x: width - home.x, y: height - home.y }
  const centre = { x: width / 2, y: height / 2 }
  // nobody walks through a Core, so this starts beside it
  const walk = walkFrom(terrain, { x: core.x + core.w + 0.5, y: home.y })
  const last = walk.length - 1
  const open = (x: number, y: number, room: number): boolean => {
    for (let j = -room; j <= room; j++) for (let i = -room; i <= room; i++) if (!inMap(terrain, x + i, y + j) || terrain.solid[(y + j) * width + x + i]) return false
    return true
  }
  const clear = (at: Point, fromWays: number, fromCamps: number): boolean =>
    ways.every((way) => distance(way, at) >= fromWays) && map.camps.every((camp) => Math.hypot(camp.x + 0.5 - at.x, camp.y + 0.5 - at.y) >= fromCamps)

  const lairs: Point[] = []
  const spots: Point[] = []
  const { lair, spot } = LORD.places
  for (let tile = 0; tile <= last; tile++) {
    const x = tile % width
    const y = Math.floor(tile / width)
    const at = { x: x + 0.5, y: y + 0.5 }
    const far = walk[tile]!
    if (homeOf[tile] === 1) {
      if (far >= lair.walk.from && far <= lair.walk.to && distance(at, home) >= lair.fromCore && open(x, y, lair.room) && clear(at, lair.fromCrossings, lair.fromCamps)) lairs.push(at)
    } else if (homeOf[tile] === 0) {
      const even = Math.abs(far - walk[last - tile]!) <= spot.walkApart && Math.abs(distance(at, home) - distance(at, theirs)) <= spot.apart
      if (even && distance(at, centre) >= spot.fromMiddle && open(x, y, spot.room) && clear(at, spot.fromCrossings, spot.fromCamps)) spots.push(at)
    }
  }
  if (!lairs.length || !spots.length) return null
  const den = random.pick(lairs)
  const little = random.pick(spots)
  // on the other side of the middle, if there's room there
  const others = spots.filter((it) => distance(it, little) >= spot.betweenThem)
  const across = others.filter((it) => (it.x - centre.x) * (little.x - centre.x) + (it.y - centre.y) * (little.y - centre.y) < 0)
  if (!others.length) return null
  return { lairs: [den, { x: width - den.x, y: height - den.y }], spots: { little, lord: random.pick(across.length ? across : others) } }
}

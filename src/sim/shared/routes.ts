// A dragged line, turned into tiles and the way each Belt points.

import type { TeamId } from '../basics.ts'
import { buildingOf, type BuildingKind } from '../content/kinds.ts'
import type { GameMap } from '../map/types.ts'
import { DIRS, hasTile, indexOf, onGrid, portsOf, sameTile, stepFrom, surveyOf, type Dir, type Tile } from './tiles.ts'

export type Standing = { kind: BuildingKind; team: TeamId; first: Tile; dir: Dir }

/** What a line needs to know: the map, whose line it is, and what they know stands where. */
export type LineWorld = { map: GameMap; team: TeamId; standingOn(tile: number): Standing | null }

export type Laid = Tile & { dir: Dir }

/** How far a line looks for a way round. */
const SEARCH = 1600

export function standingAt(world: LineWorld, tile: Tile): Standing | null {
  return onGrid(world.map, tile) ? world.standingOn(indexOf(world.map, tile)) : null
}

/** Whether a Belt on `from` hands items to this. */
export function takesFrom(thing: Standing, from: Tile): boolean {
  if (thing.kind === 'core' || thing.kind === 'storage') return true
  if (buildingOf(thing.kind).flat) return true
  return portsOf(thing.kind, thing.first, thing.dir).in.some((port) => sameTile(port, from))
}

/** Free tiles from one to another, going round what's known. Both ends are allowed, whatever they are. */
export function wayRound(world: LineWorld, from: Tile, to: Tile): Tile[] | null {
  const { map } = world
  const { node, rock } = surveyOf(map)
  const start = indexOf(map, from)
  const goal = indexOf(map, to)
  const before = new Map<number, number>([[start, -1]])
  const queue: Tile[] = [from]
  // ties lean toward where it's going, so a turned line is the same line turned
  const first: Dir = Math.abs(to.x - from.x) >= Math.abs(to.y - from.y) ? (to.x >= from.x ? 0 : 2) : to.y >= from.y ? 1 : 3
  for (let head = 0; head < queue.length && head < SEARCH; head++) {
    const here = queue[head]!
    const index = indexOf(map, here)
    if (index === goal) {
      const way: Tile[] = []
      for (let at = index; at !== -1; at = before.get(at)!) way.push({ x: at % map.width, y: Math.floor(at / map.width) })
      return way.reverse()
    }
    for (const turn of DIRS) {
      const next = stepFrom(here, ((first + turn) % 4) as Dir)
      if (!onGrid(map, next)) continue
      const at = indexOf(map, next)
      if (before.has(at)) continue
      if (at !== goal && (rock[at] || node[at] || world.standingOn(at))) continue
      before.set(at, index)
      queue.push(next)
    }
  }
  return null
}

/** A line dragged from or to a factory building really starts at its output and ends at its input. */
function toPorts(world: LineWorld, dragged: readonly Tile[]): Tile[] {
  const solidAt = (tile: Tile): Standing | null => {
    const thing = standingAt(world, tile)
    return thing && thing.team === world.team && !buildingOf(thing.kind).flat ? thing : null
  }
  const head = solidAt(dragged[0]!)
  const tail = solidAt(dragged[dragged.length - 1]!)
  const start = head ? portsOf(head.kind, head.first, head.dir).out : null
  let end: Tile | null = null
  if (tail && tail !== head) {
    const into = portsOf(tail.kind, tail.first, tail.dir).in
    end = into.find((port) => !standingAt(world, port)) ?? into[0] ?? null
  }
  if (!start && !end) return [...dragged]

  const inside = (thing: Standing, tile: Tile): boolean => {
    const { size } = buildingOf(thing.kind)
    return hasTile({ x: thing.first.x, y: thing.first.y, w: size, h: size }, tile)
  }
  const middle = [...dragged]
  if (start && head) while (middle.length && inside(head, middle[0]!)) middle.shift()
  if (end && tail) while (middle.length && inside(tail, middle[middle.length - 1]!)) middle.pop()
  const wanted = [...(start ? [start] : []), ...middle, ...(end ? [end] : [])]
  const line: Tile[] = []
  for (const tile of wanted) {
    const last = line[line.length - 1]
    if (!last) line.push(tile)
    else if (!sameTile(last, tile)) line.push(...(wayRound(world, last, tile)?.slice(1) ?? [tile]))
  }
  return line
}

const towards = (from: Tile, to: Tile): Dir | undefined => DIRS.find((dir) => sameTile(stepFrom(from, dir), to))

/** `turn` is the last Belt's way, if the Player turned it by hand. */
export function layBelts(world: LineWorld, dragged: readonly Tile[], turn: Dir | null): Laid[] {
  if (dragged.length === 0) return []
  const path = toPorts(world, dragged)
  const laid: Laid[] = []
  path.forEach((tile, i) => {
    const here = standingAt(world, tile)
    if (here && here.kind !== 'belt') return
    const next = path[i + 1]
    const last = path[i - 1]
    if (next) {
      const dir = towards(tile, next)
      if (dir !== undefined) laid.push({ ...tile, dir })
      return
    }
    if (turn !== null) {
      laid.push({ ...tile, dir: turn })
      return
    }
    if (here && path.length > 1) return // joins a line that's there already
    // out of a Port it points away from it, and otherwise on the way it was dragged
    let dir: Dir = (last && towards(last, tile)) ?? 0
    if (!last)
      for (const way of DIRS) {
        const thing = standingAt(world, stepFrom(tile, way))
        if (!thing || thing.team !== world.team) continue
        const { out } = portsOf(thing.kind, thing.first, thing.dir)
        if (out && sameTile(out, tile)) dir = ((way + 2) % 4) as Dir
      }
    const into = [dir, ...DIRS].find((way) => {
      const beside = stepFrom(tile, way)
      if (last && sameTile(beside, last)) return false
      const thing = standingAt(world, beside)
      return thing !== null && thing.team === world.team && !buildingOf(thing.kind).flat && takesFrom(thing, tile)
    })
    laid.push({ ...tile, dir: into ?? dir })
  })
  return laid
}

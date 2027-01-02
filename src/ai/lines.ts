// Factory lines: a computer player finds what isn't joined up, and joins it. It keeps no plan, so a cut line mends itself.

import { distance, type Point } from '../sim/basics.ts'
import { isGood, type Item } from '../sim/content/items.ts'
import { buildingOf, type BuildingKind } from '../sim/content/kinds.ts'
import { areaCentre } from '../sim/map/shape.ts'
import type { MapNode } from '../sim/map/types.ts'
import type { Order } from '../sim/orders.ts'
import type { KnownStanding } from '../sim/shared/known.ts'
import { whyNotPlace } from '../sim/shared/placement.ts'
import { centreOf, DIRS, indexOf, portsOf, sameTile, stepFrom, tilesOf, type Dir, type Tile } from '../sim/shared/tiles.ts'
import { effort, findWay, firstNear, standsAt, type Atlas, type Way } from './atlas.ts'
import { AI } from './tuning.ts'

const SAME = 1e-6

export type Piece = { kind: BuildingKind; first: Tile; dir: Dir }
/** Everything to order for one job, all at once. */
export type Works = { pieces: Piece[]; ways: Way[] }

const isStore = (thing: { kind: BuildingKind }): boolean => thing.kind === 'core' || thing.kind === 'miniCore'
const isFlat = (thing: { kind: BuildingKind }): boolean => buildingOf(thing.kind).flat === true

export function ordersFor({ pieces, ways }: Works): Order[] {
  const orders = pieces.map(({ kind, first, dir }): Order => ({ type: 'build', kind, first, dir }))
  for (const { tiles, last, crosses } of ways) {
    // a line between each Underpass and the next, the last Belt before one pointing into it
    let from = 0
    tiles.forEach((tile, i) => {
      if (!crosses.includes(tile)) return
      if (i > from) orders.push({ type: 'line', kind: 'belt', path: tiles.slice(from, i), turn: wayTo(tiles[i - 1]!, tile) })
      orders.push({ type: 'build', kind: 'underpass', first: tile, dir: 0 })
      from = i + 1
    })
    if (from < tiles.length) orders.push({ type: 'line', kind: 'belt', path: tiles.slice(from), turn: last })
  }
  return orders
}

/** A line's first tiles as one Order, and the rest as another: all of an Order has to be in sight. */
export function splitLine(line: Order & { type: 'line' }, at: number): [Order, Order] {
  const { path } = line
  return [{ ...line, path: path.slice(0, at), turn: wayTo(path[at - 1]!, path[at]!) }, { ...line, path: path.slice(at) }]
}

const wayTo = (from: Tile, to: Tile): Dir => DIRS.find((dir) => sameTile(stepFrom(from, dir), to))!

/** Where items from a tile end up. */
export type Trace = { reaches: KnownStanding } | { stops: Tile; belt: Tile | null }

export function traceFrom(atlas: Atlas, start: Tile): Trace {
  const team = atlas.known.view.you.team
  const seen = new Set<KnownStanding>()
  const follow = (from: Tile, firstDir: Dir | null, firstBelt: Tile | null): Trace => {
    let at = from
    let dir = firstDir
    let belt = firstBelt
    for (;;) {
      const thing = standsAt(atlas, at)
      if (!thing || thing.team !== team) return { stops: at, belt }
      if (thing.kind === 'underpass' && dir !== null) {
        belt = at
        at = stepFrom(at, dir)
        continue
      }
      if (seen.has(thing)) return { stops: at, belt }
      if (thing.kind === 'belt') {
        seen.add(thing)
        belt = at
        dir = thing.dir
        at = stepFrom(at, thing.dir)
        continue
      }
      if (thing.kind === 'splitter') {
        seen.add(thing)
        // its main line is straight on, if that's there
        const ways = dir === null ? atlas.dirs : [dir, ...atlas.dirs]
        for (const way of ways) {
          const next = stepFrom(at, way)
          const beside = standsAt(atlas, next)
          if (!beside || beside.team !== team || seen.has(beside)) continue
          if (beside.kind === 'belt' && sameTile(stepFrom(next, beside.dir), at)) continue
          const found = follow(next, way, at)
          if ('reaches' in found) return found
        }
        return { stops: at, belt }
      }
      // handed over only off a flat piece, and only at a Port
      if (belt && (isStore(thing) || portsOf(thing.kind, thing.first, thing.dir).in.some((port) => sameTile(port, belt!))))
        return { reaches: thing }
      return { stops: at, belt }
    }
  }
  return follow(start, null, null)
}

export function outOf(thing: KnownStanding): Tile | null {
  return portsOf(thing.kind, thing.first, thing.dir).out
}

export function takers(atlas: Atlas, item: Item): KnownStanding[] {
  return atlas.ours.filter((it) => (isStore(it) && isGood(item)) || buildingOf(it.kind).takes?.items.includes(item) === true)
}

/** Which way a Belt on a tile would point to feed one of these, directly or through a line that already does. */
export function intoOneOf(atlas: Atlas, targets: readonly KnownStanding[]): (tile: Tile) => Dir | null {
  const wanted = new Set(targets)
  const feeds = new Map<KnownStanding, boolean>()
  return (tile) => {
    for (const dir of atlas.dirs) {
      const next = standsAt(atlas, stepFrom(tile, dir))
      if (!next || next.team !== atlas.known.view.you.team) continue
      if (next.kind === 'belt') {
        if (sameTile(stepFrom(next.first, next.dir), tile)) continue
        let leads = feeds.get(next)
        if (leads === undefined) {
          const trace = traceFrom(atlas, next.first)
          leads = 'reaches' in trace && wanted.has(trace.reaches)
          feeds.set(next, leads)
        }
        if (leads) return dir
      } else if (!isFlat(next) && wanted.has(next)) {
        if (isStore(next) || portsOf(next.kind, next.first, next.dir).in.some((port) => sameTile(port, tile))) return dir
      }
    }
    return null
  }
}

/** One particular input to end at, which may not be there yet. */
type Into = { at: Point; way(tile: Tile): Dir | null }

/** Tiles a planned building takes, Ports and all. */
function takenBy(atlas: Atlas, piece: Piece): number[] {
  const { size } = buildingOf(piece.kind)
  const ports = portsOf(piece.kind, piece.first, piece.dir)
  const tiles = [...tilesOf({ x: piece.first.x, y: piece.first.y, w: size, h: size }), ...ports.in]
  if (ports.out) tiles.push(ports.out)
  return tiles.map((tile) => indexOf(atlas.known.map, tile))
}

/**
 * A machine and the Belts to and from it: in from each of `starts`, out to any of `dests`.
 * The shortest of the first few that work.
 */
export function planMachine(
  atlas: Atlas,
  kind: BuildingKind,
  starts: readonly Tile[],
  dests: readonly KnownStanding[],
  already: ReadonlySet<number> = new Set(),
  { into, roomToTap = 0 }: { into?: Into; roomToTap?: number } = {},
): Works | null {
  const { known, planning, before, centre } = atlas
  const { map } = known
  const { size } = buildingOf(kind)
  if (starts.length === 0 || (dests.length === 0 && !into)) return null
  const froms = starts.map(centre)
  const to = into?.at ?? dests.reduce<Point>((best, it) => {
    const by = distance(it, froms[0]!) - distance(best, froms[0]!)
    return by < -SAME || (by <= SAME && before(it, best) < 0) ? it : best
  }, dests[0]!)
  const middle: Point = {
    x: (froms.reduce((sum, at) => sum + at.x, 0) / froms.length + to.x) / 2,
    y: (froms.reduce((sum, at) => sum + at.y, 0) / froms.length + to.y) / 2,
  }
  const wanted = firstNear(atlas, middle, size)
  const spots: { first: Tile; at: Point; far: number }[] = []
  const round = AI.build.searchRound
  for (let dy = -round; dy <= round; dy++) {
    for (let dx = -round; dx <= round; dx++) {
      const first = { x: wanted.x + dx, y: wanted.y + dy }
      const at = centreOf(map, kind, first)
      spots.push({ first, at, far: froms.reduce((sum, from) => sum + distance(from, at), distance(at, to)) })
    }
  }
  spots.sort((a, b) => (Math.abs(a.far - b.far) > SAME ? a.far - b.far : before(a.at, b.at)))

  const out = into?.way ?? intoOneOf(atlas, dests)
  let best: Works | null = null
  let shortest = Infinity
  let tried = 0
  let worked = 0
  const enough = effort.tiles + AI.build.mostEffort
  for (const { first, at } of spots) {
    if (tried >= AI.build.tries || worked >= AI.build.compare || effort.tiles > enough) break
    if (whyNotPlace(planning, kind, first)) continue
    if (roomToTap && distance(at, to) < roomToTap * map.tile) continue
    const footprint = tilesOf({ x: first.x, y: first.y, w: size, h: size }).map((tile) => indexOf(map, tile))
    // off other Ports, and off what's planned
    if (footprint.some((tile) => already.has(tile)) || starts.some((start) => footprint.includes(indexOf(map, start)))) continue
    if (coversPort(atlas, first, size)) continue
    tried++
    for (const dir of atlas.dirs) {
      const piece = { kind, first, dir }
      const ports = portsOf(kind, first, dir)
      if (ports.in.length < starts.length || !ports.out) continue
      if (![...ports.in.slice(0, starts.length), ports.out].every((tile) => atlas.free(tile) && !already.has(indexOf(map, tile)))) continue
      const taken = new Set([...already, ...footprint])
      const ways: Way[] = []
      for (let i = 0; i < starts.length; i++) {
        const port = ports.in[i]!
        const blocked = new Set(taken)
        for (const tile of takenBy(atlas, piece)) if (tile !== indexOf(map, port)) blocked.add(tile)
        const inward = atlas.dirs.find((way) => footprint.includes(indexOf(map, stepFrom(port, way))))!
        const way = findWay(atlas, starts[i]!, (tile) => (sameTile(tile, port) ? inward : null), blocked)
        if (!way) break
        ways.push(way)
        for (const tile of way.tiles) taken.add(indexOf(map, tile))
      }
      if (ways.length < starts.length) continue
      const onward = findWay(atlas, ports.out, out, taken)
      if (!onward) continue
      ways.push(onward)
      worked++
      const length = ways.reduce((sum, way) => sum + way.tiles.length, 0)
      if (length >= shortest) continue
      shortest = length
      best = { pieces: [piece], ways }
    }
  }
  return best
}

function coversPort(atlas: Atlas, first: Tile, size: number): boolean {
  const area = { x: first.x, y: first.y, w: size, h: size }
  const inside = (tile: Tile): boolean => tile.x >= area.x && tile.y >= area.y && tile.x < area.x + area.w && tile.y < area.y + area.h
  return atlas.ours.some((it) => {
    if (isFlat(it)) return false
    const ports = portsOf(it.kind, it.first, it.dir)
    return ports.in.some(inside) || (ports.out !== null && inside(ports.out))
  })
}

/** A digger on or beside a node, with what it feeds: a line to it, or a new one of it with its line out. */
export function planDigger(atlas: Atlas, kind: BuildingKind, node: MapNode, refinery: BuildingKind): Works | null {
  const { known, planning, before, dirs } = atlas
  const { map } = known
  const { size, makes, on } = buildingOf(kind)
  if (!makes) return null
  const nodeAt = areaCentre(map, node)
  const fed = new Set<KnownStanding>()
  for (const it of atlas.ours) {
    if (it.kind !== kind) continue
    const trace = traceFrom(atlas, outOf(it)!)
    if ('reaches' in trace) fed.add(trace.reaches)
  }
  const hungry = atlas.ours.filter((it) => it.kind === refinery && !fed.has(it))
  const stores = atlas.ours.filter(isStore)
  const toward: Point = hungry[0] ?? atlas.core

  const spots: { piece: Piece; out: Tile; away: number; at: Point }[] = []
  const over = on ? 0 : size // beside means round its outside
  for (let y = node.y - over; y <= node.y + node.h - size + over; y++) {
    for (let x = node.x - over; x <= node.x + node.w - size + over; x++) {
      const first = { x, y }
      if (whyNotPlace(planning, kind, first) || coversPort(atlas, first, size)) continue
      for (const dir of dirs) {
        const out = portsOf(kind, first, dir).out!
        if (!atlas.free(out)) continue
        spots.push({ piece: { kind, first, dir }, out, away: distance(atlas.centre(out), toward) + distance(atlas.centre(out), nodeAt) / 4, at: atlas.centre(out) })
      }
    }
  }
  spots.sort((a, b) => (Math.abs(a.away - b.away) > SAME ? a.away - b.away : before(a.at, b.at)))
  for (const { piece, out } of spots.slice(0, 8)) {
    const taken = new Set(takenBy(atlas, piece).filter((tile) => tile !== indexOf(map, out)))
    if (hungry.length) {
      const way = findWay(atlas, out, intoOneOf(atlas, hungry), taken)
      if (way) return { pieces: [piece], ways: [way] }
      continue
    }
    const works = planMachine(atlas, refinery, [out], stores, taken)
    if (works) return { pieces: [piece, ...works.pieces], ways: works.ways }
  }
  return null
}

/** Where a digger could go on a node, best first for getting what it digs to a place. */
function diggerSpots(atlas: Atlas, kind: BuildingKind, node: MapNode, toward: Point): { piece: Piece; out: Tile }[] {
  const { size } = buildingOf(kind)
  const spots: { piece: Piece; out: Tile; away: number; at: Point }[] = []
  for (let y = node.y; y <= node.y + node.h - size; y++) {
    for (let x = node.x; x <= node.x + node.w - size; x++) {
      const first = { x, y }
      if (whyNotPlace(atlas.planning, kind, first) || coversPort(atlas, first, size)) continue
      for (const dir of atlas.dirs) {
        const out = portsOf(kind, first, dir).out!
        if (!atlas.free(out)) continue
        const at = atlas.centre(out)
        spots.push({ piece: { kind, first, dir }, out, away: distance(at, toward), at })
      }
    }
  }
  spots.sort((a, b) => (Math.abs(a.away - b.away) > SAME ? a.away - b.away : atlas.before(a.at, b.at)))
  return spots
}

/** A machine that needs two things dug up, with a digger for each and its line out: all of it at once. */
export function planPair(atlas: Atlas, machine: BuildingKind, diggers: readonly [BuildingKind, BuildingKind], nodes: readonly [MapNode, MapNode], dests: readonly KnownStanding[]): Works | null {
  const { map } = atlas.known
  const [a, b] = [areaCentre(map, nodes[0]), areaCentre(map, nodes[1])]
  // each on the side of its node that's nearer the Core, which is between them
  const spots = [diggerSpots(atlas, diggers[0], nodes[0], atlas.core), diggerSpots(atlas, diggers[1], nodes[1], atlas.core)] as const
  if (distance(a, b) < SAME) return null
  for (const one of spots[0].slice(0, 2)) {
    for (const other of spots[1].slice(0, 2)) {
      const taken = new Set([...takenBy(atlas, one.piece), ...takenBy(atlas, other.piece)])
      for (const { out } of [one, other]) taken.delete(indexOf(map, out))
      // far enough off that others can be fed from its line, if there's room
      const works = planMachine(atlas, machine, [one.out, other.out], dests, taken, { roomToTap: AI.build.roomToTap })
        ?? planMachine(atlas, machine, [one.out, other.out], dests, taken)
      if (works) return { pieces: [one.piece, other.piece, ...works.pieces], ways: works.ways }
    }
  }
  return null
}

/** The first thing of the Team's whose output leads nowhere, joined up. */
export function planJoin(atlas: Atlas, refineryFor: (item: Item) => BuildingKind | null): Works | null {
  for (const thing of atlas.ours) {
    const { makes } = buildingOf(thing.kind)
    if (!makes) continue
    const out = outOf(thing)!
    const trace = traceFrom(atlas, out)
    const wanted = takers(atlas, makes.item)
    if ('reaches' in trace && wanted.includes(trace.reaches)) continue
    const starts = 'stops' in trace ? [trace.stops, trace.belt, out] : [out]
    for (const start of starts) {
      if (!start) continue
      if (wanted.length) {
        const way = findWay(atlas, start, intoOneOf(atlas, wanted), new Set())
        if (way) return { pieces: [], ways: [way] }
        continue
      }
      const refinery = refineryFor(makes.item)
      if (!refinery) break
      const works = planMachine(atlas, refinery, [start], atlas.ours.filter(isStore))
      if (works) return works
    }
  }
  return null
}

/**
 * A machine fed by Splitters tapped into lines that carry what it takes. `part` is which of AI.build.taps places
 * along the lines to try: near their start first, then further, since which works depends on what's in the way.
 * `without` is something it will be fed some other way.
 */
export function planTapped(atlas: Atlas, kind: BuildingKind, dests: readonly KnownStanding[], part: number, { without, into }: { without?: Item; into?: Into } = {}): Works | null {
  const { takes } = buildingOf(kind)
  if (!takes || (dests.length === 0 && !into)) return null
  const { map, view } = atlas.known
  // for each thing it takes: everywhere a line of it could be tapped
  const choices: { tap: Tile | null; start: Tile }[][] = []
  for (const item of takes.items) {
    if (item === without) continue
    const found: { tap: Tile | null; start: Tile }[] = []
    for (const maker of atlas.ours) {
      if (buildingOf(maker.kind).makes?.item !== item) continue
      for (const piece of lineAfter(atlas, maker)) {
        // a Splitter that's there already needs no new one
        const splits = piece.kind === 'splitter'
        if (!splits && (piece.kind !== 'belt' || piece.owner !== view.you.player)) continue
        for (const dir of atlas.dirs) {
          const start = stepFrom(piece.first, dir)
          if (atlas.free(start)) found.push({ tap: splits ? null : piece.first, start })
        }
      }
    }
    if (found.length === 0) return null
    choices.push(found)
  }
  const picked: { tap: Tile | null; start: Tile }[] = []
  for (const found of choices) {
    const from = Math.floor((found.length * part) / AI.build.taps)
    const open = (it: { tap: Tile | null; start: Tile }): boolean =>
      !picked.some((other) => sameTile(other.start, it.start) || (other.tap && it.tap && sameTile(other.tap, it.tap)))
    const choice = found.slice(from).find(open)
    if (!choice) return null
    picked.push(choice)
  }
  const taps = picked.flatMap(({ tap }) => (tap ? [tap] : []))
  const works = planMachine(atlas, kind, picked.map(({ start }) => start), dests, new Set(taps.map((tap) => indexOf(map, tap))), into ? { into } : {})
  if (!works) return null
  return { pieces: [...taps.map((first): Piece => ({ kind: 'splitter', first, dir: atlas.dirs[0]! })), ...works.pieces], ways: works.ways }
}

/**
 * What feeds a machine that stands already, straight into an input nobody uses: two things on one line can block
 * each other for good. It comes after, so that its lines can go under the others.
 */
export function planFeeder(atlas: Atlas, kind: BuildingKind, machine: KnownStanding, part: number): Works | null {
  const { size } = buildingOf(machine.kind)
  const area = tilesOf({ x: machine.first.x, y: machine.first.y, w: size, h: size })
  const port = portsOf(machine.kind, machine.first, machine.dir).in.find(atlas.free)
  const inward = port && atlas.dirs.find((dir) => area.some((tile) => sameTile(tile, stepFrom(port, dir))))
  if (!port || inward === undefined) return null
  return planTapped(atlas, kind, [], part, { into: { at: atlas.centre(port), way: (tile) => (sameTile(tile, port) ? inward : null) } })
}

/** The flat pieces an item passes from a maker's output, following every branch. */
function lineAfter(atlas: Atlas, maker: KnownStanding): KnownStanding[] {
  const { team } = atlas.known.view.you
  const line: KnownStanding[] = []
  const waiting: { at: Tile; dir: Dir | null }[] = [{ at: outOf(maker)!, dir: null }]
  while (waiting.length && line.length < AI.build.tries) {
    const { at, dir } = waiting.shift()!
    const piece = standsAt(atlas, at)
    if (!piece || piece.team !== team || !isFlat(piece) || line.includes(piece)) continue
    line.push(piece)
    if (piece.kind === 'belt') waiting.push({ at: stepFrom(at, piece.dir), dir: piece.dir })
    else if (piece.kind === 'underpass') {
      if (dir !== null) waiting.push({ at: stepFrom(at, dir), dir })
    } else {
      for (const way of atlas.dirs) waiting.push({ at: stepFrom(at, way), dir: way })
    }
  }
  return line
}

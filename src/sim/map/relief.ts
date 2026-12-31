// Mountains and rivers: what shapes the ways across a big map. Made before anything else is put on it.
//
// Each Team has one line across the whole map between its home and the middle: a river, on some maps rising in a range that carries
// the line on. It's only open at a few crossings, so whoever goes from one base to the other takes one of its own and one of
// theirs. Further ranges stand by themselves with open ground all round, and part that ground into ways.

import type { Area, Point } from '../basics.ts'
import type { ReliefPlan } from '../content/map.ts'
import type { Random } from '../random.ts'
import type { Grid } from './shape.ts'

const OPEN = 0
export const MOUNTAIN = 1
export const RIVER = 2

/** One of the few ways through a line: its middle in tiles, which way the line runs there, how wide it is along the line, and what it goes through. */
export type Crossing = Point & { along: Point; wide: number; through: 'river' | 'mountains' }

export type Relief = {
  /** By tile: OPEN, MOUNTAIN or RIVER. */
  ground: Uint8Array
  /** By tile: 1 where the first Team, and 2 where the second, can walk without crossing a line. */
  homeOf: Uint8Array
  /** The first Team's. The other's are the same turned half round. */
  crossings: Crossing[]
  /** By tile: 1 where a crossing is shut while its guards live. The first Team's only. */
  shut: Uint8Array
}

/** Null when it came out wrong, and has to be tried again. */
export function makeRelief(random: Random, { width, height }: Pick<Grid, 'width' | 'height'>, core: Point, plan: ReliefPlan): Relief | null {
  const ground = new Uint8Array(width * height)
  const last = ground.length - 1
  /** Both Teams' at once. */
  const stamp = (at: Point, radius: number, what: number): void => {
    for (let y = Math.max(0, Math.floor(at.y - radius)); y <= Math.min(height - 1, at.y + radius); y++)
      for (let x = Math.max(0, Math.floor(at.x - radius)); x <= Math.min(width - 1, at.x + radius); x++) {
        if ((x + 0.5 - at.x) ** 2 + (y + 0.5 - at.y) ** 2 > radius * radius) continue
        const tile = y * width + x
        ground[tile] = ground[last - tile] = what
      }
  }

  const line = bend(random, width, height, plan)
  const { count, wide, spread, fromEdge } = plan.crossings
  const many = random.whole(count.fewest, count.most)
  // the range takes one end of the line, or none of it
  const range = random.next() < plan.range.chance ? random.pick(['top', 'bottom'] as const) : null
  const share = plan.range.share.from + random.next() * (plan.range.share.to - plan.range.share.from)
  const band = (height - 2 * fromEdge) / many
  const at = Array.from({ length: many }, (_, i) => fromEdge + band * (i + 0.5 + (random.next() - 0.5) * spread))
  // it ends well clear of a crossing, not in a stub beside one
  let end = height * (range === 'top' ? share : 1 - share)
  for (const y of at) if (Math.abs(end - y) < plan.range.clear) end = y + (end < y ? -1 : 1) * plan.range.clear
  const inRange = (y: number): boolean => (range === 'top' ? y < end : range === 'bottom' && y > end)

  const crossings: Crossing[] = []
  for (const y of at) {
    const slope = (line(y + 1) - line(y - 1)) / 2
    const long = Math.hypot(slope, 1)
    crossings.push({ x: line(y), y, along: { x: slope / long, y: 1 / long }, wide: random.whole(wide.from, wide.to), through: inRange(y) ? 'mountains' : 'river' })
  }

  const widths = [waver(random, 2), waver(random, 2)] as const
  const thick = (y: number, { from, to }: { from: number; to: number }, by: (at: number) => number): number => from + (to - from) * (0.5 + 0.5 * by(y / 18))
  // the river first, so that it comes out from under the range
  for (const what of [RIVER, MOUNTAIN])
    for (let y = -4; y <= height + 4; y += 0.5) {
      if (inRange(y) !== (what === MOUNTAIN)) continue
      stamp({ x: line(y), y }, what === RIVER ? thick(y, plan.river, widths[0]) : thick(y, plan.range.thick, widths[1]), what)
    }
  for (const crossing of crossings) {
    // straight through the line, whichever way that runs there
    const deep = plan.range.thick.to + 4
    for (let y = Math.max(0, Math.floor(crossing.y - deep)); y <= Math.min(height - 1, crossing.y + deep); y++)
      for (let x = Math.max(0, Math.floor(crossing.x - deep)); x <= Math.min(width - 1, crossing.x + deep); x++) {
        const [dx, dy] = [x + 0.5 - crossing.x, y + 0.5 - crossing.y]
        const { along } = crossing
        if (Math.abs(dx * along.x + dy * along.y) > crossing.wide / 2 || Math.abs(dy * along.x - dx * along.y) > deep) continue
        const tile = y * width + x
        ground[tile] = ground[last - tile] = OPEN
      }
  }

  // far enough from everything that an army gets by, wherever it stands
  const mine = (at: Point): boolean => Math.hypot(at.x - core.x, at.y - core.y) < Math.hypot(at.x - width + core.x, at.y - height + core.y) - 2
  const { ridges } = plan
  const middle = { x: width / 2, y: height / 2 }
  const spines: Point[] = []
  const turned = (at: Point): Point => ({ x: width - at.x, y: height - at.y })
  const wanted = [ridges.beyond, ridges.atHome].flatMap(({ fewest, most }, home) => Array.from({ length: random.whole(fewest, most) }, () => home === 1))
  let beyond = 0
  for (const home of wanted) {
    let best: { spine: Point[]; thick: number } | null = null
    let mostRoom = 0
    for (let tries = 0; tries < ridges.tries; tries++) {
      const { spine, radius } = spineAt(random, width, height, ridges)
      const bad = spine.some((at) => at.x < ridges.fromEdge || at.y < ridges.fromEdge || at.y > height - ridges.fromEdge || !mine(at) || at.x < line(at.y) !== home
        || Math.hypot(at.x - core.x, at.y - core.y) < ridges.fromCore || Math.hypot(at.x - middle.x, at.y - middle.y) < ridges.fromMiddle + radius
        || crossings.some((it) => Math.hypot(at.x - it.x, at.y - it.y) < ridges.fromCrossings + radius)
        || spine.some((other) => { const twin = turned(other); return Math.hypot(at.x - twin.x, at.y - twin.y) < 2 * radius + ridges.apart }))
      // the dearest to ask, and every third is near enough
      if (bad || !spine.every((at, n) => (n % 3 && n < spine.length - 1) || openRound(ground, width, height, at, radius + ridges.apart))) continue
      const room = Math.min(width, ...spines.map((it) => Math.hypot(it.x - spine[0]!.x, it.y - spine[0]!.y)), ...spines.map((it) => Math.hypot(it.x - spine.at(-1)!.x, it.y - spine.at(-1)!.y)))
      if (room <= mostRoom) continue
      best = { spine, thick: radius }
      mostRoom = room
    }
    if (!best) continue
    const { spine, thick: radius } = best
    const rough = waver(random, 2)
    spine.forEach((at, n) => {
      const end = Math.min(n, spine.length - 1 - n) / spine.length // it runs out at both ends
      stamp(at, Math.max(1.6, radius * Math.min(1, 0.45 + end * 2.4) * (0.88 + 0.12 * rough(n / 6))), MOUNTAIN)
    })
    spines.push(...spine, ...spine.map(turned))
    if (!home) beyond++
  }
  if (beyond < ridges.beyond.fewest) return null

  smooth(ground, width, height)
  const shut = shutBy(width, height, crossings)
  const homeOf = homes(ground, width, height, core, shut)
  if (!homeOf || !fillPockets(ground, width, height, core, plan.pocket)) return null
  return { ground, homeOf, crossings, shut }
}

/** A curve that never strays further than 1 from nought. */
function waver(random: Random, parts: number): (at: number) => number {
  const waves = Array.from({ length: parts }, (_, i) => ({ often: (0.7 + random.next() * 0.6) * (i + 1), from: random.next() * Math.PI * 2, share: 1 / (i + 1) }))
  const all = waves.reduce((sum, { share }) => sum + share, 0)
  return (at) => waves.reduce((sum, { often, from, share }) => sum + Math.sin(at * often + from) * share, 0) / all
}

/** How far across the first Team's line is, from the top of the map to the bottom. */
function bend(random: Random, width: number, height: number, { line }: ReliefPlan): (y: number) => number {
  const across = width * (line.across.from + random.next() * (line.across.to - line.across.from))
  const lean = line.lean.from + random.next() * (line.lean.to - line.lean.from)
  const winds = waver(random, 3)
  return (y) => across + (y - height / 2) * lean + winds(y / line.every) * line.winds
}

function spineAt(random: Random, width: number, height: number, { long, thick, turn }: ReliefPlan['ridges']): { spine: Point[]; radius: number } {
  const radius = thick.from + random.next() * (thick.to - thick.from)
  const length = random.whole(long.from, long.to)
  let heading = random.next() * Math.PI
  const bends = (random.next() - 0.5) * turn
  let at = { x: random.next() * (width / 2 + 10), y: random.next() * height }
  const spine: Point[] = []
  for (let i = 0; i <= length; i++) {
    spine.push(at)
    at = { x: at.x + Math.cos(heading), y: at.y + Math.sin(heading) }
    heading += bends / length
  }
  return { spine, radius }
}

function openRound(ground: Uint8Array, width: number, height: number, at: Point, radius: number): boolean {
  for (let y = Math.max(0, Math.floor(at.y - radius)); y <= Math.min(height - 1, at.y + radius); y++)
    for (let x = Math.max(0, Math.floor(at.x - radius)); x <= Math.min(width - 1, at.x + radius); x++)
      if (ground[y * width + x] !== OPEN && (x + 0.5 - at.x) ** 2 + (y + 0.5 - at.y) ** 2 <= radius * radius) return false
  return true
}

const beside = (tile: number, width: number, height: number): number[] => {
  const x = tile % width
  return [...(x > 0 ? [tile - 1] : []), ...(x < width - 1 ? [tile + 1] : []), ...(tile >= width ? [tile - width] : []), ...(tile < width * (height - 1) ? [tile + width] : [])]
}

/** Takes off single tiles that stick out, and fills single gaps: nobody catches on either. */
function smooth(ground: Uint8Array, width: number, height: number): void {
  for (let pass = 0; pass < 2; pass++) {
    const was = ground.slice()
    for (let tile = 0; tile < was.length; tile++) {
      // nearly all of it is like what's round it
      const same = was[tile]
      if (tile >= width && tile < was.length - width && was[tile - 1] === same && was[tile + 1] === same && was[tile - width] === same && was[tile + width] === same) continue
      const round = beside(tile, width, height).map((it) => was[it]!)
      const open = round.filter((it) => it === OPEN).length
      if (was[tile] !== OPEN && open >= 3) ground[tile] = OPEN
      else if (was[tile] === OPEN && round.length - open >= 3) ground[tile] = Math.min(...round.filter((it) => it !== OPEN))
    }
  }
}

/** Everywhere that can be walked to from a tile, as marks. */
function flood(ground: Uint8Array, width: number, height: number, from: number, shut: (tile: number) => boolean = () => false): Uint8Array {
  const reached = new Uint8Array(ground.length)
  const todo = [from]
  reached[from] = 1
  const go = (next: number): void => {
    if (reached[next] || ground[next] !== OPEN || shut(next)) return
    reached[next] = 1
    todo.push(next)
  }
  while (todo.length) {
    const tile = todo.pop()!
    const x = tile % width
    if (x > 0) go(tile - 1)
    if (x < width - 1) go(tile + 1)
    if (tile >= width) go(tile - width)
    if (tile < width * (height - 1)) go(tile + width)
  }
  return reached
}

/** A strip straight along the line at every crossing, and a little into what's on both sides of it. */
function shutBy(width: number, height: number, crossings: readonly Crossing[]): Uint8Array {
  const shut = new Uint8Array(width * height)
  for (const { x, y, along, wide } of crossings)
    for (let ty = Math.max(0, Math.floor(y - wide)); ty <= Math.min(height - 1, y + wide); ty++)
      for (let tx = Math.max(0, Math.floor(x - wide)); tx <= Math.min(width - 1, x + wide); tx++) {
        const [dx, dy] = [tx + 0.5 - x, ty + 0.5 - y]
        if (Math.abs(dx * along.x + dy * along.y) <= wide / 2 + 2 && Math.abs(dy * along.x - dx * along.y) <= 1.5) shut[ty * width + tx] = 1
      }
  return shut
}

/** Whose side of its line every tile is on. Null if a line has another way through than its crossings. */
function homes(ground: Uint8Array, width: number, height: number, core: Point, shut: Uint8Array): Uint8Array | null {
  const last = ground.length - 1
  const reached = flood(ground, width, height, Math.floor(core.y) * width + Math.floor(core.x), (tile) => shut[tile] === 1)
  if (reached[last - (Math.floor(core.y) * width + Math.floor(core.x))] || reached[Math.floor(height / 2) * width + Math.floor(width / 2)]) return null
  const homeOf = new Uint8Array(ground.length)
  for (let tile = 0; tile < homeOf.length; tile++) homeOf[tile] = reached[tile] ? 1 : reached[last - tile] ? 2 : 0
  return homeOf
}

/** Small bits of ground nobody could get to become part of what shuts them off. False if there's a big one. */
function fillPockets(ground: Uint8Array, width: number, height: number, core: Point, most: number): boolean {
  const reached = flood(ground, width, height, Math.floor(core.y) * width + Math.floor(core.x))
  const cut: number[] = []
  ground.forEach((it, tile) => { if (it === OPEN && !reached[tile]) cut.push(tile) })
  if (cut.length > most) return false
  const was = ground.slice()
  for (const tile of cut) ground[tile] = beside(tile, width, height).some((it) => was[it] === MOUNTAIN) ? MOUNTAIN : RIVER
  return reached[reached.length - 1 - (Math.floor(core.y) * width + Math.floor(core.x))] === 1
}

/** As areas one tile high, which is how a map keeps it. */
export function runsOf(ground: Uint8Array, width: number, what: number): Area[] {
  const runs: Area[] = []
  let run: Area | null = null
  for (let tile = 0; tile < ground.length; tile++) {
    const x = tile % width
    if (x === 0) run = null
    if (ground[tile] !== what) run = null
    else if (run) run.w++
    else runs.push((run = { x, y: Math.floor(tile / width), w: 1, h: 1 }))
  }
  return runs
}

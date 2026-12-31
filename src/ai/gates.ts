// The crossings of a map with rivers and mountains, as a computer player knows them: which it has seen shut, which are open by now, where
// that lets it go, and when it's strong enough to open one.

import { distance, type Point } from '../sim/basics.ts'
import { isBossKind } from '../sim/content/kinds.ts'
import { TUNING } from '../sim/content/tuning.ts'
import { worldSize } from '../sim/map/shape.ts'
import type { Known } from '../sim/shared/known.ts'
import { grownBy } from '../sim/shared/strength.ts'
import { isChampion } from './heroes.ts'
import { staysHome, type Look } from './mind.ts'
import { championWorth } from './relics.ts'
import { AI } from './tuning.ts'

const RULES = AI.gates
const SAME = 1e-6

/** A crossing its Team has seen shut. `tiles` are those it has seen thorns on. */
export type KnownGate = { at: Point; tiles: Set<number>; open: boolean }
/** Tiles that can be walked to from the Core: `sure` over ground that has been seen, and `maybe` if what hasn't been is open. */
export type Reach = { from: number; thorns: readonly number[]; sure: Uint8Array; maybe: Uint8Array }

const hasLines = ({ map }: Known): boolean => map.rivers.length > 0 || map.mountains.length > 0 || map.thorns.length > 0

export function learnGates({ known, mind }: Look): void {
  const { map, view } = known
  const { gates } = mind.team
  const centre = (tile: number): Point => ({ x: ((tile % map.width) + 0.5) * map.tile, y: (Math.floor(tile / map.width) + 0.5) * map.tile })
  const thorns = new Set(view.thorns)
  for (const tile of view.thorns) {
    if (gates.some((gate) => gate.tiles.has(tile))) continue
    const near = gates.find((gate) => distance(gate.at, centre(tile)) < RULES.across)
    if (near) near.tiles.add(tile)
    else gates.push({ at: centre(tile), tiles: new Set([tile]), open: false })
  }
  for (const gate of gates) {
    const all = [...gate.tiles].map(centre)
    gate.at = { x: all.reduce((sum, { x }) => sum + x, 0) / all.length, y: all.reduce((sum, { y }) => sum + y, 0) / all.length }
    gate.open = ![...gate.tiles].some((tile) => thorns.has(tile))
  }
}

function reachOf({ known, atlas, mind, seconds }: Look): Reach {
  const { team } = mind
  const { thorns } = known.view
  if (team.reach && team.reach.thorns === thorns && seconds - team.reach.from < RULES.lookEvery) return team.reach
  const { solid } = known.ground()
  const { width, tile } = known.map
  const last = solid.length - 1
  const flood = (seen: (tile: number) => boolean): Uint8Array => {
    const reached = new Uint8Array(solid.length)
    const core = Math.floor(atlas.core.y / tile) * width + Math.floor(atlas.core.x / tile)
    // out through the Core itself, which is solid
    const todo: number[] = []
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) todo.push(core + y * width + x)
    const go = (next: number): void => {
      if (reached[next] || solid[next] || !seen(next)) return
      reached[next] = 1
      todo.push(next)
    }
    while (todo.length) {
      const at = todo.pop()!
      const x = at % width
      if (x > 0) go(at - 1)
      if (x < width - 1) go(at + 1)
      if (at >= width) go(at - width)
      if (at + width <= last) go(at + width)
    }
    return reached
  }
  return (team.reach = { from: seconds, thorns, sure: flood((it) => known.explored(it)), maybe: flood(() => true) })
}

function reaches({ map }: Known, reached: Uint8Array, { x, y }: Point): boolean {
  const [column, row] = [Math.floor(x / map.tile), Math.floor(y / map.tile)]
  // beside a Node or a building is there
  for (let dy = -RULES.beside; dy <= RULES.beside; dy++)
    for (let dx = -RULES.beside; dx <= RULES.beside; dx++) {
      const [tx, ty] = [column + dx, row + dy]
      if (tx >= 0 && ty >= 0 && tx < map.width && ty < map.height && reached[ty * map.width + tx]) return true
    }
  return false
}

/** Whether it can walk there over ground it knows, as with anything it has seen. */
export const canGetTo = (look: Look, to: Point): boolean => !hasLines(look.known) || reaches(look.known, reachOf(look).sure, to)
/** Whether it might get there, to see what's on the way. */
export const mightGetTo = (look: Look, to: Point): boolean => !hasLines(look.known) || reaches(look.known, reachOf(look).maybe, to)

/** Whether guards would notice somebody there. */
export const byGuards = ({ mind }: Look, at: Point): boolean => mind.team.gates.some((gate) => !gate.open && distance(gate.at, at) < TUNING.gates.notice + RULES.clear)

/** On its own side of the middle, a crossing is in its own line. */
const isOwn = ({ known, atlas }: Look, { at }: KnownGate): boolean => (at.x - worldSize(known.map).width / 2) * atlas.forward < 0

/** Whether there's a way out from home: it knows of no river, one of its crossings is open, or it has seen all of a way to the middle, opened by others. */
export function isOut(look: Look): boolean {
  if (!hasLines(look.known) || look.mind.team.gates.some((gate) => gate.open && isOwn(look, gate))) return true
  const { width, height } = worldSize(look.known.map)
  return canGetTo(look, { x: width / 2, y: height / 2 })
}

/** Where it is, or where it must be as the map is mirrored. */
export function enemyCore({ known, atlas }: Look): Point {
  const found = known.buildings.find((it) => it.kind === 'core' && it.team !== known.view.you.team)
  if (found) return { x: found.x, y: found.y }
  const { width, height } = worldSize(known.map)
  return { x: width - atlas.core.x, y: height - atlas.core.y }
}

/** Whether the other Team's line has a crossing that it has seen shut and then open, or it has seen all of a way to their base. */
export const theirsIsOpen = (look: Look): boolean => look.mind.team.gates.some((gate) => gate.open && !isOwn(look, gate)) || canGetTo(look, enemyCore(look))

/** Whether it has come to a river or mountain and seen no crossing of it yet: then someone has to go and look. */
export const seeksWay = (look: Look): boolean => hasLines(look.known) && !look.mind.team.gates.some((gate) => isOwn(look, gate))

/** A place past its own line, or the other Team's: `free` to go to, or the shut crossing on the way there, or null if it knows of none. */
export function wayTo(look: Look, from: Point, to: Point): 'free' | KnownGate | null {
  const out = isOut(look)
  if (out && mightGetTo(look, to)) return 'free'
  let best: KnownGate | null = null
  let bestAway = Infinity
  for (const gate of look.mind.team.gates) {
    if (gate.open || isOwn(look, gate) === out) continue
    const away = distance(from, gate.at) + distance(gate.at, to)
    if (away > bestAway + SAME || (best && away >= bestAway - SAME && look.atlas.before(gate.at, best.at) >= 0)) continue
    best = gate
    bestAway = away
  }
  return best
}

/** Whether this much army opens a crossing, with a Hero of its Team who is up. */
export function armyOpens({ known, seconds }: Look, strength: number): boolean {
  const { view, me } = known
  if (strength < RULES.leastArmy || seconds < RULES.armyFrom) return false
  const heroes = me.role === null ? [] : view.entities.filter((it) => it.team === view.you.team && isChampion(it))
  const helped = heroes.reduce((sum, it) => sum + championWorth(known, it), 0)
  return strength + helped >= RULES.army * (me.role === null ? 1 : grownBy(seconds, true))
}

/** Where a Champion goes to open its Team's first crossing by itself, once it's strong enough and rested. */
export function gateToOpen(look: Look): Point | null {
  const { known, mind } = look
  const { champion, me } = known
  if (!champion || isOut(look) || staysHome(look)) return null
  if (me.level < (me.role === null ? RULES.withoutRolesFrom : RULES.heroFrom)) return null
  if (!mind.opensAlone && champion.health < champion.maxHealth * RULES.rested) return null
  const { width, height } = worldSize(known.map)
  const gate = wayTo(look, champion, { x: width / 2, y: height / 2 })
  return gate === null || gate === 'free' ? null : gate.at
}

/** Guards near enough to fight it, when it isn't there to open the crossing. */
export function strays(look: Look): boolean {
  const { known, mind } = look
  const { champion, view } = known
  if (!champion || !mind.team.gates.some((gate) => !gate.open && distance(gate.at, champion) < TUNING.gates.leash)) return false
  return view.entities.some((it) => it.team === null && !isBossKind(it.kind) && distance(it, champion) < RULES.strays && byGuards(look, it))
}

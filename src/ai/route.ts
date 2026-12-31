// The way an army takes over ground its Team knows: round Camps that may have monsters, shut crossings and the big monster, which it walks into
// otherwise. An Order only names a place, so it goes there a leg at a time.

import { distance, type Point } from '../sim/basics.ts'
import { TUNING } from '../sim/content/tuning.ts'
import { areaCentre } from '../sim/map/shape.ts'
import type { Known } from '../sim/shared/known.ts'
import { isEmpty } from './camps.ts'
import { bossHere } from '../sim/shared/lord.ts'
import type { Look } from './mind.ts'
import { AI } from './tuning.ts'

const RULES = AI.route

/** Where the big monster, the monster lord or his little boss is, or null while none of them is here. The one place that says so. */
export const monsterAt = ({ view, map }: Known): Point | null => bossHere(view, map)?.where ?? null

type Round = Point & { r: number }

/** What it keeps clear of, unless that's where it's going. */
function dangers(look: Look, to: Point): Round[] {
  const { known, mind } = look
  const { map } = known
  const rounds: Round[] = []
  for (const camp of map.camps) {
    if (isEmpty(look, camp)) continue
    rounds.push({ ...areaCentre(map, { x: camp.x, y: camp.y, w: 1, h: 1 }), r: TUNING.monsters.notice + RULES.clear })
  }
  for (const gate of mind.team.gates) if (!gate.open) rounds.push({ ...gate.at, r: TUNING.gates.notice + RULES.clear })
  const boss = monsterAt(known)
  if (boss) rounds.push({ ...boss, r: TUNING.bigMonster.notice + RULES.clear })
  return rounds.filter((it) => distance(it, to) > it.r)
}

/** Where the next leg of its way to a place ends: the place itself, if nothing lies between. */
export function legTo(look: Look, from: Point, to: Point): Point {
  const { known, atlas } = look
  const rounds = dangers(look, to)
  if (!rounds.length) return to
  const { map } = known
  const { width, height, tile } = map
  const { solid } = known.ground()
  const count = width * height
  // counted from its own side, so that the way is the same turned half round for the other Team
  const faced = (index: number): number => (atlas.forward > 0 ? index : count - 1 - index)
  const tileAt = ({ x, y }: Point): number =>
    faced(Math.min(height - 1, Math.max(0, Math.floor(y / tile))) * width + Math.min(width - 1, Math.max(0, Math.floor(x / tile))))
  const centre = (index: number): Point => {
    const at = faced(index)
    return { x: ((at % width) + 0.5) * tile, y: (Math.floor(at / width) + 0.5) * tile }
  }
  const costs = new Uint8Array(count).fill(1)
  for (const { x, y, r } of rounds) {
    // whoever walks at the side of a wide army comes nearer than its middle does
    const wide = r + RULES.wide
    for (let row = Math.max(0, Math.floor((y - wide) / tile)); row <= Math.min(height - 1, Math.floor((y + wide) / tile)); row++)
      for (let column = Math.max(0, Math.floor((x - wide) / tile)); column <= Math.min(width - 1, Math.floor((x + wide) / tile)); column++) {
        const away = Math.hypot((column + 0.5) * tile - x, (row + 0.5) * tile - y)
        const index = faced(row * width + column)
        if (away <= wide) costs[index] = Math.max(costs[index]!, away <= r ? RULES.danger : RULES.near)
      }
  }
  // and rather where somebody has been than through the dark
  for (let index = 0; index < count; index++) if (costs[index] === 1 && !known.explored(faced(index))) costs[index] = RULES.dark
  const [start, goal] = [tileAt(from), tileAt(to)]
  // a building, a Camp's rocks or a shut crossing is a place to go to as well
  const beside = (index: number): boolean =>
    Math.max(Math.abs((index % width) - (goal % width)), Math.abs(Math.floor(index / width) - Math.floor(goal / width))) <= RULES.beside
  // from the place back to it, so that each tile knows its next one
  const so = new Int32Array(count).fill(-1)
  const next = new Int32Array(count).fill(-1)
  const rings: number[][] = [[goal]]
  so[goal] = 0
  for (let far = 0; far < rings.length && next[start]! < 0 && start !== goal; far++)
    for (const at of rings[far] ?? []) {
      if (so[at] !== far) continue
      const x = at % width
      for (const [side, on] of [[at + 1, x < width - 1], [at - 1, x > 0], [at + width, at + width < count], [at - width, at >= width]] as const) {
        if (!on || (solid[faced(side)] && side !== start && !beside(side))) continue
        const cost = far + costs[side]!
        if (so[side]! >= 0 && so[side]! <= cost) continue
        so[side] = cost
        next[side] = at
        ;(rings[cost] ??= []).push(side)
      }
    }
  if (next[start]! < 0) return to
  const around = rounds.filter((it) => distance(it, from) >= it.r)
  const inside = (at: Point): boolean => around.some((it) => distance(it, at) < it.r)
  // as far along it as it can go straight without coming near any
  let end = start
  let rest = start
  for (let at = start, i = 0; at !== goal && i < RULES.longest; i++) {
    at = next[at]!
    const there = centre(at)
    const away = distance(from, there)
    let clear = true
    for (let part = tile; part < away && clear; part += tile) {
      const by = { x: from.x + ((there.x - from.x) * part) / away, y: from.y + ((there.y - from.y) * part) / away }
      clear = !inside(by) || costs[at] === RULES.danger
    }
    if (!clear && i >= RULES.shortest) break
    if (at === goal) return to
    end = at
    if (i >= RULES.shortest && rounds.every((it) => distance(it, there) >= RULES.rest)) rest = at
  }
  // it waits there for the last of them, and whoever stands near a Camp starts a fight. Never for only a few steps, or it would get nowhere
  const [far, stops] = [centre(end), centre(rest)]
  return distance(from, stops) >= Math.max(RULES.rest, distance(from, far) / 2) ? stops : far
}

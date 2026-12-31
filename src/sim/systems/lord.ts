// The monster lord's match: minions out of both Lairs, his little boss, and what stops once he comes. He himself is the big monster
// (monsters.ts), and the bigger waves come out of the Lairs too (waves.ts).
// Both Teams get the same at the same moment, turned half round.

import { TEAMS, ticks, type Point, type TeamId } from '../basics.ts'
import { bodyOf } from '../content/kinds.ts'
import { LORD, MINION } from '../content/lord.ts'
import { WAVES } from '../content/waves.ts'
import { standingSpot } from '../map/paths.ts'
import { addBody, type LordState, type World } from '../world.ts'
import { seconds } from './combat.ts'
import { sendOut } from './waves.ts'

export function tickLord(world: World): void {
  const { lord } = world
  if (!lord || lord.over) return
  const { little, minions } = lord
  if (!little.done && little.id === null && world.tick >= little.at) littleComes(world, lord)
  if (world.tick < minions.nextAt) return
  for (const team of TEAMS) sendMinions(world, lord, team)
  minions.sent++
  minions.nextAt += ticks(LORD.minions.every)
}

function sendMinions(world: World, { lairs }: LordState, team: TeamId): void {
  const { count, atOnce, spacing, growOver } = LORD.minions
  let there = 0
  for (const it of world.entities.values()) if (it.shape === 'body' && it.kind === MINION && it.wave?.team === team) there++
  const room = Math.min(count, atOnce - there)
  if (room <= 0) return
  const { forward } = world.teams[team]
  sendOut(world, team, Array.from({ length: room }, () => MINION), lairs[team], forward, { across: WAVES.rows.across, spacing }, 1 + seconds(world) / growOver)
}

export function littleComes(world: World, { little, spots }: LordState): void {
  little.done = false
  const { health, radius } = bodyOf('littleBoss')
  const biggest = Math.max(world.teams[0].size, world.teams[1].size)
  const at = standingSpot(world.wilds, spots.little, radius, spots.little)
  little.id = addBody(world, 'littleBoss', null, null, at, health * (1 + LORD.little.forEachTeammate * Math.max(0, biggest - 1))).id
}

/** Its lord comes for whoever did it, or sooner if he was already on his way. */
export function littleFell(world: World, by: TeamId | null): void {
  const { little } = world.lord!
  Object.assign(little, { id: null, done: true, lastKilledBy: by })
  world.bigMonster.backAt = Math.min(world.bigMonster.backAt, world.tick + ticks(LORD.lord.after))
}

/** From now on nobody else sets out, for either Team. Those on their way go on, and the little boss leaves. */
export function lordCame(world: World): void {
  const { lord } = world
  if (!lord || lord.over) return
  lord.over = true
  if (lord.little.id !== null) world.entities.delete(lord.little.id)
  Object.assign(lord.little, { id: null, done: true })
}

/** What everyone is told. Both bosses are marked for both Teams from a while before they come, so that it's a race. The Lairs aren't in it. */
export type LordNews = {
  minions: { at: number; sent: number }
  little: { here: boolean; at: number; done: boolean; lastKilledBy: TeamId | null }
  /** Nobody sets out any more. */
  over: boolean
  spots: { little: Point | null; lord: Point | null }
}

export function lordNews(world: World): LordNews | null {
  if (!world.lord) return null
  const { minions, little, over, spots } = world.lord
  const big = world.bigMonster
  const rounded = ({ x, y }: Point): Point => ({ x: Math.round(x), y: Math.round(y) })
  const littleTold = little.id !== null || !little.done && world.tick >= little.at - ticks(LORD.little.warning)
  const lordTold = big.id !== null || world.tick >= big.backAt - ticks(LORD.lord.warning)
  return {
    minions: { at: minions.nextAt, sent: minions.sent },
    little: { here: little.id !== null, at: little.at, done: little.done, lastKilledBy: little.lastKilledBy },
    over,
    spots: { little: littleTold ? rounded(spots.little) : null, lord: lordTold ? rounded(spots.lord) : null },
  }
}

// Quick signals to teammates: attack here, on my way, careful. Each is a mark at a place for a few seconds. An attack is asked of them
// too (requests.ts), so that they can answer. One Team's signals are never told to the other (view.ts).

import { TEAMS, ticks, type Point } from '../basics.ts'
import type { SignalKind } from '../content/signals.ts'
import { TUNING } from '../content/tuning.ts'
import type { Player, World } from '../world.ts'
import { askAttack, tooOften } from './requests.ts'

/** Only ever a place, and nothing is said about what's there: it may be a guess. */
export function signal(world: World, player: Player, kind: SignalKind, to: Point): string | null {
  if (![...world.players.values()].some((it) => it.team === player.team && it.id !== player.id)) return 'You have no teammates to signal'
  const why = tooOften(world, player)
  if (why) return why
  const team = world.teams[player.team]
  // their last of the same kind is out of date
  team.signals = team.signals.filter((it) => it.by !== player.id || it.kind !== kind)
  team.signals.push({ id: ++team.signalled, kind, by: player.id, at: { ...to }, until: world.tick + ticks(TUNING.signals.lasts) })
  if (kind === 'attack') askAttack(world, player, to)
  return null
}

export function tickSignals(world: World): void {
  for (const id of TEAMS) {
    const team = world.teams[id]
    if (team.signals.some(({ until }) => world.tick >= until)) team.signals = team.signals.filter(({ until }) => world.tick < until)
  }
}

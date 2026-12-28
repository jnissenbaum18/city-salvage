// XP: who gets it, and the levels it adds up to. There is one split (HANDOFF.md, "XP").
//
//   the earner keeps half, and the other half is divided evenly over the Team, earner included
//   with no earner, as when a Core kills, all of it is divided evenly

import type { PlayerId, TeamId } from '../basics.ts'
import { kindOf } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import type { Entity, Hit, Team, World } from '../world.ts'

/** XP from a Level to the next, or null at the highest. */
export function toNextLevel(level: number): number | null {
  const { most, base, each } = TUNING.xp.level
  return level < most ? base + each * level : null
}

/** A bigger Team needs more for each Team level. */
export function teamLevelOf(team: Team): number {
  let level = 1
  for (const needed of TUNING.xp.teamLevels) if (team.xp >= needed * team.size) level++
  return level
}

/** The one split. */
export function splitShares(world: World, team: TeamId, earner: PlayerId | null, amount: number): Map<PlayerId, number> {
  const players = [...world.players.values()].filter((player) => player.team === team)
  const kept = earner === null ? 0 : amount / 2
  const each = (amount - kept) / players.length
  return new Map(players.map(({ id }) => [id, each + (id === earner ? kept : 0)]))
}

function giveXp(world: World, team: TeamId, earner: PlayerId | null, amount: number): void {
  for (const [id, share] of splitShares(world, team, earner, amount)) {
    const player = world.players.get(id)!
    player.xp += share
    world.teams[team].xp += share
    for (let needed = toNextLevel(player.level); needed !== null && player.xp >= needed; needed = toNextLevel(player.level)) {
      player.xp -= needed
      player.level++
    }
  }
}

/** Items landing in a building's output. Each pays the same, wherever it is in its chain. */
export function rewardMade(world: World, owner: PlayerId, items: number): void {
  giveXp(world, world.players.get(owner)!.team, owner, TUNING.xp.eachItem * items)
}

/** All of a kill's XP comes now: hits pay nothing. Nobody is paid for what a monster kills. */
export function rewardKill(world: World, victim: Entity, killer: Hit): void {
  if (killer.team !== null) giveXp(world, killer.team, killer.player, kindOf(victim.kind).value * TUNING.xp.killTimesValue)
}

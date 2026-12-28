// XP and gold for what's finished: who gets it, and the Levels it adds up to. There is one split (HANDOFF.md, "XP").
//
//   the earner keeps half, and the other half is divided evenly over the Team, earner included
//   with no earner, as when a Core kills, all of it is divided evenly

import type { PlayerId, TeamId } from '../basics.ts'
import { kindOf } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import { championOf, type Entity, type Hit, type World } from '../world.ts'
import { tellPlayer } from './notices.ts'
import { picked, refreshHealth, teamLevelOf } from './stats.ts'

export { teamLevelOf }

/** XP from a Level to the next, or null at the highest. */
export function toNextLevel(level: number): number | null {
  const { most, base, each } = TUNING.xp.level
  return level < most ? base + each * level : null
}

/** The one split. */
export function splitShares(world: World, team: TeamId, earner: PlayerId | null, amount: number): Map<PlayerId, number> {
  const players = [...world.players.values()].filter((player) => player.team === team)
  const kept = earner === null ? 0 : amount / 2
  const each = (amount - kept) / players.length
  return new Map(players.map(({ id }) => [id, each + (id === earner ? kept : 0)]))
}

export function giveXp(world: World, team: TeamId, earner: PlayerId | null, amount: number): void {
  const before = teamLevelOf(world.teams[team])
  for (const [id, share] of splitShares(world, team, earner, amount)) {
    const player = world.players.get(id)!
    player.xp += share
    world.teams[team].xp += share
    const level = player.level
    for (let needed = toNextLevel(player.level); needed !== null && player.xp >= needed; needed = toNextLevel(player.level)) {
      player.xp -= needed
      player.level++
      player.points++
    }
    if (player.level === level) continue
    const champion = championOf(world, id)
    if (champion) {
      const more = champion.maxHealth
      refreshHealth(world, [champion])
      // a Level adds to health, and doesn't only stretch it
      champion.health = Math.min(champion.maxHealth, (champion.health / champion.maxHealth) * more + champion.maxHealth - more)
    }
    tellPlayer(world, id, `Level ${player.level}: ${player.points} point${player.points > 1 ? 's' : ''} to spend (Tab)`, false)
  }
  const now = teamLevelOf(world.teams[team])
  if (now === before) return
  refreshHealth(world, [...world.entities.values()].filter((thing) => thing.team === team))
  for (const player of world.players.values())
    if (player.team === team) tellPlayer(world, player.id, `Team level ${now}: stronger Units and buildings, a bigger base, more population`, false)
}

/** Items landing in a building's output. Each pays the same, wherever it is in its chain, and none pays gold. */
export function rewardMade(world: World, owner: PlayerId, items: number): void {
  const player = world.players.get(owner)!
  player.stats.made += items
  giveXp(world, player.team, owner, TUNING.xp.eachItem * items)
}

/** A Gold Mine's cycle. Its gold isn't the split: the owner has it in full, and each teammate half. */
export function rewardMined(world: World, owner: PlayerId): void {
  const miner = world.players.get(owner)!
  const rules = TUNING.income.mine
  const gold = rules.gold * (miner.picks.includes('deepMines') ? rules.deepMines : 1)
  for (const player of world.players.values()) {
    if (player.team !== miner.team) continue
    const got = gold * (player.id === owner ? 1 : rules.teammates) * player.income
    player.gold += got
    player.stats.mined += got
  }
  giveXp(world, miner.team, owner, rules.xp)
}

/** Each Team's XP a Player as a tick's deaths begin, so that the order they're paid in decides nothing. */
export type Standings = Record<TeamId, number>

export const standingsOf = (world: World): Standings => ({
  0: world.teams[0].xp / Math.max(1, world.teams[0].size),
  1: world.teams[1].xp / Math.max(1, world.teams[1].size),
})

/** All of a kill's XP and gold comes now: hits pay nothing. Nobody is paid for what a monster kills. */
export function rewardKill(world: World, victim: Entity, killer: Hit, standings: Standings = standingsOf(world)): void {
  if (killer.team === null) return
  const { income, xp } = TUNING
  const { value } = kindOf(victim.kind)
  let gold = value * income.killTimesValue
  if (victim.team !== null && standings[victim.team] > standings[killer.team] * income.behind.margin) gold *= income.behind.times
  const by = kindOf(killer.byKind)
  if (killer.player !== null && by.shape === 'body' && by.role === 'army' && picked(world, { owner: killer.player }, 'looters'))
    gold *= income.looters
  for (const [id, share] of splitShares(world, killer.team, killer.player, gold)) {
    const player = world.players.get(id)!
    player.gold += share
    player.stats.fought += share
  }
  giveXp(world, killer.team, killer.player, value * xp.killTimesValue)
}

// XP and gold for what's finished: who gets it, and the Levels it adds up to. There is one split (HANDOFF.md, "XP").
//
//   the earner keeps half, and the other half is divided evenly over the Team, earner included
//   with no earner, as when a Core kills, all of it is divided evenly

import { distance, ticks, type PlayerId, type Point, type TeamId } from '../basics.ts'
import { GOODS, isGood, type Good } from '../content/items.ts'
import { buildingOf, kindOf, recipeOf } from '../content/kinds.ts'
import { LORD } from '../content/lord.ts'
import { TUNING } from '../content/tuning.ts'
import { toNextLevel } from '../shared/levels.ts'
import { teamLevelsGive } from '../shared/strength.ts'
import { bigMonsterBonus, littleBossBonus, worthOf } from '../shared/worth.ts'
import { championOf, type Building, type Entity, type Hit, type Player, type World } from '../world.ts'
import { tellPlayer } from './notices.ts'
import { bringHome, hasSpoils } from './spoils.ts'
import { refreshHealth, roomFor, teamLevelOf } from './stats.ts'

export { teamLevelOf }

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
    levelUp(world, player)
  }
  teamLevelUp(world, team, before)
}

function levelUp(world: World, player: Player): void {
  const level = player.level
  for (let needed = toNextLevel(player.level, player.role); needed !== null && player.xp >= needed; needed = toNextLevel(player.level, player.role)) {
    player.xp -= needed
    player.level++
    player.points++
  }
  if (player.level === level) return
  const champion = championOf(world, player.id)
  if (champion) {
    const was = champion.maxHealth
    refreshHealth(world, [champion])
    // a Level adds to health, and doesn't only stretch it
    champion.health = Math.min(champion.maxHealth, (champion.health / champion.maxHealth) * was + champion.maxHealth - was)
  }
  tellPlayer(world, player.id, `Level ${player.level}: ${player.points} point${player.points > 1 ? 's' : ''} to spend (Tab)`, false)
}

function teamLevelUp(world: World, team: TeamId, before: number): void {
  const now = teamLevelOf(world.teams[team])
  if (now === before) return
  refreshHealth(world, [...world.entities.values()].filter((thing) => thing.team === team))
  for (const player of world.players.values())
    if (player.team === team) tellPlayer(world, player.id, `Team level ${now}! ${teamLevelsGive(now - before)}`, false)
}

/** Items landing in a building's output. Each pays the same, wherever it is in its chain, and none pays gold. */
export function rewardMade(world: World, owner: PlayerId, items: number): void {
  const player = world.players.get(owner)!
  player.stats.made += items
  giveXp(world, player.team, owner, TUNING.xp.eachItem * items)
}

/** A Collector's cycle on gold. Its gold isn't the split: the owner has it in full, and each teammate half. */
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

/** Gets it all, and so does everyone else on the Team: for the big monster's bonus. */
function giveWhole(world: World, id: PlayerId, amount: number): void {
  const player = world.players.get(id)!
  player.xp += amount
  world.teams[player.team].xp += amount
  levelUp(world, player)
}

/** What killing the big monster wins, as well as the kill. */
export function rewardBigMonster(world: World, team: TeamId, at: Point): void {
  const rules = TUNING.bigMonster
  const bonus = bigMonsterBonus(world.bigMonster.fallen)
  const winners = world.teams[team]
  const before = teamLevelOf(winners)
  let trophies = 0
  for (const player of world.players.values()) {
    if (player.team !== team) continue
    player.gold += bonus.gold
    giveWhole(world, player.id, bonus.xp)
    const champion = championOf(world, player.id)
    if (champion && distance(champion, at) < rules.trophy.within) trophies = Math.max(trophies, player.picks.includes('hunter') || player.picks.includes('bigGame') ? 2 : 1)
  }
  const room = roomFor(world, winners)
  const times = 1 + TUNING.goodsForEachTeammate * Math.max(0, winners.size - 1)
  for (const good of GOODS) {
    const won = ((rules.goods as Partial<Record<Good, number>>)[good] ?? 0) * times
    winners.goods[good] = Math.max(winners.goods[good], Math.min(room, winners.goods[good] + won))
  }
  // the monster lord's own is much more
  const { buff, breaking } = world.lord ? LORD.lord : rules
  winners.buffUntil = world.tick + ticks(buff.seconds)
  winners.buffTimes = buff.times
  winners.breakingUntil = world.tick + ticks(breaking.seconds)
  winners.breakingTimes = breaking.times
  const held = Math.min(rules.trophy.most, winners.trophies + trophies)
  const won = held > winners.trophies
  winners.trophies = held
  teamLevelUp(world, team, before)
  for (const player of world.players.values())
    if (player.team === team && won) tellPlayer(world, player.id, `Trophy ${held}: your Team hits ${Math.round(rules.trophy.damage * 100 * held)}% harder for the rest of the match`, false)
}

/** A little of what the big monster gives, and all of its first gift against buildings. */
export function rewardLittleBoss(world: World, team: TeamId): void {
  const { breaking } = TUNING.bigMonster
  const winners = world.teams[team]
  const before = teamLevelOf(winners)
  const { gold, xp } = littleBossBonus()
  for (const player of world.players.values()) {
    if (player.team !== team) continue
    player.gold += gold
    giveWhole(world, player.id, xp)
  }
  winners.breakingUntil = world.tick + ticks(breaking.seconds)
  winners.breakingTimes = breaking.times
  teamLevelUp(world, team, before)
}

/** Not a Core, Belts or Walls. */
function isLooted({ kind }: Building): boolean {
  const { flat, ownPass, cost } = buildingOf(kind)
  return !flat && !ownPass && cost !== undefined
}

/** Army Units that destroy a building bring goods home. */
export function rewardLoot(world: World, victim: Entity, killer: Hit): void {
  if (victim.shape !== 'building' || killer.team === null || killer.player === null) return
  const by = kindOf(killer.byKind)
  if (!isLooted(victim) || by.shape !== 'body' || by.role !== 'army') return
  const team = world.teams[killer.team]
  bringHome(world, team, { stone: TUNING.loot, planks: TUNING.loot })
  if (!hasSpoils(world, killer.player)) return
  const made = recipeOf(victim)?.item
  if (made === undefined || !isGood(made)) return
  const got = bringHome(world, team, { [made]: TUNING.spoils.building.made })
  if (got) tellPlayer(world, killer.player, `Spoils: ${got}`, false)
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
  const { income, spoils } = TUNING
  const { gold: full, xp } = worthOf(victim.kind, victim.shape === 'body' ? victim.times.xp : 1)
  let gold = full
  if (victim.team !== null && standings[victim.team] > standings[killer.team] * income.behind.margin) gold *= income.behind.times
  const by = kindOf(killer.byKind)
  if (killer.player !== null && by.shape === 'body' && by.role === 'army' && hasSpoils(world, killer.player)) {
    gold *= spoils.gold
    if (victim.shape === 'building' && isLooted(victim)) gold += buildingOf(victim.kind).cost!.gold * spoils.building.gold
  }
  for (const [id, share] of splitShares(world, killer.team, killer.player, gold)) {
    const player = world.players.get(id)!
    player.gold += share
    player.stats.fought += share
  }
  giveXp(world, killer.team, killer.player, xp)
}

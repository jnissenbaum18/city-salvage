// Hitting, being hit and dying.
//
// Hits are decided during a tick and all land at its end, so the Team listed first never strikes first.
// Two that would each kill the other both die, and two Cores falling in the same tick is a draw.

import { distance, TEAMS, ticks, TICKS_PER_SECOND, type EntityId } from '../basics.ts'
import { ABILITIES } from '../content/abilities.ts'
import { bodyOf, kindOf } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import { championOf, leaveWreck, removeBuilding, type Entity, type Hit, type World } from '../world.ts'
import { championFell } from './champions.ts'
import { gapTo, SAME } from './geometry.ts'
import { spill } from './inventory.ts'
import { rewardBigMonster, rewardKill, rewardLoot, standingsOf } from './rewards.ts'
import { damageOf, frosts, picked, reachOf, siegeMinutes, siegeStrength, splashOf } from './stats.ts'

export { damageOf }

export const seconds = (world: World): number => world.tick / TICKS_PER_SECOND

export const isEnemy = (a: Entity, b: Entity): boolean => a.team !== b.team

export function inReach(world: World, attacker: Entity, victim: Entity): boolean {
  return kindOf(attacker.kind).attack !== undefined && gapTo(world.map, attacker, victim) <= reachOf(world, attacker) + SAME
}

const isFlat = (thing: Entity): boolean => {
  const stats = kindOf(thing.kind)
  return stats.shape === 'building' && stats.flat === true
}

/** Splash, Bolts and the like pass over flat things. */
export { isFlat }

/** One attack, if it's ready. */
export function strike(world: World, attacker: Entity, victim: Entity): void {
  const attack = kindOf(attacker.kind).attack
  if (!attack || attacker.readyAt > world.tick) return

  let rate = 1
  let raging = false
  if (attacker.shape === 'body') {
    if (attacker.cryUntil > world.tick) rate *= ABILITIES.warCry.haste
    raging = attacker.rageUntil > world.tick
    if (raging) rate *= ABILITIES.rage.rate
    attacker.facing = Math.atan2(victim.y - attacker.y, victim.x - attacker.x)
  }
  attacker.readyAt = world.tick + ticks(attack.cooldown / rate)

  let damage = damageOf(world, attacker)
  if (attacker.shape === 'body') attacker.struckAt = world.tick
  const slows = frosts(world, attacker) ? TUNING.growth.frostSlow : undefined
  if (victim.shape === 'building') damage *= attack.againstBuildings ?? 1
  addHit(world, attacker, victim.id, damage, slows)
  if (raging) attacker.health = Math.min(attacker.maxHealth, attacker.health + damage * ABILITIES.rage.heal)

  const splash = splashOf(world, attacker)
  if (splash) {
    for (const other of world.entities.values()) {
      if (other === victim || !isEnemy(attacker, other) || isFlat(other)) continue
      // monsters' splash spares buildings, or standing a monster by your own Belts would empty them
      if (attacker.team === null && other.shape === 'building') continue
      if (gapTo(world.map, victim, other) < splash) addHit(world, attacker, other.id, damage * TUNING.fight.splashShare, slows)
    }
  }
  world.happened.push({
    type: 'shot',
    from: { x: attacker.x, y: attacker.y },
    fromKind: attacker.kind,
    to: { x: victim.x, y: victim.y },
    toKind: victim.kind,
    by: attacker.kind,
    team: attacker.team,
    victimTeam: victim.team,
  })
}

function addHit(world: World, attacker: Entity, victim: EntityId, amount: number, slows?: number): void {
  const hit: Hit = { victim, amount, team: attacker.team, player: attacker.owner, by: attacker.id, byKind: attacker.kind }
  if (slows !== undefined) hit.slows = slows
  world.hits.push(hit)
}

function damageTaken(world: World, victim: Entity, hit: Hit): number {
  const { growth, siege } = TUNING
  let amount = hit.amount * (kindOf(hit.byKind).attack?.against?.[victim.kind] ?? 1)
  if (victim.shape === 'building') return amount * siegeStrength(world)
  const { role } = bodyOf(victim.kind)
  const by = kindOf(hit.byKind)
  const byChampion = by.shape === 'body' && by.role === 'champion'
  if (byChampion && role === 'army') amount /= 1 + siegeMinutes(world) * siege.tough
  if (byChampion && role === 'monster' && picked(world, { owner: hit.player }, 'hunter')) amount *= growth.hunterDamage
  if (role === 'army' && victim.team !== null) {
    for (const player of world.players.values()) {
      if (player.team !== victim.team || !player.picks.includes('warden')) continue
      const champion = championOf(world, player.id)
      if (!champion || distance(champion, victim) >= growth.wardenRadius) continue
      amount *= growth.wardenCut
      break
    }
  }
  return amount
}

/** A killing blow that Second wind takes instead. */
function windSaves(world: World, victim: Entity): boolean {
  if (victim.shape !== 'body' || victim.windUsed || bodyOf(victim.kind).role !== 'champion' || !picked(world, victim, 'secondWind')) return false
  const { health, shield } = TUNING.growth.secondWind
  victim.windUsed = true
  victim.health = victim.maxHealth * health
  victim.shieldUntil = world.tick + ticks(shield)
  return true
}

export function landHits(world: World): void {
  for (const { to, amount } of world.heals) {
    const hurt = world.entities.get(to)
    if (hurt) hurt.health = Math.min(hurt.maxHealth, hurt.health + amount)
  }
  world.heals = []
  const middle = (world.map.width * world.map.tile) / 2
  const byVictim = new Map<EntityId, Hit[]>()
  for (const hit of world.hits) {
    const list = byVictim.get(hit.victim)
    if (list) list.push(hit)
    else byVictim.set(hit.victim, [hit])
  }
  world.hits = []

  const fallen: { victim: Entity; killer: Hit }[] = []
  for (const [id, hits] of byVictim) {
    const victim = world.entities.get(id)
    if (!victim) continue
    // The biggest hit lands first. Equal ones take turns, so neither Team always gets the last hit on a monster.
    const half = victim.shape === 'body' ? victim.post.x : victim.x
    const firstTeam = (world.tick + Number(half > middle)) % 2
    // and between teammates their places take turns
    const rank = ({ player }: Hit): number => (player === null ? 0 : (world.players.get(player)!.place + world.tick) % TUNING.maxTeamSize)
    hits.sort((a, b) =>
      Math.abs(a.amount - b.amount) > SAME
        ? b.amount - a.amount
        : Number(b.team === firstTeam) - Number(a.team === firstTeam) || rank(a) - rank(b))
    for (const hit of hits) {
      if (victim.shape === 'body' && victim.shieldUntil > world.tick) break
      victim.health -= damageTaken(world, victim, hit)
      victim.hitAt = world.tick
      victim.hitBy = hit.by
      if (hit.slows && victim.shape === 'body') victim.slowUntil = world.tick + ticks(hit.slows)
      if (victim.health > SAME) continue
      if (windSaves(world, victim)) break
      victim.health = 0
      fallen.push({ victim, killer: hit })
      break
    }
    soundAlarm(world, victim)
  }
  if (fallen.length === 0) return

  const standings = standingsOf(world)
  // all of them are gone before anyone is paid, so a Level can't lift someone who fell in the same tick
  for (const { victim } of fallen) fall(world, victim)
  for (const { victim, killer } of fallen) settleUp(world, victim, killer, standings)

  const standing = TEAMS.filter((team) => world.entities.has(world.teams[team].core))
  if (standing.length < TEAMS.length) world.winner = standing[0] ?? 'draw'
}

function soundAlarm(world: World, victim: Entity): void {
  if (victim.team === null || isFlat(victim)) return
  if (victim.shape === 'body' && bodyOf(victim.kind).role !== 'champion') return
  const team = world.teams[victim.team]
  // the Core's alarm is its own, so nothing else can silence it
  const core = victim.id === team.core
  if (world.tick < (core ? team.coreAlarmAt : team.alarmAt)) return
  if (core) team.coreAlarmAt = world.tick + ticks(TUNING.alarmEvery)
  else team.alarmAt = world.tick + ticks(TUNING.alarmEvery)
  world.happened.push({ type: 'alarm', at: { x: victim.x, y: victim.y }, kind: victim.kind, team: victim.team, owner: victim.owner })
}

function fall(world: World, victim: Entity): void {
  if (victim.shape === 'building') {
    spill(world, victim)
    removeBuilding(world, victim)
    leaveWreck(world, victim)
  } else {
    world.entities.delete(victim.id)
  }
  world.happened.push({ type: 'fell', at: { x: victim.x, y: victim.y }, kind: victim.kind, team: victim.team })
}

function settleUp(world: World, victim: Entity, killer: Hit, standings: ReturnType<typeof standingsOf>): void {
  rewardKill(world, victim, killer, standings)
  rewardLoot(world, victim, killer)
  const big = world.bigMonster
  if (victim.id === big.id) {
    if (killer.team !== null) rewardBigMonster(world, killer.team, victim)
    big.id = null
    big.fallen++
    big.backAt = world.tick + ticks(TUNING.bigMonster.back)
    big.lastKilledBy = killer.team
  }
  if (killer.player !== null) world.players.get(killer.player)!.stats.kills++
  if (victim.owner === null) return
  const owner = world.players.get(victim.owner)!
  if (victim.shape === 'body' && bodyOf(victim.kind).role === 'champion') championFell(world, owner)
  else owner.stats.lost++
}

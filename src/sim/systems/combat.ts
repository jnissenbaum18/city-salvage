// Hitting, being hit and dying.
//
// Hits are decided during a tick and all land at its end, so the Team listed first never strikes first.
// Two that would each kill the other both die, and two Cores falling in the same tick is a draw.

import { TEAMS, ticks, TICKS_PER_SECOND, type EntityId } from '../basics.ts'
import { ABILITIES } from '../content/abilities.ts'
import { bodyOf, kindOf } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import { refreshTerrain, type Entity, type Hit, type World } from '../world.ts'
import { championFell } from './champions.ts'
import { gapTo, SAME } from './geometry.ts'
import { rewardKill } from './rewards.ts'

export const seconds = (world: World): number => world.tick / TICKS_PER_SECOND
export const minutesOfSiege = (world: World): number => Math.max(0, seconds(world) - TUNING.siege.from) / 60
const siegeStrength = (world: World): number => 1 + minutesOfSiege(world) * TUNING.siege.grow

export const isEnemy = (a: Entity, b: Entity): boolean => a.team !== b.team

export function damageOf(world: World, thing: Entity): number {
  const damage = kindOf(thing.kind).attack?.damage ?? 0
  if (thing.shape === 'building') return damage / Math.sqrt(siegeStrength(world))
  return bodyOf(thing.kind).role === 'monster' ? damage * (1 + seconds(world) / TUNING.monsters.growOver) : damage
}

export function inReach(world: World, attacker: Entity, victim: Entity): boolean {
  const attack = kindOf(attacker.kind).attack
  return attack !== undefined && gapTo(world.map, attacker, victim) <= attack.reach + SAME
}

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
  if (victim.shape === 'building') damage *= attack.againstBuildings ?? 1
  addHit(world, attacker, victim.id, damage)
  if (raging) attacker.health = Math.min(attacker.maxHealth, attacker.health + damage * ABILITIES.rage.heal)

  if (attack.splash) {
    for (const other of world.entities.values()) {
      if (other === victim || !isEnemy(attacker, other)) continue
      if (gapTo(world.map, victim, other) < attack.splash) addHit(world, attacker, other.id, damage * TUNING.fight.splashShare)
    }
  }
  world.happened.push({
    type: 'shot',
    from: { x: attacker.x, y: attacker.y },
    to: { x: victim.x, y: victim.y },
    by: attacker.kind,
    team: attacker.team,
    victimTeam: victim.team,
  })
}

function addHit(world: World, attacker: Entity, victim: EntityId, amount: number): void {
  world.hits.push({ victim, amount, team: attacker.team, player: attacker.owner, by: attacker.id, byKind: attacker.kind })
}

function damageTaken(world: World, victim: Entity, hit: Hit): number {
  let amount = hit.amount * (kindOf(hit.byKind).attack?.against?.[victim.kind] ?? 1)
  if (victim.shape === 'building') return amount * siegeStrength(world)
  const by = kindOf(hit.byKind)
  if (by.shape === 'body' && by.role === 'champion' && bodyOf(victim.kind).role === 'army')
    amount /= 1 + minutesOfSiege(world) * TUNING.siege.tough
  return amount
}

export function landHits(world: World): void {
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
    const firstTeam = (world.tick + id) % 2
    hits.sort((a, b) => (Math.abs(a.amount - b.amount) > SAME ? b.amount - a.amount : Number(b.team === firstTeam) - Number(a.team === firstTeam)))
    for (const hit of hits) {
      victim.health -= damageTaken(world, victim, hit)
      victim.hitAt = world.tick
      victim.hitBy = hit.by
      if (victim.health > SAME) continue
      victim.health = 0
      fallen.push({ victim, killer: hit })
      break
    }
    soundAlarm(world, victim)
  }
  if (fallen.length === 0) return

  for (const { victim, killer } of fallen) die(world, victim, killer)
  if (fallen.some(({ victim }) => victim.shape === 'building')) refreshTerrain(world)

  const standing = TEAMS.filter((team) => world.entities.has(world.teams[team].core))
  if (standing.length < TEAMS.length) world.winner = standing[0] ?? 'draw'
}

function soundAlarm(world: World, victim: Entity): void {
  if (victim.team === null) return
  if (victim.shape === 'body' && bodyOf(victim.kind).role !== 'champion') return
  const team = world.teams[victim.team]
  if (world.tick < team.alarmAt) return
  team.alarmAt = world.tick + ticks(TUNING.alarmEvery)
  world.happened.push({ type: 'alarm', at: { x: victim.x, y: victim.y }, kind: victim.kind, team: victim.team })
}

// A kill pays here. Its gold comes with the rest of phase 3's economy, by the same split.
function die(world: World, victim: Entity, killer: Hit): void {
  world.entities.delete(victim.id)
  rewardKill(world, victim, killer)
  world.happened.push({ type: 'fell', at: { x: victim.x, y: victim.y }, kind: victim.kind, team: victim.team })
  if (killer.player !== null) world.players.get(killer.player)!.stats.kills++
  if (victim.owner === null) return
  const owner = world.players.get(victim.owner)!
  if (victim.shape === 'body' && bodyOf(victim.kind).role === 'champion') championFell(world, owner)
  else owner.stats.lost++
}

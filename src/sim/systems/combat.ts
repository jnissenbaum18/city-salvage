// Hitting, being hit and dying.
//
// Hits are decided during a tick and all land at its end, so the Team listed first never strikes first.
// Two that would each kill the other both die, and two Cores falling in the same tick is a draw.

import { distance, TEAMS, ticks, TICKS_PER_SECOND, type EntityId } from '../basics.ts'
import { ABILITIES } from '../content/abilities.ts'
import { ARMY_ABILITIES } from '../content/army-abilities.ts'
import { againstKind, bodyOf, kindOf } from '../content/kinds.ts'
import { LORD } from '../content/lord.ts'
import { TUNING } from '../content/tuning.ts'
import { championOf, leaveWreck, removeBuilding, type Entity, type Hit, type World } from '../world.ts'
import { championFell } from './champions.ts'
import { guardAfterHit, healFromAttack, resetOnKill, specialAttack } from './gear.ts'
import { failSafe } from './turrets.ts'
import { effectsOn } from './formations.ts'
import { campFell } from './flags.ts'
import { gapTo, SAME } from './geometry.ts'
import { spill } from './inventory.ts'
import { dropRelics, strongAppears } from './relics.ts'
import { littleFell } from './lord.ts'
import { rememberArmy } from './spoils.ts'
import { rewardBigMonster, rewardKill, rewardLittleBoss, rewardLoot, standingsOf } from './rewards.ts'
import { countsAgainst, damageOf, isSharedOut, picked, rateOf, reachOf, slowsFor, splashOf } from './stats.ts'
import { alsoShot, coverFriends } from './upgrades.ts'
import { canSee } from './vision.ts'

export { damageOf }

export const seconds = (world: World): number => world.tick / TICKS_PER_SECOND

export const isEnemy = (a: Entity, b: Entity): boolean => a.team !== b.team

/** A monster that's left alone until it's near or hurt. A wave's is after somebody's base, so it's fought as the other Team is. */
export const keepsToItself = (it: Entity): boolean => it.team === null && !it.wave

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

  const rate = rateOf(world, attacker)
  let raging = false
  if (attacker.shape === 'body') {
    raging = attacker.rageUntil > world.tick
    attacker.facing = Math.atan2(victim.y - attacker.y, victim.x - attacker.x)
  }
  attacker.readyAt = world.tick + ticks(attack.cooldown / rate)

  const special = specialAttack(world, attacker)
  let damage = damageOf(world, attacker) * special.times
  if (attacker.shape === 'body') attacker.struckAt = world.tick
  const slows = Math.max(slowsFor(world, attacker) ?? 0, special.slows) || undefined
  if (victim.shape === 'building') damage *= attack.againstBuildings ?? 1
  // as much of it counts against each as does against a Hero, or a building
  const counts = (other: Entity): number => countsAgainst(world, attacker, other, 'attacks')
  const dealt = damage * counts(victim)
  const splash = splashOf(world, attacker)
  const close = attack.reach < TUNING.rows.shootersReach
  // what bursts where it lands is no ordinary shot
  addHit(world, attacker, victim.id, dealt, slows, close ? 'close' : splash ? undefined : 'afar')
  if (raging) attacker.health = Math.min(attacker.maxHealth, attacker.health + dealt * ABILITIES.rage.heal)
  healFromAttack(world, attacker, dealt)

  if (splash) {
    for (const other of world.entities.values()) {
      if (other === victim || !isEnemy(attacker, other) || isFlat(other)) continue
      // monsters' splash spares buildings, or standing a monster by your own Belts would empty them
      if (attacker.team === null && other.shape === 'building') continue
      if (gapTo(world.map, victim, other) < splash) addHit(world, attacker, other.id, damage * counts(other) * TUNING.fight.splashShare, slows, undefined, attacker.owner !== null && isSharedOut(world, attacker.owner, other))
    }
  }
  const { others, share } = alsoShot(world, attacker, victim, (other) =>
    isEnemy(attacker, other) && inReach(world, attacker, other) && canSee(world.map, world.teams[attacker.team!], other) &&
    // monsters nobody meant to wake
    !(keepsToItself(other) && !keepsToItself(victim)))
  for (const other of others) {
    addHit(world, attacker, other.id, damage * share, slows, close ? 'close' : 'afar')
    showShot(world, attacker, other)
  }
  showShot(world, attacker, victim)
}

function showShot(world: World, attacker: Entity, victim: Entity): void {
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

function addHit(world: World, attacker: Entity, victim: EntityId, amount: number, slows?: number, way?: Hit['way'], sharedOut = false): void {
  const hit: Hit = { victim, amount, team: attacker.team, player: attacker.owner, by: attacker.id, byKind: attacker.kind }
  if (slows !== undefined) hit.slows = slows
  if (way) hit.way = way
  if (sharedOut) hit.sharedOut = true
  world.hits.push(hit)
}

function damageTaken(world: World, victim: Entity, hit: Hit): number {
  const { growth } = TUNING
  const by = kindOf(hit.byKind)
  const byChampion = by.shape === 'body' && by.role === 'champion'
  const byArmyAbility = hit.way === 'volley' || hit.way === 'charge'
  let amount = by.attack && !byArmyAbility ? hit.amount * againstKind(by.attack, victim.kind) : hit.amount
  if (victim.shape === 'building') {
    if (hit.team !== null && world.teams[hit.team].breakingUntil > world.tick) amount *= world.teams[hit.team].breakingTimes
    return amount * (byChampion && picked(world, { owner: hit.player }, 'siegebreaker') ? growth.siegebreaker : 1)
  }
  const { role } = bodyOf(victim.kind)
  if (hit.team !== null && victim.under.marked[hit.team] > world.tick) amount *= ARMY_ABILITIES.markTarget.takes
  if (hit.way === 'close' && victim.under.standFast > world.tick) amount *= ARMY_ABILITIES.standFast.takesClose
  if ((hit.way === 'afar' || hit.way === 'volley') && victim.under.skyward > world.tick) amount *= victim.under.takesAfar
  if (hit.way && !byArmyAbility) amount *= (hit.way === 'close' ? effectsOn(world, victim).takesClose : effectsOn(world, victim).takesAfar) ?? 1
  if (victim.domeUntil > world.tick) amount *= growth.domeTakes
  if (byChampion && role === 'monster' && (picked(world, { owner: hit.player }, 'hunter') || picked(world, { owner: hit.player }, 'bigGame'))) amount *= growth.hunterDamage
  if (byChampion && role === 'champion' && picked(world, { owner: hit.player }, 'headhunter')) amount *= growth.headhunter
  if (byChampion && role === 'champion' && picked(world, { owner: hit.player }, 'duelist')) amount *= growth.duelist.againstChampions
  if (role === 'champion' && victim.health < victim.maxHealth * growth.unbroken.below && picked(world, victim, 'unbroken')) amount *= growth.unbroken.takes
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

/** What's left of a hit after a barrier has taken what it can. */
function pastBarrier(world: World, victim: Entity, amount: number): number {
  if (victim.shape !== 'body' || victim.barrierUntil <= world.tick || victim.barrier <= 0) return amount
  const taken = Math.min(victim.barrier, amount)
  victim.barrier -= taken
  return amount - taken
}

/** A Bulwark's Spikes give part of a hit back, next tick. */
function spikeBack(world: World, victim: Entity, hit: Hit, amount: number): void {
  const { share, reach } = TUNING.growth.spikes
  if (victim.shape !== 'body' || victim.team === null || hit.spiked || bodyOf(victim.kind).role !== 'champion' || !picked(world, victim, 'spikes')) return
  const by = kindOf(hit.byKind)
  if (by.shape !== 'body' || !by.attack || by.attack.reach >= reach || !world.entities.has(hit.by)) return
  world.hits.push({ victim: hit.by, amount: amount * share, team: victim.team, player: victim.owner, by: victim.id, byKind: victim.kind, spiked: true })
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

/** A Hero's abilities and bursts against a crowd: what they do to all of it is no more than to so many. */
function shareOut(world: World): void {
  const crowds = new Map<Hit['player'], Set<EntityId>>()
  for (const { player, victim, sharedOut } of world.hits) {
    if (!sharedOut) continue
    const crowd = crowds.get(player)
    if (crowd) crowd.add(victim)
    else crowds.set(player, new Set([victim]))
  }
  if (crowds.size === 0) return
  for (const hit of world.hits) if (hit.sharedOut) hit.amount *= Math.min(1, TUNING.withRoles.crowd / crowds.get(hit.player)!.size)
}

export function landHits(world: World): void {
  shareOut(world)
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
  const hurt = new Set<Entity>()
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
      const amount = damageTaken(world, victim, hit)
      spikeBack(world, victim, hit, amount)
      const lost = pastBarrier(world, victim, amount)
      victim.health -= lost
      if (lost > 0 && victim.shape === 'body') victim.disturbedAt = world.tick
      victim.hitAt = world.tick
      victim.hitBy = hit.by
      rememberArmy(victim, hit)
      if (hit.slows && victim.shape === 'body') victim.slowUntil = world.tick + ticks(hit.slows)
      if (victim.health > SAME) {
        guardAfterHit(world, victim)
        hurt.add(victim)
        continue
      }
      if (windSaves(world, victim)) break
      victim.health = 0
      fallen.push({ victim, killer: hit })
      break
    }
    soundAlarm(world, victim)
  }
  coverFriends(world, hurt)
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
    if (bodyOf(victim.kind).role === 'turret') failSafe(world, victim)
  }
  world.happened.push({ type: 'fell', at: { x: victim.x, y: victim.y }, kind: victim.kind, team: victim.team })
}

function settleUp(world: World, victim: Entity, killer: Hit, standings: ReturnType<typeof standingsOf>): void {
  rewardKill(world, victim, killer, standings)
  rewardLoot(world, victim, killer)
  resetOnKill(world, victim, killer)
  campFell(world, victim, killer.team)
  const big = world.bigMonster
  if (victim.id === big.id) {
    if (killer.team !== null) rewardBigMonster(world, killer.team, victim)
    big.id = null
    big.fallen++
    big.backAt = world.tick + ticks(world.lord ? LORD.lord.back : TUNING.bigMonster.back)
    big.lastKilledBy = killer.team
    if (big.fallen === 1) strongAppears(world)
  }
  if (victim.id === world.lord?.little.id) {
    if (killer.team !== null) rewardLittleBoss(world, killer.team)
    littleFell(world, killer.team)
  }
  if (killer.player !== null) world.players.get(killer.player)!.stats.kills++
  if (victim.owner === null) return
  const owner = world.players.get(victim.owner)!
  if (victim.shape === 'body' && bodyOf(victim.kind).role === 'champion') {
    championFell(world, owner)
    dropRelics(world, owner, victim)
  }
  else if (victim.shape === 'building' || bodyOf(victim.kind).role !== 'turret') owner.stats.lost++
}

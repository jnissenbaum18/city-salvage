// What Gear does in a fight, besides making its Champion stronger (stats.ts). The numbers are in content/gear.ts.

import { ticks } from '../basics.ts'
import { SLOTS } from '../content/abilities.ts'
import { bodyOf, kindOf } from '../content/kinds.ts'
import { effectOf } from '../shared/gear.ts'
import { championOf, type Body, type Entity, type Hit, type Player, type World } from '../world.ts'
import { gapTo } from './geometry.ts'
import { countsAgainst, damageOf, gearOf, isSharedOut } from './stats.ts'

/** It used an ability, or a button. */
export function abilityUsed(world: World, player: Player): void {
  const champion = championOf(world, player.id)
  if (!champion) return
  const stride = effectOf(player.gear, 'stride')
  const followUp = effectOf(player.gear, 'followUp')
  if (stride) champion.strideUntil = world.tick + ticks(stride.lasts)
  if (followUp) champion.followUntil = world.tick + ticks(followUp.within)
}

/** What's special about the attack it makes now: how many times its damage, and the seconds it slows. Asked once for each. */
export function specialAttack(world: World, attacker: Entity): { times: number; slows: number } {
  const special = { times: 1, slows: 0 }
  const held = gearOf(world, attacker)
  if (attacker.shape !== 'body' || held.length === 0) return special
  const opener = effectOf(held, 'opener')
  if (opener && world.tick - attacker.struckAt >= ticks(opener.after)) special.times += opener.more
  const followUp = effectOf(held, 'followUp')
  if (followUp && attacker.followUntil > world.tick) {
    special.times += followUp.more
    special.slows = followUp.slow
  }
  attacker.followUntil = 0
  return special
}

/** Healing lands with the hits, so that nobody gains from being listed first. */
export function healFromAttack(world: World, attacker: Entity, damage: number): void {
  const leech = effectOf(gearOf(world, attacker), 'leech')
  if (leech) world.heals.push({ to: attacker.id, amount: damage * leech.share })
}

/** After a hit it lives through. The rest of the same tick's meet the barrier. */
export function guardAfterHit(world: World, victim: Entity): void {
  const guard = effectOf(gearOf(world, victim), 'guard')
  if (!guard || victim.shape !== 'body' || victim.health >= victim.maxHealth * guard.below) return
  const player = world.players.get(victim.owner!)!
  if ((player.gearReady.guard ?? 0) > world.tick) return
  player.gearReady.guard = world.tick + ticks(guard.every)
  putBarrier(world, victim, victim.maxHealth * guard.barrier, guard.lasts)
}

/** The bigger of two barriers counts, for as long as the newer one lasts. */
export function putBarrier(world: World, body: Body, amount: number, seconds: number): void {
  const left = body.barrierUntil > world.tick ? body.barrier : 0
  body.barrier = Math.max(left, amount)
  body.barrierUntil = world.tick + ticks(seconds)
}

/** Its Champion's own killing blow, by an attack or an ability. */
export function resetOnKill(world: World, victim: Entity, killer: Hit): void {
  if (killer.player === null || victim.shape !== 'body') return
  const by = kindOf(killer.byKind)
  const { role, prefers } = bodyOf(victim.kind)
  if (by.shape !== 'body' || by.role !== 'champion' || !(role === 'champion' || prefers === 'buildings')) return
  const player = world.players.get(killer.player)!
  if (!effectOf(player.gear, 'reset')) return
  for (const slot of SLOTS) if (slot !== 'r') player.ready[slot] = Math.min(player.ready[slot], world.tick)
  player.gearReady.jump = 0
}

/** Rings that burn round their Champions, from where everyone stands once they have moved. */
export function tickRings(world: World): void {
  for (const player of world.players.values()) {
    const ring = effectOf(player.gear, 'ring')
    const champion = championOf(world, player.id)
    if (!ring || !champion || world.tick % ticks(ring.every) !== 0) continue
    const amount = damageOf(world, champion) * ring.share
    for (const other of world.entities.values())
      if (other.shape === 'body' && other.team !== champion.team && gapTo(world.map, champion, other) < ring.radius)
        world.hits.push({ victim: other.id, amount: amount * countsAgainst(world, champion, other, 'abilities'), team: champion.team, player: player.id, by: champion.id, byKind: champion.kind, ...(isSharedOut(world, player.id, other) && { sharedOut: true }) })
  }
}

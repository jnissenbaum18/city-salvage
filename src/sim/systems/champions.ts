// Champions healing, and coming back.

import { distance, TICK, ticks, TICKS_PER_SECOND } from '../basics.ts'
import { bodyOf } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import { championOf, spawnChampion, type Player, type World } from '../world.ts'
import { picked } from './stats.ts'

export function tickChampions(world: World): void {
  const rules = TUNING.champion
  for (const player of world.players.values()) {
    if (player.respawnAt !== null) {
      if (world.tick >= player.respawnAt) spawnChampion(world, player)
      continue
    }
    const champion = championOf(world, player.id)
    const core = world.entities.get(world.teams[player.team].core)
    if (!champion || !core) continue
    const sinceHit = (world.tick - champion.hitAt) / TICKS_PER_SECOND
    let share = 0
    if (distance(champion, core) < rules.homeWithin) share = sinceHit < rules.homeHitWithin ? rules.homeHitHeal : rules.homeHeal
    else if (sinceHit > rules.awayAfter) share = rules.awayHeal
    champion.health = Math.min(champion.maxHealth, champion.health + champion.maxHealth * share * TICK)
  }
}

/** Raiders heal while they aren't fighting. */
export function tickRaiders(world: World): void {
  const { raidersHeal, raidersHealAfter } = TUNING.growth
  for (const thing of world.entities.values()) {
    if (thing.shape !== 'body' || thing.health >= thing.maxHealth || bodyOf(thing.kind).role !== 'army') continue
    if (world.tick - Math.max(thing.hitAt, thing.struckAt) <= ticks(raidersHealAfter) || !picked(world, thing, 'raiders')) continue
    thing.health = Math.min(thing.maxHealth, thing.health + thing.maxHealth * raidersHeal * TICK)
  }
}

/** A Mender's Field medic: friends near it always heal. One is as good as two. */
export function tickMedics(world: World): void {
  const { radius, heal } = TUNING.growth.fieldMedic
  const medics = [...world.players.values()].filter((player) => player.picks.includes('fieldMedic')).flatMap((player) => championOf(world, player.id) ?? [])
  if (medics.length === 0) return
  for (const thing of world.entities.values()) {
    if (thing.shape !== 'body' || thing.health >= thing.maxHealth || bodyOf(thing.kind).role === 'turret') continue
    if (medics.some((medic) => medic.team === thing.team && distance(medic, thing) < radius))
      thing.health = Math.min(thing.maxHealth, thing.health + thing.maxHealth * heal * TICK)
  }
}

export function championFell(world: World, player: Player): void {
  const { respawn, lateDown } = TUNING.champion
  const now = world.tick / TICKS_PER_SECOND
  let down = Math.min(respawn.most, respawn.base + (respawn.eachMinute * now) / 60)
  const teamMatch = Object.values(world.teams).some((team) => team.size > 1)
  if (teamMatch) down += (lateDown * Math.max(0, now - TUNING.siege.from)) / 60
  if ([...world.players.values()].some((mate) => mate.team === player.team && mate.picks.includes('swiftRecovery'))) down *= TUNING.growth.swiftRecovery
  player.respawnAt = world.tick + ticks(down)
  player.stats.deaths++
}

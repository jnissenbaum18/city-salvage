// Champions healing, and coming back.

import { distance, TICK, ticks, TICKS_PER_SECOND } from '../basics.ts'
import { TUNING } from '../content/tuning.ts'
import { championOf, spawnChampion, type Player, type World } from '../world.ts'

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

export function championFell(world: World, player: Player): void {
  const { respawn, lateDown } = TUNING.champion
  const now = world.tick / TICKS_PER_SECOND
  let down = Math.min(respawn.most, respawn.base + (respawn.eachMinute * now) / 60)
  const teamMatch = Object.values(world.teams).some((team) => team.size > 1)
  if (teamMatch) down += (lateDown * Math.max(0, now - TUNING.siege.from)) / 60
  player.respawnAt = world.tick + ticks(down)
  player.stats.deaths++
}

// Champions healing, and coming back.

import { distance, TICK, ticks, TICKS_PER_SECOND, type EntityId, type Point } from '../basics.ts'
import { bodyOf, buildingOf } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import { standingSpot } from '../map/paths.ts'
import { effectOf } from '../shared/gear.ts'
import { hasChampion } from '../shared/roles.ts'
import { championOf, spawnChampion, type Building, type Entity, type Player, type World } from '../world.ts'
import { isBuilt, picked } from './stats.ts'

export function tickChampions(world: World): void {
  const rules = TUNING.champion
  for (const player of world.players.values()) {
    if (player.respawnAt !== null) {
      if (world.tick >= respawnsAt(world, player)!) comeBack(world, player)
      continue
    }
    const champion = championOf(world, player.id)
    const core = world.entities.get(world.teams[player.team].core)
    if (!champion || !core) continue
    const sinceHit = (world.tick - champion.hitAt) / TICKS_PER_SECOND
    let share = 0
    if (distance(champion, core) < rules.homeWithin) share = sinceHit < rules.homeHitWithin ? rules.homeHitHeal : rules.homeHeal
    else if (sinceHit > rules.awayAfter) share = Math.max(rules.awayHeal, effectOf(player.gear, 'rest')?.heal ?? 0)
    champion.health = Math.min(champion.maxHealth, champion.health + champion.maxHealth * share * TICK)
  }
}

/** The finished Mini-Core they come back at, or null for the Core: also once the one they chose is gone. */
function homeOf(world: World, player: Player): Building | null {
  const home = player.home === null ? undefined : world.entities.get(player.home)
  return isHome(player, home) ? home : null
}

const isHome = (player: Player, thing: Entity | undefined): thing is Building =>
  thing?.shape === 'building' && thing.kind === 'miniCore' && thing.team === player.team && isBuilt(thing)

/** The tick they're back, wherever that is. */
export const respawnsAt = (world: World, player: Player): number | null =>
  player.respawnAt === null ? null : player.respawnAt + (homeOf(world, player) ? ticks(TUNING.champion.respawn.atMiniCore) : 0)

function comeBack(world: World, player: Player): void {
  const home = homeOf(world, player)
  spawnChampion(world, player, home ? besideHome(world, player, home) : undefined)
}

export const homeFor = (world: World, player: Player): EntityId | null => homeOf(world, player)?.id ?? null

/** Ahead of it, as at the Core. */
function besideHome(world: World, player: Player, home: Building): Point {
  const { forward, footing, core } = world.teams[player.team]
  const out = (buildingOf(home.kind).size * world.map.tile) / 2 + TUNING.training.exit
  return standingSpot(footing, { x: home.x + out * forward, y: home.y }, bodyOf(player.hero).radius, world.entities.get(core)!)
}

/** Before it falls or while it's down. Returns why it can't, or null. */
export function comeBackAt(world: World, player: Player, at: EntityId | undefined): string | null {
  if (!hasChampion(player.role)) return null
  if (at === undefined) {
    player.home = null
    return null
  }
  if (!isHome(player, world.entities.get(at))) return 'Your Team has no finished Mini-Core there'
  player.home = at
  return null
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
  const { respawn } = TUNING.champion
  const now = world.tick / TICKS_PER_SECOND
  let down = Math.min(respawn.most, respawn.base + (respawn.eachMinute * now) / 60)
  if ([...world.players.values()].some((mate) => mate.team === player.team && mate.picks.includes('swiftRecovery'))) down *= TUNING.growth.swiftRecovery
  player.respawnAt = world.tick + ticks(down)
  player.stats.deaths++
}

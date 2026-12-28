// Neutral monsters: each guards its spot, chases a little, then goes home and heals. And Camps coming back.
// They need no sight: they notice what's near them.

import { distance, TICK, ticks, type Point } from '../basics.ts'
import type { BodyKind } from '../content/kinds.ts'
import { bodyOf } from '../content/kinds.ts'
import type { CampKind } from '../content/map.ts'
import { TUNING } from '../content/tuning.ts'
import { standingSpot } from '../map/paths.ts'
import { worldSize } from '../map/shape.ts'
import { addBody, type Body, type CampState, type Entity, type World } from '../world.ts'
import { fight } from './behavior.ts'
import { seconds } from './combat.ts'
import { gapTo, SAME, wins } from './geometry.ts'
import { halt, type Trip } from './movement.ts'

const RULES = TUNING.monsters

const MEMBERS: Record<CampKind, readonly BodyKind[]> = {
  beasts3: ['beast', 'beast', 'beast'],
  beasts2: ['beast', 'beast'],
  brute: ['brute', 'beast'],
}

export function fillCamp(world: World, camp: CampState): void {
  const grown = 1 + seconds(world) / RULES.growOver
  camp.monsters = MEMBERS[camp.kind].map((kind, i) => {
    const angle = i * 2.1
    const wanted: Point = {
      x: camp.at.x + Math.cos(angle) * RULES.ring * camp.forward,
      y: camp.at.y + Math.sin(angle) * RULES.ring * camp.forward,
    }
    const { health, radius } = bodyOf(kind)
    const monster = addBody(world, kind, null, null, standingSpot(world.terrain, wanted, radius, camp.at), health * grown)
    monster.facing = camp.forward > 0 ? 0 : Math.PI
    return monster.id
  })
  camp.backAt = null
}

export function tickCamps(world: World): void {
  for (const camp of world.camps) {
    if (camp.monsters.some((id) => world.entities.has(id))) continue
    if (camp.backAt === null) camp.backAt = world.tick + ticks(RULES.campBack)
    else if (world.tick >= camp.backAt && !occupied(world, camp)) fillCamp(world, camp)
  }
}

function occupied(world: World, camp: CampState): boolean {
  for (const entity of world.entities.values())
    if (entity.team !== null && distance(entity, camp.at) < RULES.campClear) return true
  return false
}

export function tickMonsters(world: World, trips: Trip[]): void {
  const middle = worldSize(world.map).width / 2
  for (const monster of world.entities.values())
    if (monster.shape === 'body' && monster.team === null) guard(world, monster, monster.post.x < middle ? 1 : -1, trips)
}

function guard(world: World, monster: Body, forward: number, trips: Trip[]): void {
  if (monster.stunUntil > world.tick) return
  const away = distance(monster, monster.post)
  const heal = (share: number): void => {
    monster.health = Math.min(monster.maxHealth, monster.health + monster.maxHealth * share * TICK)
  }
  const goHome = (): void => {
    if (monster.errand === 'home' && monster.destination) return
    if (world.tick < monster.searchAt) return
    monster.searchAt = world.tick + ticks(TUNING.fight.retry)
    trips.push({ body: monster, to: monster.post, errand: 'home', shared: `home${monster.id}` })
  }

  if (away > RULES.leash && !monster.retreating) {
    monster.retreating = true
    monster.target = null
    monster.searchAt = 0
  }
  if (monster.retreating) {
    heal(RULES.walkingHomeHeal)
    if (away > RULES.homeWithin) goHome()
    else {
      monster.retreating = false
      halt(monster)
    }
    return
  }

  let target = monster.target === null ? undefined : world.entities.get(monster.target)
  if (target && distance(target, monster.post) > RULES.giveUp) target = undefined
  if (!target && world.tick >= monster.lookAt) {
    monster.lookAt = world.tick + ticks(TUNING.fight.lookEvery)
    target = notice(world, monster, forward) ?? undefined
  }
  monster.target = target?.id ?? null
  if (target) {
    fight(world, monster, target, trips)
    return
  }
  if (monster.errand === 'chase') halt(monster)
  if (away > RULES.homeWithin) goHome()
  else if (monster.errand) halt(monster)
  if (world.tick - monster.hitAt > ticks(RULES.restAfter)) heal(RULES.restHeal)
}

function notice(world: World, monster: Body, forward: number): Entity | null {
  if (world.tick - monster.hitAt < ticks(RULES.hitWithin) && monster.hitBy !== null) {
    const attacker = world.entities.get(monster.hitBy)
    if (attacker && attacker.team !== null) {
      callPack(world, monster, attacker)
      return attacker
    }
  }
  let best: Body | null = null
  let bestGap: number = RULES.notice
  for (const other of world.entities.values()) {
    if (other.shape !== 'body' || other.team === null) continue
    const gap = gapTo(world.map, monster, other)
    if (gap > bestGap + SAME || gap >= RULES.notice) continue
    if (best && gap >= bestGap - SAME && !wins(other, best, forward)) continue
    best = other
    bestGap = gap
  }
  if (best) callPack(world, monster, best)
  return best
}

function callPack(world: World, monster: Body, target: Entity): void {
  for (const other of world.entities.values()) {
    if (other.shape !== 'body' || other.team !== null || other.target !== null || other === monster) continue
    if (distance(other, monster) < RULES.packWithin) other.target = target.id
  }
}

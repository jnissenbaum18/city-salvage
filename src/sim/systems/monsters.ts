// Neutral monsters: each guards its spot, chases a little, then goes home and heals. And Camps coming back.
// A wave's monsters don't: waves.ts.
// They need no sight: they notice what's near them.

import { distance, TICK, ticks, type Point } from '../basics.ts'
import { CAMPS } from '../content/camps.ts'
import { BODY_KINDS, bodyOf, type BodyKind } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import { standingSpot } from '../map/paths.ts'
import { worldSize } from '../map/shape.ts'
import { clearBetween } from '../shared/sight.ts'
import { grownBy, guardTimes } from '../shared/strength.ts'
import { addBody, type Body, type CampState, type Entity, type World } from '../world.ts'
import { fight } from './behavior.ts'
import { inReach, seconds, strike } from './combat.ts'
import { gapTo, SAME, wins } from './geometry.ts'
import { freeRelic } from './relics.ts'
import { middleOf, reachOf, withRoles } from './stats.ts'
import { halt, type Trip } from './movement.ts'

const RULES = TUNING.monsters

/** A monster that guards a place, as strong as they are by now. With Roles it's stronger (TUNING.withRoles.camps). */
export function addGuard(world: World, kind: BodyKind, at: Point): Body {
  const tough = withRoles(world)
  const guard = addBody(world, kind, null, null, at, bodyOf(kind).health * grownBy(seconds(world), tough) * (tough ? guardTimes(kind).health : 1))
  guard.tough = tough
  return guard
}

export function fillCamp(world: World, camp: CampState): void {
  camp.monsters = CAMPS[camp.kind].map((kind, i) => {
    const angle = i * 2.1
    const wanted: Point = {
      x: camp.at.x + Math.cos(angle) * RULES.ring * camp.forward,
      y: camp.at.y + Math.sin(angle) * RULES.ring * camp.forward,
    }
    const monster = addGuard(world, kind, standingSpot(world.terrain, wanted, bodyOf(kind).radius, camp.at))
    monster.facing = camp.forward > 0 ? 0 : Math.PI
    return monster.id
  })
  camp.backAt = null
}

export function tickBigMonster(world: World): void {
  const big = world.bigMonster
  if (big.id !== null || world.tick < big.backAt) return
  const rules = TUNING.bigMonster
  const biggest = Math.max(world.teams[0].size, world.teams[1].size)
  const health = bodyOf('bigMonster').health * rules.growHealth ** big.fallen * (1 + rules.forEachTeammate * Math.max(0, biggest - 1))
  const middle = middleOf(world)
  const at = standingSpot(world.terrain, middle, bodyOf('bigMonster').radius, middle)
  big.id = addBody(world, 'bigMonster', null, null, at, health).id
}

export function tickCamps(world: World): void {
  for (const camp of world.camps) {
    if (camp.monsters.some((id) => world.entities.has(id))) continue
    if (camp.backAt === null) {
      camp.backAt = world.tick + ticks(RULES.campBack)
      freeRelic(world, camp)
    } else if (world.tick >= camp.backAt && !occupied(world, camp)) fillCamp(world, camp)
  }
}

function occupied(world: World, camp: CampState): boolean {
  for (const entity of world.entities.values())
    if (entity.team !== null && distance(entity, camp.at) < RULES.campClear) return true
  return false
}

export function tickMonsters(world: World, trips: Trip[]): void {
  const middle = worldSize(world.map).width / 2
  // the big monster stands in the very middle, so an exact tie there is chance that nobody can predict
  const turn = world.bigMonster.id !== null && world.secret() % 2 ? 1 : -1
  for (const monster of world.entities.values())
    if (monster.shape === 'body' && monster.team === null && !monster.wave) guard(world, monster, monster.post.x < middle ? 1 : monster.post.x > middle ? -1 : turn, trips)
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

  const big = monster.id === world.bigMonster.id
  const close = inTheWay(world, monster, forward)
  const fighting = close !== null || world.tick - monster.hitAt < ticks(RULES.hitWithin)
  const leash = big ? TUNING.bigMonster.leash : fighting ? RULES.leashFighting : RULES.leash
  if (away > leash && !monster.retreating) {
    monster.retreating = true
    monster.target = null
    monster.searchAt = 0
  }
  if (monster.retreating) {
    heal(RULES.walkingHomeHeal)
    // nobody lets it through, so it fights its way
    if (close && monster.heldUp > RULES.blockedFor) strike(world, monster, close)
    if (away > RULES.homeWithin) goHome()
    else {
      monster.retreating = false
      halt(monster)
    }
    return
  }

  if (monster.tauntUntil > world.tick && monster.tauntedBy !== null && world.entities.has(monster.tauntedBy)) monster.target = monster.tauntedBy
  let target = monster.target === null ? undefined : world.entities.get(monster.target)
  if (target && distance(target, monster.post) > leash + RULES.giveUpBeyond) {
    // all the way, or it would turn round again at the next hit
    monster.retreating = true
    monster.target = null
    monster.searchAt = 0
    return
  }
  if (!target && world.tick >= monster.lookAt) {
    monster.lookAt = world.tick + ticks(TUNING.fight.lookEvery)
    target = notice(world, monster, forward) ?? undefined
  }
  // whoever stands between it and that one, unless it has to fight that one
  if (target && close && monster.tauntUntil <= world.tick && !inReach(world, monster, target)) target = close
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

const WIDEST = Math.max(...BODY_KINDS.map((kind) => bodyOf(kind).girth ?? bodyOf(kind).radius))

/** The nearest it can hit from where it stands. */
function inTheWay(world: World, monster: Body, forward: number): Body | null {
  let best: Body | null = null
  let bestGap = Infinity
  // every monster on the map asks this every tick, and nearly everyone is far away
  const far = reachOf(world, monster) + WIDEST + SAME
  for (const other of world.entities.values()) {
    if (other.shape !== 'body' || other.team === null || Math.abs(other.x - monster.x) > far || Math.abs(other.y - monster.y) > far || !inReach(world, monster, other)) continue
    const gap = gapTo(world.map, monster, other)
    if (gap > bestGap + SAME || (best && gap >= bestGap - SAME && !wins(other, best, forward))) continue
    best = other
    bestGap = gap
  }
  return best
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
  const big = monster.id === world.bigMonster.id
  const near: number = big ? TUNING.bigMonster.notice : RULES.notice
  let bestGap = near
  for (const other of world.entities.values()) {
    if (other.shape !== 'body' || other.team === null) continue
    const gap = gapTo(world.map, monster, other)
    if (gap > bestGap + SAME || gap >= near) continue
    if (best && gap >= bestGap - SAME && !wins(other, best, forward)) continue
    // it can't see through a mountain either
    if (!clearBetween(world.map, monster, other)) continue
    best = other
    bestGap = gap
  }
  if (best && !big) callPack(world, monster, best)
  return best
}

function callPack(world: World, monster: Body, target: Entity): void {
  for (const other of world.entities.values()) {
    if (other.shape !== 'body' || other.team !== null || other.wave || other.target !== null || other === monster || other.id === world.bigMonster.id) continue
    if (distance(other, monster) < RULES.packWithin) other.target = target.id
  }
}

// Neutral monsters: each guards its spot, chases a little, then goes home and heals. And Camps coming back, and crossings opening.
// A wave's monsters don't: waves.ts.
// They need no sight: they notice what's near them.

import { distance, TICK, ticks, type Point } from '../basics.ts'
import { CAMPS, GATE_GUARDS } from '../content/camps.ts'
import { BODY_KINDS, bodyOf, type BodyKind } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import { standingSpot } from '../map/paths.ts'
import { worldSize } from '../map/shape.ts'
import { campTimes } from '../shared/camps.ts'
import { clearBetween } from '../shared/sight.ts'
import { grownBy, guardTimes } from '../shared/strength.ts'
import { addBody, growThorns, type Body, type CampState, type Entity, type Gate, type World } from '../world.ts'
import { fight } from './behavior.ts'
import { inReach, seconds, strike } from './combat.ts'
import { raiseFlag, whose } from './flags.ts'
import { spoilPlace } from './spoils.ts'
import { gapTo, SAME, wins } from './geometry.ts'
import { freeRelic } from './relics.ts'
import { lordCame } from './lord.ts'
import { isBoss, middleOf, reachOf, withRoles } from './stats.ts'
import { halt, type Trip } from './movement.ts'

const RULES = TUNING.monsters

/** A monster that guards a place, as strong as they are by now. With Roles it's stronger (TUNING.withRoles.camps). */
export function addGuard(world: World, kind: BodyKind, at: Point): Body {
  const tough = withRoles(world)
  const guard = addBody(world, kind, null, null, at, bodyOf(kind).health * grownBy(seconds(world), tough) * (tough ? guardTimes(kind).health : 1))
  guard.tough = tough
  return guard
}

/** One of those round a place, the same way round for either Team's. */
function standGuard(world: World, { at, forward }: Pick<CampState, 'at' | 'forward'>, kind: BodyKind, place: number, ring: number): Body {
  const angle = place * 2.1
  const wanted: Point = { x: at.x + Math.cos(angle) * ring * forward, y: at.y + Math.sin(angle) * ring * forward }
  const monster = addGuard(world, kind, standingSpot(world.wilds, wanted, bodyOf(kind).radius, at))
  monster.facing = forward > 0 ? 0 : Math.PI
  return monster
}

export function fillCamp(world: World, camp: CampState): void {
  const times = world.ownCamps ? campTimes(world.map, camp.at) : null
  camp.monsters = CAMPS[camp.kind].map((kind, i) => {
    const monster = standGuard(world, camp, kind, i, RULES.ring)
    if (times) {
      monster.health = monster.maxHealth *= times.health
      monster.times = { damage: times.damage, xp: times.xp }
    }
    return monster.id
  })
  camp.backAt = null
}

/** Puts back whoever of them isn't there. */
export function fillGate(world: World, gate: Gate): void {
  gate.guards = GATE_GUARDS.map((kind, i) => {
    const there = gate.guards[i]
    if (there !== undefined && world.entities.has(there)) return there
    const guard = standGuard(world, gate, kind, i, TUNING.gates.ring)
    guard.gate = gate
    // as strong as TUNING.gates says, but it pays as a Camp there would
    if (world.ownCamps) guard.times.xp = campTimes(world.map, gate.at).xp
    guard.health = guard.maxHealth = bodyOf(kind).health * TUNING.gates.health * (guard.tough ? guardTimes(kind).health : 1)
    return guard.id
  })
  gate.backAt = null
}

/** Opens the crossings whose guards have all fallen. */
export function tickGates(world: World): void {
  const shut = world.gates.filter((gate) => gate.guards.some((id) => world.entities.has(id)))
  if (shut.length < world.gates.length) {
    for (const gate of world.gates) {
      if (shut.includes(gate)) continue
      const by = whose(world, gate.last)
      if (world.ownCamps) raiseFlag(world, gate, true, by)
      spoilPlace(world, gate, true, by)
    }
    world.gates = shut
    growThorns(world)
  }
  for (const gate of shut) {
    const guards = gate.guards.map((id) => world.entities.get(id)).filter((it) => it?.shape === 'body')
    if (guards.length === gate.guards.length) continue
    const left = guards.every((it) => it.target === null && !it.retreating && world.tick - it.hitAt > ticks(RULES.restAfter)) && !occupied(world, gate)
    if (!left) gate.backAt = null
    else if (gate.backAt === null) gate.backAt = world.tick + ticks(TUNING.gates.back)
    else if (world.tick >= gate.backAt) fillGate(world, gate)
  }
}

export function tickBigMonster(world: World): void {
  const big = world.bigMonster
  if (big.id !== null || world.tick < big.backAt) return
  const rules = TUNING.bigMonster
  const biggest = Math.max(world.teams[0].size, world.teams[1].size)
  const health = bodyOf('bigMonster').health * rules.growHealth ** big.fallen * (1 + rules.forEachTeammate * Math.max(0, biggest - 1))
  const wanted = world.lord?.spots.lord ?? middleOf(world)
  const at = standingSpot(world.wilds, wanted, bodyOf('bigMonster').radius, wanted)
  big.id = addBody(world, 'bigMonster', null, null, at, health).id
  lordCame(world)
}

export function tickCamps(world: World): void {
  for (const camp of world.camps) {
    if (camp.monsters.some((id) => world.entities.has(id))) continue
    if (camp.backAt === null) {
      camp.backAt = world.ownCamps ? Infinity : world.tick + ticks(RULES.campBack)
      const by = whose(world, camp.last)
      if (world.ownCamps) raiseFlag(world, camp, false, by)
      spoilPlace(world, camp, false, by)
      freeRelic(world, camp)
    } else if (world.tick >= camp.backAt && !occupied(world, camp)) fillCamp(world, camp)
  }
}

function occupied(world: World, camp: Pick<CampState, 'at'>): boolean {
  for (const entity of world.entities.values())
    if (entity.team !== null && distance(entity, camp.at) < RULES.campClear) return true
  return false
}

export function tickMonsters(world: World, trips: Trip[]): void {
  const middle = worldSize(world.map).width / 2
  // the bosses stand as near one Team as the other, so an exact tie there is chance that nobody can predict
  const turn = (world.bigMonster.id !== null || world.lord?.little.id != null) && world.secret() % 2 ? 1 : -1
  for (const monster of world.entities.values())
    if (monster.shape === 'body' && monster.team === null && !monster.wave) guard(world, monster, (world.lord && isBoss(world, monster)) || monster.post.x === middle ? turn : monster.post.x < middle ? 1 : -1, trips)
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

  const big = isBoss(world, monster)
  const close = inTheWay(world, monster, forward)
  const fighting = close !== null || world.tick - monster.hitAt < ticks(RULES.hitWithin)
  const { leash: usual, leashFighting } = monster.gate ? TUNING.gates : RULES
  const leash = big ? TUNING.bigMonster.leash : fighting ? leashFighting : usual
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
  const big = isBoss(world, monster)
  const near: number = big ? TUNING.bigMonster.notice : (monster.gate ? TUNING.gates : RULES).notice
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

/** Those near it join in, and all who guard the same crossing, wherever they are. */
function callPack(world: World, monster: Body, target: Entity): void {
  for (const other of world.entities.values()) {
    if (other.shape !== 'body' || other.team !== null || other.wave || other.target !== null || other === monster || isBoss(world, other)) continue
    if (monster.gate ? other.gate === monster.gate : distance(other, monster) < RULES.packWithin) other.target = target.id
  }
}

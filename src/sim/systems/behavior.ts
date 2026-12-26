// What each Champion and Army Unit does about what it was told, and what's near it.
//
//   move         walks there and doesn't fight
//   attack-move  walks there, fighting what it meets
//   attack       that one thing, for as long as its Team can see it, or remembers it if it's a building
//   idle         fights what comes near, then goes back to where it was left
//
// A Team only ever acts on what it can see.

import { distance, ticks, type Point, type TeamId } from '../basics.ts'
import { bodyOf, buildingOf, type BuildingKind } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import type { GameMap } from '../map/types.ts'
import type { Body, Entity, World } from '../world.ts'
import { inReach, isEnemy, strike } from './combat.ts'
import { gapTo, SAME, wins } from './geometry.ts'
import { halt, type Trip } from './movement.ts'
import { canSee } from './vision.ts'

const FIGHT = TUNING.fight

export function tickBehavior(world: World): Trip[] {
  const trips: Trip[] = []
  for (const body of world.entities.values())
    if (body.shape === 'body' && body.team !== null) act(world, body, body.team, trips)
  return trips
}

function act(world: World, body: Body, team: TeamId, trips: Trip[]): void {
  const { task } = body
  if (task.do === 'move') {
    if (body.errand !== 'task') trips.push({ body, to: task.to, errand: 'task', shared: 'move' })
    else if (!body.destination) settle(body)
    return
  }

  if (task.do === 'attack') {
    const known = world.teams[team]
    const target = world.entities.get(task.target)
    if (target && canSee(world.map, known, target)) {
      fight(world, body, target, trips)
      return
    }
    const remembered = known.remembered.get(task.target)
    if (!remembered) {
      settle(body)
      return
    }
    // on the way to where it was last seen, whether or not it's still there
    if (body.errand !== 'task' || (!body.destination && world.tick >= body.searchAt)) {
      body.searchAt = world.tick + ticks(FIGHT.retry)
      trips.push({ body, to: besideBuilding(world.map, body, remembered), errand: 'task', shared: `to${task.target}` })
    }
    return
  }

  if (world.tick >= body.lookAt) {
    body.lookAt = world.tick + ticks(FIGHT.lookEvery)
    body.target = lookForFight(world, body, team)?.id ?? null
  }
  let target = body.target === null ? undefined : world.entities.get(body.target)
  if (target && !canSee(world.map, world.teams[team], target)) target = undefined

  if (target && task.do === 'idle') {
    const leash = bodyOf(body.kind).role === 'champion' ? FIGHT.championLeash : FIGHT.leash
    if (distance(body, body.post) > leash) {
      target = undefined
      body.lookAt = world.tick + ticks(FIGHT.leashRest)
    }
  }
  if (target) {
    fight(world, body, target, trips)
    return
  }
  body.target = null
  if (body.errand === 'chase') halt(body)

  if (task.do === 'attackMove') {
    if (distance(body, task.to) <= FIGHT.attackMoveWithin) settle(body, task.to)
    else if (body.errand !== 'task') trips.push({ body, to: task.to, errand: 'task', shared: 'attackMove' })
    else if (!body.destination) settle(body)
    return
  }

  const away = distance(body, body.post)
  if (body.errand === 'home' && away <= FIGHT.returnWithin) halt(body)
  else if (away > FIGHT.returnBeyond && !body.destination && world.tick >= body.searchAt) {
    body.searchAt = world.tick + ticks(FIGHT.retry)
    trips.push({ body, to: body.post, errand: 'home', shared: `home${body.id}` })
  }
}

/** It's done what it was told. */
function settle(body: Body, post: Point = body): void {
  body.task = { do: 'idle' }
  body.post = { x: post.x, y: post.y }
  body.target = null
  halt(body)
}

export function fight(world: World, body: Body, target: Entity, trips: Trip[]): void {
  if (inReach(world, body, target)) {
    if (body.destination || body.errand) halt(body)
    body.chasing = null
    strike(world, body, target)
    return
  }
  if (body.errand === 'chase' && body.chasing) {
    const moved = distance(body.chasing, target)
    if (body.destination && moved <= FIGHT.chaseMoved) return
    if (world.tick < body.searchAt) return
  }
  body.chasing = { x: target.x, y: target.y }
  body.searchAt = world.tick + ticks(body.destination || body.errand !== 'chase' ? FIGHT.chaseEvery : FIGHT.retry)
  const to = target.shape === 'body' ? { x: target.x, y: target.y } : besideBuilding(world.map, body, target)
  trips.push({ body, to, errand: 'chase', shared: `after${target.id}` })
}

/** The nearest place beside a building. Past a tile's width out, so it's free ground unless something else is there. */
function besideBuilding(map: GameMap, body: Body, building: { kind: BuildingKind; x: number; y: number }): Point {
  const out = (buildingOf(building.kind).size * map.tile) / 2 + bodyOf(body.kind).radius + 2
  return {
    x: Math.min(building.x + out, Math.max(building.x - out, body.x)),
    y: Math.min(building.y + out, Math.max(building.y - out, body.y)),
  }
}

/** The nearest enemy it can see, people and Towers before other buildings. */
function lookForFight(world: World, body: Body, team: TeamId): Entity | null {
  const { role, attack } = bodyOf(body.kind)
  if (!attack) return null
  const idle = body.task.do === 'idle'
  const champion = role === 'champion'
  const within = champion && idle ? attack.reach + FIGHT.championNotice : FIGHT.notice
  const widest = within + world.map.tile * 4
  const known = world.teams[team]

  let best: Entity | null = null
  let bestScore = Infinity
  for (const other of world.entities.values()) {
    if (!isEnemy(body, other)) continue
    if (Math.abs(other.x - body.x) > widest || Math.abs(other.y - body.y) > widest) continue
    const gap = gapTo(world.map, body, other)
    if (gap > within) continue
    if (other.team === null && !champion && idle && gap >= FIGHT.monsterNear && world.tick - other.hitAt > ticks(FIGHT.monsterHitWithin)) continue
    if (!canSee(world.map, known, other)) continue
    const score = gap + (other.shape === 'building' ? buildingOf(other.kind).priority : 0)
    if (score < bestScore - SAME || (best && score <= bestScore + SAME && wins(other, best, known.forward))) {
      best = other
      bestScore = score
    }
  }
  return best
}

// What each Champion and Army Unit does about what it was told, and what's near it.
//
//   move         walks there and doesn't fight
//   attack-move  walks there, fighting what it meets
//   attack       that one thing, for as long as its Team can see it, or remembers it if it's a building
//   idle         fights what comes near, then goes back to where it was left
//   work         a Champion building or repairing, then its owner's next site
//   hand in      a Champion carrying its inventory into a building
//   pick up      a Champion picking up what lies on the ground
//
// Builders don't fight: they find themselves work.
//
// A Team only ever acts on what it can see.

import { distance, ticks, type Point, type TeamId } from '../basics.ts'
import { bodyOf, buildingOf, type BuildingKind } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import type { GameMap } from '../map/types.ts'
import type { Body, Building, Entity, World } from '../world.ts'
import { canWorkOn, findJob, nearestSite, needsWork, workOn } from './building.ts'
import { inReach, isEnemy, strike } from './combat.ts'
import { gapTo, SAME, wins } from './geometry.ts'
import { handIn, pickUp } from './inventory.ts'
import { halt, type Trip } from './movement.ts'
import { isBuilt, reachOf } from './stats.ts'
import { canSee } from './vision.ts'

const FIGHT = TUNING.fight

export function tickBehavior(world: World): Trip[] {
  const trips: Trip[] = []
  for (const body of world.entities.values())
    if (body.shape === 'body' && body.team !== null) act(world, body, body.team, trips)
  return trips
}

function act(world: World, body: Body, team: TeamId, trips: Trip[]): void {
  if (body.stunUntil > world.tick) return
  const { task } = body
  if (task.do === 'work' || task.do === 'handIn' || task.do === 'pickUp') {
    doErrand(world, body, team, task, trips)
    return
  }
  if (bodyOf(body.kind).role === 'builder' && task.do !== 'move') {
    actBuilder(world, body, team, trips)
    return
  }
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

/** Walks toward somewhere, and looks again only now and then if it can't get there. */
function goTo(world: World, body: Body, to: Point, errand: 'task' | 'job', shared: string, trips: Trip[]): void {
  if (world.tick < body.searchAt || (body.errand === errand && body.destination)) return
  body.searchAt = world.tick + ticks(FIGHT.retry)
  trips.push({ body, to, errand, shared })
}

type Errands = Extract<Body['task'], { do: 'work' | 'handIn' | 'pickUp' }>

function doErrand(world: World, body: Body, team: TeamId, task: Errands, trips: Trip[]): void {
  const owner = world.players.get(body.owner!)!
  if (task.do === 'pickUp') {
    if (distance(body, task.to) <= TUNING.inventory.reach / 2 || (body.errand === 'task' && !body.destination)) {
      pickUp(world, owner, body)
      settle(body)
    } else {
      goTo(world, body, task.to, 'task', `pick${body.id}`, trips)
    }
    return
  }
  const found = world.entities.get(task.target)
  let building: Building | null = found?.shape === 'building' && found.team === team ? found : null
  if (task.do === 'work' && (!building || !needsWork(building))) {
    building = nearestSite(world, body, (site) => !isBuilt(site) && site.owner === body.owner)
    if (building) {
      task.target = building.id
      halt(body)
      body.searchAt = 0
    }
  }
  if (!building) {
    settle(body)
    return
  }
  if (canWorkOn(world, body, building)) {
    if (body.destination) halt(body)
    if (task.do === 'work') workOn(body, building)
    else {
      handIn(world, owner, building)
      settle(body)
    }
    return
  }
  goTo(world, body, besideBuilding(world.map, body, building), 'task', `to${task.target}`, trips)
}

function actBuilder(world: World, body: Body, team: TeamId, trips: Trip[]): void {
  const found = body.job === null ? undefined : world.entities.get(body.job)
  let job = found?.shape === 'building' && needsWork(found) ? found : null
  if (!job) {
    body.job = null
    if (world.tick >= body.lookAt) {
      body.lookAt = world.tick + ticks(FIGHT.lookEvery)
      job = findJob(world, body)
      if (job) {
        body.job = job.id
        body.searchAt = 0
        halt(body)
      }
    }
  }
  if (job) {
    if (!canWorkOn(world, body, job)) {
      goTo(world, body, besideBuilding(world.map, body, job), 'job', `job${body.id}`, trips)
      return
    }
    if (body.destination) halt(body)
    workOn(body, job)
    return
  }
  const core = world.entities.get(world.teams[team].core)
  if (core?.shape === 'building' && distance(body, core) > TUNING.building.builderHome)
    goTo(world, body, besideBuilding(world.map, body, core), 'job', `job${body.id}`, trips)
}

/** The nearest of the other Team's buildings that it could hit from here. */
function blockerNear(world: World, body: Body, team: TeamId): Building | null {
  let best: Building | null = null
  let bestGap = Infinity
  for (const other of world.entities.values()) {
    if (other.shape !== 'building' || other.team === team || buildingOf(other.kind).flat || !isBuilt(other)) continue
    const gap = gapTo(world.map, body, other)
    if (gap > bestGap + SAME || !inReach(world, body, other) || !canSee(world.map, world.teams[team], other)) continue
    if (best && gap >= bestGap - SAME && !wins(other, best, world.teams[team].forward)) continue
    best = other
    bestGap = gap
  }
  return best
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
  if (body.team !== null && body.errand === 'chase' && !body.destination) {
    // no way to it: break what's in the way
    const blocker = blockerNear(world, body, body.team)
    if (blocker) {
      strike(world, body, blocker)
      return
    }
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
  const within = champion && idle ? reachOf(world, body) + FIGHT.championNotice : FIGHT.notice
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

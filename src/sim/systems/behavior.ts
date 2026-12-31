// What each Champion and Army Unit does about what it was told, and what's near it.
//
//   move         walks there and doesn't fight
//   attack-move  walks there, fighting what it meets
//   hold         keeps its place, and fights only what's in reach
//   attack       that one thing, for as long as its Team can see it, or remembers it if it's a building
//   idle         fights what comes near, then goes back to where it was left. On a find it stays on it, and fights only what's in reach
//   work         a Champion building or repairing, then its owner's next site
//   hand in      a Champion carrying its inventory into a building
//   trade        a Champion moving chosen things between its inventory and a building
//   pick up      a Champion picking up what lies on the ground
//
// Builders don't fight: they find themselves work.
//
// A Team only ever acts on what it can see.

import { distance, ticks, type Point, type TeamId } from '../basics.ts'
import { bodyOf, buildingOf, type BodyStats, type BuildingKind } from '../content/kinds.ts'
import { RELICS } from '../content/relics.ts'
import { TUNING } from '../content/tuning.ts'
import { standingSpot } from '../map/paths.ts'
import { canStand } from '../map/terrain.ts'
import { spotBeside } from '../shared/standing.ts'
import { footprint, groundFor, type Body, type Building, type Entity, type World } from '../world.ts'
import { isStanding } from './army-abilities.ts'
import { canWorkOn, findJob, nearestSite, needsWork, workOn } from './building.ts'
import { inReach, isEnemy, keepsToItself, strike } from './combat.ts'
import { gapTo, SAME, snap, wins } from './geometry.ts'
import { hasRole, isBuilder } from './hands.ts'
import { handIn, pickUp, reachesInto, trade } from './inventory.ts'
import { halt, type Trip } from './movement.ts'
import { staysForFind } from './finds.ts'
import { openingOf } from './relics.ts'
import { healOf, isBuilt, reachOf, speedOf } from './stats.ts'
import { patientsOf } from './upgrades.ts'
import { canSee } from './vision.ts'

const FIGHT = TUNING.fight
/** Builders are hit after whoever fights. */
const BUILDERS_AFTER = 40

export function tickBehavior(world: World): Trip[] {
  const trips: Trip[] = []
  for (const body of world.entities.values())
    if (body.shape === 'body' && body.team !== null) act(world, body, body.team, trips)
  return trips
}

function act(world: World, body: Body, team: TeamId, trips: Trip[]): void {
  if (body.stunUntil > world.tick || body.under.breakthrough > world.tick) return
  if (bodyOf(body.kind).role === 'turret') {
    strikeFromHere(world, body, team)
    return
  }
  if (body.task.do === 'recall') return // it does nothing else: recall.ts
  if (isStanding(world, body)) {
    const wanted = body.task.do === 'attack' ? world.entities.get(body.task.target) : undefined
    if (wanted && inReach(world, body, wanted)) body.target = wanted.id
    strikeFromHere(world, body, team)
    return
  }
  if (body.tauntUntil > world.tick && body.tauntedBy !== null) {
    const taunter = world.entities.get(body.tauntedBy)
    if (taunter && canSee(world.map, world.teams[team], taunter)) {
      fight(world, body, taunter, trips)
      return
    }
  }
  const { task } = body
  if (task.do === 'work' || task.do === 'handIn' || task.do === 'trade' || task.do === 'pickUp') {
    doErrand(world, body, team, task, trips)
    return
  }
  if (task.do === 'open') {
    goOpen(world, body, team, task, trips)
    return
  }
  if (bodyOf(body.kind).role === 'builder' && task.do !== 'move') {
    actBuilder(world, body, team, trips)
    return
  }
  if (bodyOf(body.kind).heal && task.do !== 'move') {
    actHealer(world, body, team, trips)
    return
  }
  if (task.do === 'idle' && staysForFind(world, body)) {
    // going after someone would start it over
    if (body.destination || body.errand) halt(body)
    strikeFromHere(world, body, team)
    return
  }
  if (task.do === 'hold') {
    if (body.errand === 'chase') halt(body) // it was taunted
    if (!strikeFromHere(world, body, team)) goHome(world, body, trips)
    return
  }
  if (task.do === 'move') {
    if (body.errand !== 'task') trips.push({ body, to: task.to, errand: 'task', shared: again(body, task) })
    else if (!body.destination) settle(world, body)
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
      settle(world, body)
      return
    }
    // on the way to where it was last seen, whether or not it's still there
    if (body.errand !== 'task' || (!body.destination && world.tick >= body.searchAt)) {
      body.searchAt = world.tick + ticks(FIGHT.retry)
      trips.push({ body, to: besideBuilding(world, body, remembered), errand: 'task', shared: `to${task.target}` })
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
    if (distance(body, task.to) <= FIGHT.attackMoveWithin) settle(world, body, task.to)
    else if (body.errand !== 'task') trips.push({ body, to: task.to, errand: 'task', shared: again(body, task) })
    else if (!body.destination) settle(world, body)
    return
  }

  goHome(world, body, trips)
}

/** Back to where it was left, or told to Hold, once it's been pushed or drawn away. */
function goHome(world: World, body: Body, trips: Trip[]): void {
  const { task } = body
  const tidying = task.do === 'idle' && task.tidyUntil !== undefined
  const exact = task.do === 'hold' || tidying
  const away = distance(body, body.post)
  if (tidying && world.tick >= task.tidyUntil!) {
    // it never got to its place, so where it is will do
    if (away <= TUNING.heldUpWithin) body.post = { x: body.x, y: body.y }
    body.task = { do: 'idle' }
    if (body.errand === 'home') halt(body)
    return
  }
  if (body.errand === 'home' && (!body.destination || away <= (exact ? FIGHT.placeWithin : FIGHT.returnWithin))) {
    halt(body)
    if (task.do === 'idle' && task.facing !== undefined) body.facing = task.facing
  } else if (away > (exact ? FIGHT.placeBeyond : FIGHT.returnBeyond) && !body.destination && world.tick >= body.searchAt) {
    body.searchAt = world.tick + ticks(FIGHT.retry)
    trips.push({ body, to: body.post, errand: 'home', shared: `home${body.id}` })
  }
}

/** It stays where it is, and on whoever it's hitting. False with nothing in reach. */
function strikeFromHere(world: World, body: Body, team: TeamId): boolean {
  const mayHit = (it: Entity | null | undefined): it is Entity => it != null && inReach(world, body, it) && canSee(world.map, world.teams[team], it)
  let target = body.target === null ? null : world.entities.get(body.target)
  if (!mayHit(target)) {
    if (world.tick < body.lookAt) return false
    body.lookAt = world.tick + ticks(FIGHT.lookEvery)
    target = lookForFight(world, body, team)
    body.target = mayHit(target) ? target.id : null
  }
  if (!mayHit(target)) return false
  if (body.destination) halt(body)
  strike(world, body, target)
  return true
}

/** Setting off again: with whoever was sent there with it, and nobody going elsewhere. */
const again = (body: Body, task: { march?: number }): string => (task.march === undefined ? `alone${body.id}` : `march${task.march}`)

/** Walks toward somewhere, and looks again only now and then if it can't get there. */
function goTo(world: World, body: Body, to: Point, errand: 'task' | 'job', shared: string, trips: Trip[]): void {
  if (world.tick < body.searchAt || (body.errand === errand && body.destination)) return
  body.searchAt = world.tick + ticks(FIGHT.retry)
  trips.push({ body, to, errand, shared })
}

type Errands = Extract<Body['task'], { do: 'work' | 'handIn' | 'trade' | 'pickUp' }>

function doErrand(world: World, body: Body, team: TeamId, task: Errands, trips: Trip[]): void {
  const owner = world.players.get(body.owner!)!
  // a Builder goes back to where it was
  const done = (): void => settle(world, body, isBuilder(body) ? body.post : body)
  if (task.do === 'pickUp') {
    if (distance(body, task.to) <= TUNING.inventory.reach / 2 || (body.errand === 'task' && !body.destination)) {
      pickUp(world, owner, body)
      done()
    } else {
      goTo(world, body, task.to, 'task', `pick${body.id}`, trips)
    }
    return
  }
  const found = world.entities.get(task.target)
  let building: Building | null = found?.shape === 'building' && found.team === team ? found : null
  if (task.do === 'work' && (!building || !needsWork(building))) {
    building = nearestSite(world, body, (site) => !isBuilt(site) && site.owner === body.owner && !buildingOf(site.kind).item)
    if (building) {
      task.target = building.id
      halt(body)
      body.searchAt = 0
    }
  }
  if (!building) {
    done()
    return
  }
  if (task.do === 'trade' ? reachesInto(world, body, building) : canWorkOn(world, body, building)) {
    if (body.destination) halt(body)
    if (task.do === 'trade') {
      for (const move of task.moves) trade(world, owner, building, move)
      done()
    } else if (task.do === 'work') workOn(world, body, building)
    else {
      handIn(world, owner, building)
      done()
    }
    return
  }
  goTo(world, body, besideBuilding(world, body, building), 'task', `to${task.target}`, trips)
}

/** To where its Team knows the chest to be, and there it opens it: relics.ts. While somebody else does, it waits beside it and fights what's in reach. */
function goOpen(world: World, body: Body, team: TeamId, { relic }: Extract<Body['task'], { do: 'open' }>, trips: Trip[]): void {
  const known = world.teams[team].knownRelics.get(relic)
  if (!known) {
    settle(world, body)
    return
  }
  const opens = openingOf(world, relic)?.by === body.id
  if (opens) return
  if (distance(body, known) > RELICS.reach) {
    goTo(world, body, known, 'task', `open${body.id}`, trips)
    return
  }
  if (body.destination) halt(body)
  if (openingOf(world, relic)) strikeFromHere(world, body, team)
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
      goTo(world, body, besideBuilding(world, body, job), 'job', `job${body.id}`, trips)
      return
    }
    if (body.destination) halt(body)
    workOn(world, body, job)
    return
  }
  if (hasRole(world, body)) {
    // with Roles it's told where to go like any Unit, and so it goes back there
    if (body.errand === 'job') halt(body)
    goHome(world, body, trips)
    return
  }
  const core = world.entities.get(world.teams[team].core)
  if (core?.shape !== 'building') return
  if (distance(body, core) > TUNING.building.builderHome) goTo(world, body, besideBuilding(world, body, core), 'job', `job${body.id}`, trips)
  // near is home: several would press toward the one free place beside it
  else if (body.destination) halt(body)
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

/** What choosing this adds to its distance. */
function dislike(prefers: BodyStats['prefers'], other: Entity): number {
  if (other.shape === 'body') {
    const { role, heal } = bodyOf(other.kind)
    if (prefers === 'buildings') return TUNING.prefers.buildings.other
    if (prefers === 'raiding') {
      const easy = role === 'builder' || heal !== undefined || bodyOf(other.kind).prefers === 'buildings'
      return easy ? TUNING.prefers.raiding.easyPrey : TUNING.prefers.raiding.other
    }
    return role === 'builder' ? BUILDERS_AFTER : 0
  }
  const { attack, flat, ownPass, priority } = buildingOf(other.kind)
  if (prefers === 'buildings') return flat || ownPass ? TUNING.prefers.buildings.small : TUNING.prefers.buildings.building
  if (prefers === 'raiding') return ownPass ? TUNING.prefers.raiding.wall : attack ? TUNING.prefers.raiding.tower : TUNING.prefers.raiding.building
  return priority
}

/** An Archer steps back from what's slower and hits up close, between shots. */
function stepsBack(world: World, body: Body, target: Entity): boolean {
  const rules = TUNING.kite
  if (target.shape !== 'body' || body.readyAt - world.tick <= ticks(rules.unless)) return false
  if ((bodyOf(target.kind).attack?.reach ?? Infinity) >= rules.meleeReach || gapTo(world.map, body, target) >= rules.within) return false
  if (speedOf(world, body) <= speedOf(world, target)) return false
  const away = distance(body, target)
  if (away < SAME) return false
  const to = { x: body.x + ((body.x - target.x) / away) * rules.step, y: body.y + ((body.y - target.y) / away) * rules.step }
  snap(world.map, to)
  if (!canStand(groundFor(world, body), to, bodyOf(body.kind).radius)) return false
  body.path = [to]
  body.destination = to
  body.errand = 'chase'
  body.chasing = null
  return true
}

/** So many of them, the worst first. */
function mostHurt(those: readonly Body[], count: number, forward: number): Body[] {
  const left = [...those]
  const found: Body[] = []
  while (found.length < count && left.length) {
    let worst = left[0]!
    for (const other of left) {
      const by = other.health / other.maxHealth - worst.health / worst.maxHealth
      if (by < -SAME || (by <= SAME && wins(other, worst, forward))) worst = other
    }
    found.push(worst)
    left.splice(left.indexOf(worst), 1)
  }
  return found
}

/** Heals whoever is most hurt in reach, walks to the hurt near by, and otherwise does as it's told. */
function actHealer(world: World, body: Body, team: TeamId, trips: Trip[]): void {
  const { heal, radius } = bodyOf(body.kind)
  const rules = TUNING.healer
  const { forward, remembered } = world.teams[team]
  if (body.task.do === 'attack') {
    // it follows the others there
    const found = world.entities.get(body.task.target)
    const at = found && canSee(world.map, world.teams[team], found) ? found : remembered.get(body.task.target)
    if (!at) {
      settle(world, body)
      return
    }
    body.task = { do: 'attackMove', to: standingSpot(groundFor(world, body), at, radius, body) }
    body.errand = null
  }
  const inHand: Body[] = []
  let far: Body | null = null
  let farGap: number = rules.walksFor
  for (const other of world.entities.values()) {
    if (other.shape !== 'body' || other.team !== team || other === body || bodyOf(other.kind).role === 'builder' || bodyOf(other.kind).role === 'turret') continue
    const share = other.health / other.maxHealth
    if (share >= rules.below) continue
    const gap = gapTo(world.map, body, other)
    if (gap <= heal!.reach) inHand.push(other)
    else if (gap < farGap - SAME || (far && gap <= farGap + SAME && wins(other, far, forward))) {
      if (body.task.do === 'hold') continue
      far = other
      farGap = gap
    }
  }
  const patients = mostHurt(inHand, patientsOf(world, body), forward)
  const [near] = patients
  if (near) {
    if (body.destination || body.errand) halt(body)
    body.facing = Math.atan2(near.y - body.y, near.x - body.x)
    if (body.readyAt > world.tick) return
    body.readyAt = world.tick + ticks(heal!.cooldown)
    for (const { id, x, y } of patients) {
      world.heals.push({ to: id, amount: healOf(world, body) })
      world.happened.push({ type: 'healed', at: { x, y }, team })
    }
    return
  }
  if (far) {
    if (world.tick < body.searchAt) return
    body.searchAt = world.tick + ticks(FIGHT.retry / 2)
    const away = distance(body, far)
    const short = Math.max(0, away - heal!.reach * rules.closeBy)
    const to = { x: body.x + ((far.x - body.x) / away) * short, y: body.y + ((far.y - body.y) / away) * short }
    trips.push({ body, to, errand: 'chase', shared: `heal${body.id}` })
    return
  }
  if (body.errand === 'chase') halt(body)
  if (body.task.do === 'attackMove') {
    if (distance(body, body.task.to) <= FIGHT.attackMoveWithin) settle(world, body, body.task.to)
    else if (body.errand !== 'task') trips.push({ body, to: body.task.to, errand: 'task', shared: again(body, body.task) })
    else if (!body.destination) settle(world, body)
    return
  }
  goHome(world, body, trips)
}

/** It's done what it was told. */
function settle(world: World, body: Body, post: Point = body): void {
  const { task } = body
  if ((task.do === 'move' || task.do === 'attackMove') && task.facing !== undefined) {
    // others may still be walking through, so for a while it goes back to its own place in the row
    body.facing = task.facing
    body.post = { x: task.to.x, y: task.to.y }
    body.task = { do: 'idle', facing: task.facing, tidyUntil: world.tick + ticks(TUNING.rows.tidyFor) }
  } else {
    body.task = { do: 'idle' }
    body.post = { x: post.x, y: post.y }
  }
  body.target = null
  halt(body)
}

export function fight(world: World, body: Body, target: Entity, trips: Trip[]): void {
  if (bodyOf(body.kind).kites && stepsBack(world, body, target)) return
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
  const to = target.shape === 'body' ? { x: target.x, y: target.y } : besideBuilding(world, body, target)
  trips.push({ body, to, errand: 'chase', shared: `after${target.id}` })
}

/** The nearest place beside a building that it can stand, as far as its Team knows: a digger is walled in by its Node on most sides. */
export function besideBuilding(world: World, body: Body, building: { kind: BuildingKind; x: number; y: number }): Point {
  const { radius } = bodyOf(body.kind)
  const ground = groundFor(world, body)
  const out = (buildingOf(building.kind).size * world.map.tile) / 2 + radius + 2
  const nearest = {
    x: Math.min(building.x + out, Math.max(building.x - out, body.x)),
    y: Math.min(building.y + out, Math.max(building.y - out, body.y)),
  }
  return canStand(ground, nearest, radius) ? nearest : (spotBeside(ground, footprint(world.map, building), radius, body) ?? nearest)
}

/** The nearest enemy it can see, people and Towers before other buildings. */
function lookForFight(world: World, body: Body, team: TeamId): Entity | null {
  const { role, attack, prefers, only } = bodyOf(body.kind)
  if (!attack) return null
  const holds = body.task.do === 'hold' || isStanding(world, body)
  const idle = holds || body.task.do === 'idle'
  const champion = role === 'champion'
  const within = holds || role === 'turret' ? reachOf(world, body) : champion && idle ? reachOf(world, body) + FIGHT.championNotice : prefers === 'buildings' ? reachOf(world, body) + 10 : FIGHT.notice
  const widest = within + world.map.tile * 4
  const known = world.teams[team]

  let best: Entity | null = null
  let bestScore = Infinity
  for (const other of world.entities.values()) {
    if (!isEnemy(body, other) || (only && other.shape === 'body')) continue
    if (Math.abs(other.x - body.x) > widest || Math.abs(other.y - body.y) > widest) continue
    const gap = gapTo(world.map, body, other)
    if (gap > within) continue
    if (keepsToItself(other) && !champion && idle && gap >= FIGHT.monsterNear && world.tick - other.hitAt > ticks(FIGHT.monsterHitWithin)) continue
    if (!canSee(world.map, known, other)) continue
    const score = gap + dislike(prefers, other)
    if (score < bestScore - SAME || (best && score <= bestScore + SAME && wins(other, best, known.forward))) {
      best = other
      bestScore = score
    }
  }
  return best
}

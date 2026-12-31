// Waves: neutral monsters that set out for both bases at the same moment, and what each of them does on its way.
//
//   on its way     walks to its Core round what's in the way, and breaks through where there's no way round
//   turned aside   fights whoever is near or hit it, then buildings near its way, but never Belts and the like
//
// Unlike a Camp's monsters it has no spot to go home to and never rests. Both Teams' are the same turned half round.

import { distance, TEAMS, ticks, type Point, type TeamId } from '../basics.ts'
import { bodyOf, buildingOf, type BodyKind } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import { WAVES } from '../content/waves.ts'
import { clearWalk, findPath, standingSpot } from '../map/paths.ts'
import { areaCentre, worldSize } from '../map/shape.ts'
import { canStand, createTerrain } from '../map/terrain.ts'
import { addBody, isSolid, type Body, type Building, type Entity, type Raid, type World } from '../world.ts'
import { besideBuilding, fight } from './behavior.ts'
import { inReach, seconds, strike } from './combat.ts'
import { gapTo, SAME, wins } from './geometry.ts'
import { halt, type Trip } from './movement.ts'

const FIGHT = TUNING.fight
const SAMPLE = 4 // pixels between checks along a way

/** What a wave is made of, after this many before it. The first is the same for Teams of any size. */
export function waveSize(sent: number, biggestTeam: number): { kind: BodyKind; count: number }[] {
  const faster = 1 + WAVES.forEachTeammate * Math.max(0, biggestTeam - 1)
  return WAVES.monsters.map(({ kind, first, each, most }) => ({ kind, count: Math.min(most, Math.round(first + each * sent * faster)) }))
}

/** Where a Team's wave sets out, after this many before it. It's worked out from the map alone, so telling a Team gives nothing away. */
export function waveFrom(world: World, team: TeamId, sent: number): Point {
  const { ahead, edge, sides } = WAVES.from
  const { width, height } = worldSize(world.map)
  const { forward } = world.teams[team]
  const core = world.map.cores.find((it) => it.team === team)!
  const side = sides[sent % sides.length]! * forward
  return { x: (core.x + core.w / 2) * world.map.tile + forward * Math.min(ahead, width / 2), y: side < 0 ? edge : height - edge }
}

/** Whether this Team has seen its own Lair. */
const foundLair = ({ teams, lord }: World, team: TeamId): boolean =>
  teams[team].map.lairs.some(({ x, y }) => distance({ x: (x + 0.5) * teams[team].map.tile, y: (y + 0.5) * teams[team].map.tile }, lord!.lairs[team]) < 1)

/**
 * As a Team is told it. The monster lord's come out of its Lair, and until it has found that, only that they're coming to its Core: the way
 * they'll come would say where to look.
 */
function toldFrom(world: World, team: TeamId, sent: number): Point {
  if (!world.lord) return waveFrom(world, team, sent)
  return foundLair(world, team) ? world.lord.lairs[team] : areaCentre(world.map, world.map.cores.find((core) => core.team === team)!)
}

/** What a Team is told: when the next sets out, and around that time where its own comes from. Only the clock decides it. */
export type WaveNews = { number: number; at: number; coming: { from: Point; at: number } | null }

export function waveNews(world: World, team: TeamId): WaveNews {
  const { nextAt, sent } = world.waves
  const news: WaveNews = { number: sent + 1, at: nextAt, coming: null }
  if (world.lord?.over) return news
  const last = nextAt - ticks(WAVES.every)
  if (world.tick >= nextAt - ticks(WAVES.warning)) news.coming = { from: toldFrom(world, team, sent), at: nextAt }
  else if (sent > 0 && world.tick >= last && world.tick <= last + ticks(WAVES.shownFor)) news.coming = { from: toldFrom(world, team, sent - 1), at: last }
  return news
}

export function tickWaves(world: World): void {
  if (world.tick >= world.waves.nextAt && !world.lord?.over) sendWave(world)
}

export function sendWave(world: World): void {
  const { waves } = world
  const { across, spacing } = WAVES.rows
  const size = waveSize(waves.sent, Math.max(world.teams[0].size, world.teams[1].size))
  const kinds = size.flatMap(({ kind, count }) => Array.from({ length: count }, () => kind))
  const stronger = 1 + seconds(world) / TUNING.monsters.growOver
  for (const team of TEAMS) {
    const from = world.lord?.lairs[team] ?? waveFrom(world, team, waves.sent)
    // the rows go inward from the edge
    const inward = world.lord ? world.teams[team].forward : from.y < worldSize(world.map).height / 2 ? 1 : -1
    sendOut(world, team, kinds, from, inward, { across, spacing }, stronger)
  }
  waves.sent++
  waves.nextAt += ticks(WAVES.every)
}

/** Sets out for a Team's Core, in rows. */
export function sendOut(world: World, team: TeamId, kinds: readonly BodyKind[], from: Point, inward: number, { across, spacing }: { across: number; spacing: number }, stronger: number): void {
  const { forward, core } = world.teams[team]
  // a few minions come out of the middle of their Lair
  const wide = world.lord ? Math.min(across, kinds.length) : across
  kinds.forEach((kind, i) => {
    const { health, radius } = bodyOf(kind)
    const wanted = {
      x: from.x + forward * ((i % across) - (wide - 1) / 2) * spacing,
      y: from.y + inward * Math.floor(i / across) * spacing,
    }
    const it = addBody(world, kind, null, null, standingSpot(world.wilds, wanted, radius, world.entities.get(core)!), health * stronger)
    it.wave = { team, restUntil: 0, breaking: null }
  })
}

/** What every monster of a wave does this tick. */
export function tickRaids(world: World, trips: Trip[]): void {
  for (const body of world.entities.values()) if (body.shape === 'body' && body.wave) raid(world, body, body.wave, trips)
}

function raid(world: World, body: Body, wave: Raid, trips: Trip[]): void {
  if (body.stunUntil > world.tick) return
  const taunter = body.tauntUntil > world.tick && body.tauntedBy !== null ? world.entities.get(body.tauntedBy) : undefined
  if (taunter) {
    turnOn(body, wave, taunter)
    fight(world, body, taunter, trips)
    return
  }

  let target = body.target === null ? undefined : world.entities.get(body.target)
  if (!target) body.target = null
  if (target?.shape === 'body' && gapTo(world.map, body, target) > WAVES.hitBack) target = undefined
  if (target && (distance(body, body.post) > WAVES.leash || cannotReach(world, body, target))) {
    // led away, or no way to it: on with what it came for
    target = undefined
    wave.restUntil = world.tick + ticks(WAVES.leashRest)
  }
  if (world.tick >= body.lookAt && world.tick >= wave.restUntil && target?.shape !== 'body') {
    body.lookAt = world.tick + ticks(FIGHT.lookEvery)
    target = whoHit(world, body) ?? nearest(world, body, wave, 'body', WAVES.notice) ?? target ?? nearest(world, body, wave, 'building', WAVES.noticeBuildings) ?? undefined
  }
  if (target) {
    turnOn(body, wave, target)
    fight(world, body, target, trips)
    return
  }
  body.target = null
  if (body.errand === 'chase') halt(body)
  walkOn(world, body, wave, trips)
}

function turnOn(body: Body, wave: Raid, target: Entity): void {
  // from here it may follow so far
  if (body.target === null) body.post = { x: body.x, y: body.y }
  body.target = target.id
  wave.breaking = null
}

/** It got as near as it could to something that hasn't moved since. */
const cannotReach = (world: World, body: Body, target: Entity): boolean =>
  body.errand === 'chase' && !body.destination && body.chasing !== null && distance(body.chasing, target) < SAME && !inReach(world, body, target)

function whoHit(world: World, body: Body): Entity | undefined {
  if (body.hitBy === null || world.tick - body.hitAt >= ticks(WAVES.hitWithin)) return undefined
  const by = world.entities.get(body.hitBy)
  return by && by.team !== null && gapTo(world.map, body, by) <= WAVES.hitBack ? by : undefined
}

function nearest(world: World, body: Body, wave: Raid, shape: Entity['shape'], within: number): Entity | null {
  const { forward } = world.teams[wave.team]
  let best: Entity | null = null
  let bestGap = within
  for (const other of world.entities.values()) {
    if (other.shape !== shape || other.team === null) continue
    // a Wall is only in the way when there's no way round it, and Belts never are
    if (other.shape === 'building' && (buildingOf(other.kind).flat || buildingOf(other.kind).ownPass)) continue
    const gap = gapTo(world.map, body, other)
    if (gap > bestGap + SAME || (best && gap >= bestGap - SAME && !wins(other, best, forward))) continue
    if (other.shape === 'building' && !inReach(world, body, other) && !clearWalk(world.wilds, body, besideBuilding(world, body, other), bodyOf(body.kind).radius)) continue
    best = other
    bestGap = gap
  }
  return best
}

function walkOn(world: World, body: Body, wave: Raid, trips: Trip[]): void {
  const core = world.entities.get(world.teams[wave.team].core)
  if (core?.shape !== 'building') return
  if (wave.breaking !== null) {
    const building = world.entities.get(wave.breaking)
    if (building && inReach(world, body, building)) {
      if (body.destination) halt(body)
      strike(world, body, building)
      return
    }
    // gone, or somebody is standing where it has to: look again
    if (!building || (!body.destination && world.tick >= body.searchAt)) {
      wave.breaking = null
      halt(body)
    } else return
  }
  if (body.errand !== 'task' || (!body.destination && world.tick >= body.searchAt)) {
    body.searchAt = world.tick + 1
    trips.push({ body, to: besideBuilding(world, body, core), errand: 'task', shared: `wave${wave.team}` })
    return
  }
  if (!body.destination || world.tick < body.searchAt) return
  body.searchAt = world.tick + ticks(FIGHT.retry)
  if (gapTo(world.map, body.destination, core) <= bodyOf(body.kind).attack!.reach) return
  const blocked = whatBlocks(world, body, core)
  if (!blocked) return
  wave.breaking = blocked.building.id
  trips.push({ body, to: blocked.before, errand: 'task', shared: `break${body.id}` })
}

/** On the way there'd be without anybody's buildings: the first of them in it, and where to stand to break it. */
function whatBlocks(world: World, body: Body, core: Building): { building: Building; before: Point } | null {
  const { radius } = bodyOf(body.kind)
  const bare = createTerrain({ ...world.map, thorns: [] })
  const way = findPath(bare, body, standingSpot(bare, besideBuilding(world, body, core), radius, body), radius)
  let before: Point = { x: body.x, y: body.y }
  let here = before
  for (const corner of way) {
    const steps = Math.max(1, Math.ceil(distance(here, corner) / SAMPLE))
    for (let i = 1; i <= steps; i++) {
      const at = { x: here.x + ((corner.x - here.x) * i) / steps, y: here.y + ((corner.y - here.y) * i) / steps }
      if (!canStand(world.wilds, at, radius)) {
        const building = solidNear(world, at, world.teams[core.team].forward)
        return building && building !== core ? { building, before } : null
      }
      before = at
    }
    here = corner
  }
  return null
}

function solidNear(world: World, at: Point, forward: number): Building | null {
  let best: Building | null = null
  let bestGap = Infinity
  for (const other of world.entities.values()) {
    if (other.shape !== 'building' || !isSolid(other)) continue
    const gap = gapTo(world.map, at, other)
    if (gap > bestGap + SAME || (best && gap >= bestGap - SAME && !wins(other, best, forward))) continue
    best = other
    bestGap = gap
  }
  return best
}

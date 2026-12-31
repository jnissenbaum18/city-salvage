// A Champion's abilities, and what's still in the air from them.

import { distance, TICK, ticks, type Point, type TeamId } from '../basics.ts'
import { ABILITIES, isMade, madeFor, type AbilityKind, type Made, type MadeKind, type Slot } from '../content/abilities.ts'
import { bodyOf, type BodyKind } from '../content/kinds.ts'
import type { GearButton } from '../content/gear.ts'
import { TUNING } from '../content/tuning.ts'
import { canStand } from '../map/terrain.ts'
import { standingSpot } from '../map/paths.ts'
import { abilityOn, waitOf } from '../shared/gear.ts'
import { addBody, championOf, footingFor, type Body, type Entity, type Player, type World, type Zone } from '../world.ts'
import { damageOf, isFlat } from './combat.ts'
import { abilityUsed, putBarrier } from './gear.ts'
import { clearFlight, gapTo, SAME, snap, wins } from './geometry.ts'
import { halt } from './movement.ts'
import { countsAgainst, isBuilt, isSharedOut } from './stats.ts'
import { isTurret, makeRoom } from './turrets.ts'

/** Whether it moves its Champion, which happens before anything else is used: then everyone is hit or missed from the same places. */
export const moves = (ability: AbilityKind | null | undefined): boolean =>
  ability === 'dash' || (ability != null && isMade(ability) && ABILITIES[ability].jump !== undefined)

const DASH_STEP = 12 // pixels between the places tried, furthest first

export function cast(world: World, player: Player, slot: Slot, to: Point): void {
  const ability = player.abilities[slot]
  if (!ability || player.ready[slot] > world.tick || !use(world, player, ability, to)) return
  player.ready[slot] = world.tick + ticks(waitOf(ability, player.picks, player.gear))
  abilityUsed(world, player)
}

/** A button of the Gear it holds. */
export function pressGear(world: World, player: Player, button: GearButton, to: Point): void {
  const ability = abilityOn(player.gear, button)
  if (!ability || (player.gearReady[button] ?? 0) > world.tick || !use(world, player, ability, to)) return
  player.gearReady[button] = world.tick + ticks(waitOf(ability, player.picks, player.gear))
  abilityUsed(world, player)
}

/** Whether it was: not while its Champion is down. */
function use(world: World, player: Player, ability: AbilityKind, to: Point): boolean {
  const champion = championOf(world, player.id)
  if (!champion) return false

  const team = player.team
  // pointed at itself: straight ahead
  const dx = to.x - champion.x
  const dy = to.y - champion.y
  const away = Math.hypot(dx, dy)
  const angle = away > 0.5 ? Math.atan2(dy, dx) : champion.facing
  const here = { x: champion.x, y: champion.y }
  const damage = damageOf(world, champion)
  const along = (length: number): Point => ({ x: here.x + Math.cos(angle) * length, y: here.y + Math.sin(angle) * length })

  if (isMade(ability)) {
    const made = madeFor(ability, player.picks)
    useMade(world, player, champion, ability, made, angle, away)
    if (made.aimed && !made.back) champion.facing = angle
    world.happened.push({ type: 'cast', ability, at: here, team })
    champion.disturbedAt = world.tick
    return true
  }
  switch (ability) {
    case 'bolt': {
      const { speed, travel, power } = ABILITIES.bolt
      const fan = TUNING.growth.tripleBoltFan
      // a fan shares who it has hit, so nobody takes two of it
      const hit = new Set<Entity['id']>()
      for (const aside of player.picks.includes('tripleBolt') ? [-fan, 0, fan] : [0]) {
        world.bolts.push({
          ...here, team, ability, byKind: champion.kind, width: ABILITIES.bolt.width,
          dx: Math.cos(angle + aside) * speed,
          dy: Math.sin(angle + aside) * speed,
          left: travel,
          damage: damage * power,
          player: player.id,
          by: champion.id,
          hit,
        })
      }
      break
    }
    case 'slam': {
      const { radius, power, slowFor } = ABILITIES.slam
      const { earthquakeRadius, earthquakeStun } = TUNING.growth
      const quake = player.picks.includes('earthquake')
      for (const other of world.entities.values()) {
        if (other.team === team || gapTo(world.map, here, other) >= (quake ? earthquakeRadius : radius)) continue
        hitByAbility(world, other, damage * power, team, player.id, champion.id, champion.kind)
        if (other.shape !== 'body') continue
        other.slowUntil = world.tick + ticks(slowFor)
        if (quake) other.stunUntil = world.tick + ticks(earthquakeStun)
      }
      break
    }
    case 'dash':
      jump(world, champion, along, Math.min(ABILITIES.dash.distance, away))
      break
    case 'warCry': {
      const { radius, seconds } = ABILITIES.warCry
      for (const other of world.entities.values())
        if (other.shape === 'body' && other.owner === player.id && distance(here, other) < radius)
          other.cryUntil = world.tick + ticks(seconds)
      break
    }
    case 'meteor': {
      const { distance: furthest, delay, power } = ABILITIES.meteor
      world.meteors.push({
        ...along(Math.min(furthest, away)),
        byKind: champion.kind,
        landsAt: world.tick + ticks(delay),
        damage: damage * power,
        team,
        player: player.id,
        by: champion.id,
      })
      break
    }
    case 'rage':
      champion.rageUntil = world.tick + ticks(ABILITIES.rage.seconds)
  }
  if (ABILITIES[ability].aimed) champion.facing = angle // the rest don't turn it
  world.happened.push({ type: 'cast', ability, at: here, team })
  champion.disturbedAt = world.tick
  return true
}

/** Beside any of its Team's turrets: they don't move apart by themselves. The other Team's don't count, or whoever is first decides. */
function clearSpot(world: World, champion: Body, at: Point, radius: number, angle: number): Point {
  const { footing } = world.teams[champion.team!]
  const turrets = [...world.entities.values()].filter((it): it is Body => it.shape === 'body' && it.team === champion.team && isTurret(it))
  for (const out of [0, 1, 2]) {
    for (let turn = 0; turn < (out ? 8 : 1); turn++) {
      const way = angle + (turn / 8) * Math.PI * 2
      const wanted = { x: at.x + Math.cos(way) * out * radius * 2.2, y: at.y + Math.sin(way) * out * radius * 2.2 }
      snap(world.map, wanted)
      const spot = standingSpot(footing, wanted, radius, champion)
      if (turrets.every((it) => distance(it, spot) >= radius + bodyOf(it.kind).radius)) return spot
    }
  }
  return standingSpot(footing, at, radius, champion)
}

/** One made of the usual parts (content/abilities.ts). */
function useMade(world: World, player: Player, champion: Body, ability: MadeKind, made: Made, angle: number, away: number): void {
  const { team, forward } = { team: player.team, forward: world.teams[player.team].forward }
  const damage = damageOf(world, champion)
  const here = { x: champion.x, y: champion.y }
  const toward = (length: number, way = angle): Point => ({ x: here.x + Math.cos(way) * length, y: here.y + Math.sin(way) * length })
  if (made.jump) jump(world, champion, (length) => toward(made.back ? -length : length), made.back ? made.jump : Math.min(made.jump, away))

  if (made.speed) {
    const { speed, travel = 0, width = 0, bolts = 1 } = made
    const hit = new Set<Entity['id']>([champion.id])
    for (let i = 0; i < bolts; i++) {
      const way = angle + (i - (bolts - 1) / 2) * TUNING.growth.boltFan
      world.bolts.push({
        ...here, team, ability, byKind: champion.kind, width,
        dx: Math.cos(way) * speed, dy: Math.sin(way) * speed, left: travel,
        damage, player: player.id, by: champion.id, hit,
      })
    }
    return
  }

  const at = made.place ? toward(Math.min(made.place, away)) : { x: champion.x, y: champion.y }
  snap(world.map, at)
  if (made.summons) {
    const { radius } = bodyOf(made.summons)
    makeRoom(world, player.id, made.summons, made.most ?? 1)
    const turret = addBody(world, made.summons, team, player.id, clearSpot(world, champion, at, radius, angle))
    turret.wearsOutAt = world.tick + ticks(made.lasts ?? 20)
    turret.facing = made.aimed ? angle : forward > 0 ? 0 : Math.PI
    return
  }
  if (made.radius === undefined) return
  if (made.most) {
    const mine = world.zones.filter((zone) => zone.player === player.id && zone.ability === ability)
    if (mine.length >= made.most) world.zones.splice(world.zones.indexOf(mine[0]!), 1)
  }
  const nextAt = world.tick + (made.delay ? ticks(made.delay) : 0)
  world.zones.push({
    ...at, ability, radius: made.radius, team, player: player.id, by: champion.id, byKind: champion.kind,
    damage, health: champion.maxHealth, nextAt,
    endsAt: nextAt + (made.every || made.trigger ? ticks(made.lasts ?? 1) : 0),
  })
}

function jump(world: World, champion: Body, along: (length: number) => Point, furthest: number): void {
  const { radius } = bodyOf(champion.kind)
  // over rocks, but never over a mountain, a river or thorns
  for (let length = Math.min(furthest, clearFlight(world.map, champion, along(furthest))); length > 10; length -= DASH_STEP) {
    const to = along(length)
    if (!canStand(footingFor(world, champion), to, radius)) continue
    snap(world.map, to)
    champion.x = to.x
    champion.y = to.y
    halt(champion) // whatever it was doing carries on from here
    // it cancels what it was doing, except an attack
    if (champion.task.do !== 'attack') {
      champion.task = { do: 'idle' }
      champion.post = to
      champion.target = null
    }
    return
  }
}

function hitByAbility(world: World, victim: Entity, damage: number, team: TeamId, player: Player['id'], by: Body['id'], byKind: BodyKind): void {
  const { role } = world.players.get(player)!
  let amount = damage * countsAgainst(world, { kind: byKind, owner: player }, victim, 'abilities')
  if (victim.shape === 'building') amount *= TUNING.abilityAgainstBuildings
  // a Hero's has a share of its own
  else if (bodyOf(victim.kind).role === 'army' && role !== 'hero') amount *= TUNING.abilityAgainstArmy
  // `by` may have died since, and the hit is still its Champion's
  world.hits.push({ victim: victim.id, amount, team, player, by, byKind, ...(isSharedOut(world, player, victim) && { sharedOut: true }) })
}

/** Whoever used it, and how strong it was then. */
type From = Pick<Zone, 'team' | 'player' | 'by' | 'byKind' | 'damage' | 'health'>

/** Whether a nearer one taunted it this same tick, so that a monster between two Teams doesn't go to whoever is listed last. */
function tauntedNearer(world: World, body: Body, from: From, until: number): boolean {
  if (body.tauntUntil !== until || body.tauntedBy === null) return false
  const before = world.entities.get(body.tauntedBy)
  const now = world.entities.get(from.by)
  return before !== undefined && now !== undefined && distance(body, before) < distance(body, now) - SAME
}

/** What an ability does to one friend or enemy. Nothing moves until everyone has been decided: pushes are added up. */
function affect(world: World, made: Made, from: From, at: Point, other: Entity, pushes: Map<Body, Point>): void {
  const until = (seconds: number): number => world.tick + ticks(seconds)
  if (other.team !== from.team) {
    if (made.harm) hitByAbility(world, other, from.damage * made.harm, from.team, from.player, from.by, from.byKind)
    if (other.shape !== 'body') return
    if (made.slow) other.slowUntil = Math.max(other.slowUntil, until(made.slow))
    if (made.stun) other.stunUntil = Math.max(other.stunUntil, until(made.stun))
    const { role, attack } = bodyOf(other.kind)
    if (made.taunt && attack && (role === 'army' || role === 'monster') && !tauntedNearer(world, other, from, until(made.taunt))) {
      other.tauntedBy = from.by
      other.tauntUntil = until(made.taunt)
    }
    if (made.push && role !== 'turret' && other.id !== world.bigMonster.id) {
      const dx = other.x - at.x
      const dy = other.y - at.y
      const away = Math.hypot(dx, dy)
      const push = pushes.get(other) ?? { x: 0, y: 0 }
      push.x += (away > 0.01 ? dx / away : world.teams[from.team].forward) * made.push
      push.y += (away > 0.01 ? dy / away : 0) * made.push
      pushes.set(other, push)
    }
    return
  }
  if (other.shape === 'building') {
    if (!isBuilt(other)) return
    if (made.mend) world.heals.push({ to: other.id, amount: other.maxHealth * made.mend })
    if (made.overclock) other.overclockUntil = until(made.overclock)
    return
  }
  if (isTurret(other)) {
    if (made.mend) world.heals.push({ to: other.id, amount: other.maxHealth * made.mend })
    if (made.overclock || made.haste) other.cryUntil = Math.max(other.cryUntil, until(Math.max(made.overclock ?? 0, made.haste ?? 0)))
    if (made.barrier) putBarrier(world, other, from.health * made.barrier, made.lasts ?? 5)
    return
  }
  const healed = (made.heal ?? 0) * from.damage + (made.healShare ?? 0) * other.maxHealth
  if (healed > 0 && other.health < other.maxHealth) {
    world.heals.push({ to: other.id, amount: healed })
    world.happened.push({ type: 'healed', at: { x: other.x, y: other.y }, team: from.team })
    if (other.id !== from.by && world.players.get(from.player)!.picks.includes('selfless'))
      world.heals.push({ to: from.by, amount: Math.min(healed, other.maxHealth - other.health) * TUNING.growth.selfless })
  }
  if (made.haste) other.cryUntil = Math.max(other.cryUntil, until(made.haste))
  if (made.dome) other.domeUntil = until(made.dome)
  if (made.barrier) putBarrier(world, other, from.health * made.barrier, made.lasts ?? 5)
}

/** Fail-safe is a turret's, and has its damage worked out already. */
const FAIL_SAFE: Made = { name: 'Fail-safe', about: '', cooldown: 0, aimed: false, use: 'around', harm: 1 }

function tickZones(world: World, pushes: Map<Body, Point>): void {
  const going = world.zones
  world.zones = []
  const left: Zone[] = []
  for (const zone of going) {
    if (world.tick < zone.nextAt) {
      left.push(zone)
      continue
    }
    const made = zone.ability === 'turret' ? FAIL_SAFE : madeFor(zone.ability, world.players.get(zone.player)!.picks)
    if (made.trigger) {
      const sprung = [...world.entities.values()].some((it) => it.shape === 'body' && it.team !== null && it.team !== zone.team && gapTo(world.map, zone, it) < made.trigger!)
      if (!sprung) {
        if (world.tick < zone.endsAt) left.push(zone)
        continue
      }
    }
    let one: Body | null = null
    for (const other of world.entities.values()) {
      if (gapTo(world.map, zone, other) >= zone.radius) continue
      if (!made.one) {
        affect(world, made, zone, zone, other, pushes)
        continue
      }
      if (other.shape !== 'body' || other.team !== zone.team || isTurret(other) || other.health >= other.maxHealth - SAME) continue
      const by = one === null ? -1 : other.health / other.maxHealth - one.health / one.maxHealth
      if (by < -SAME || (one && by <= SAME && wins(other, one, world.teams[zone.team].forward))) one = other
    }
    if (one) affect(world, made, zone, zone, one, pushes)
    if (!made.every || world.tick === zone.nextAt && made.harm) world.happened.push({ type: 'burst', ability: zone.ability, at: { x: zone.x, y: zone.y }, radius: zone.radius, team: zone.team })
    if (!made.every) continue
    zone.nextAt += ticks(made.every)
    if (zone.nextAt <= zone.endsAt) left.push(zone)
  }
  world.zones = [...left, ...world.zones]
}

const PUSH_STEP = 10

/** Thrown as far as there's room. */
function pushAll(world: World, pushes: ReadonlyMap<Body, Point>): void {
  for (const [body, { x, y }] of pushes) {
    const far = Math.hypot(x, y)
    const { radius } = bodyOf(body.kind)
    for (let length = Math.min(far, clearFlight(world.map, body, { x: body.x + x, y: body.y + y }, body.team === null)); length > 1; length -= PUSH_STEP) {
      const to = { x: body.x + (x / far) * length, y: body.y + (y / far) * length }
      if (!canStand(footingFor(world, body), to, radius)) continue
      snap(world.map, to)
      body.x = to.x
      body.y = to.y
      break
    }
    body.disturbedAt = world.tick
    // it sets off again from where it lands
    halt(body)
    body.searchAt = 0
    body.chasing = null
  }
}

export function tickFlying(world: World): void {
  const pushes = new Map<Body, Point>()
  for (const bolt of world.bolts) {
    const made = isMade(bolt.ability) ? madeFor(bolt.ability, world.players.get(bolt.player)!.picks) : null
    const step = Math.min(Math.hypot(bolt.dx, bolt.dy) * TICK, bolt.left)
    bolt.x += bolt.dx * TICK
    bolt.y += bolt.dy * TICK
    bolt.left -= step
    snap(world.map, bolt)
    for (const other of world.entities.values()) {
      if ((other.team === bolt.team && !made?.heal) || isFlat(other) || bolt.hit.has(other.id) || gapTo(world.map, bolt, other) >= bolt.width) continue
      bolt.hit.add(other.id)
      if (made) affect(world, made, { ...bolt, health: 0 }, bolt, other, pushes)
      else hitByAbility(world, other, bolt.damage, bolt.team, bolt.player, bolt.by, bolt.byKind)
    }
  }
  world.bolts = world.bolts.filter((bolt) => bolt.left > 1e-6)

  const { radius } = ABILITIES.meteor
  for (const meteor of world.meteors) {
    if (world.tick < meteor.landsAt) continue
    for (const other of world.entities.values())
      if (other.team !== meteor.team && gapTo(world.map, meteor, other) < radius)
        hitByAbility(world, other, meteor.damage, meteor.team, meteor.player, meteor.by, meteor.byKind)
    world.happened.push({ type: 'landed', at: { x: meteor.x, y: meteor.y }, team: meteor.team })
  }
  world.meteors = world.meteors.filter((meteor) => world.tick < meteor.landsAt)
  tickZones(world, pushes)
  pushAll(world, pushes)
}

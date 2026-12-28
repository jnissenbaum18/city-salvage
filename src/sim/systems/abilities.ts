// A Champion's abilities, and what's still in the air from them.

import { distance, TICK, ticks, type Point, type TeamId } from '../basics.ts'
import { ABILITIES, type Slot } from '../content/abilities.ts'
import { bodyOf } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import { canStand } from '../map/terrain.ts'
import { championOf, footingFor, type Body, type Entity, type Player, type World } from '../world.ts'
import { damageOf, isFlat } from './combat.ts'
import { gapTo, snap } from './geometry.ts'
import { halt } from './movement.ts'

const DASH_STEP = 12 // pixels between the places tried, furthest first

export function cast(world: World, player: Player, slot: Slot, to: Point): void {
  const champion = championOf(world, player.id)
  const ability = player.abilities[slot]
  if (!champion || !ability || player.ready[slot] > world.tick) return

  const team = player.team
  // pointed at itself: straight ahead
  const dx = to.x - champion.x
  const dy = to.y - champion.y
  const away = Math.hypot(dx, dy)
  const angle = away > 0.5 ? Math.atan2(dy, dx) : champion.facing
  const here = { x: champion.x, y: champion.y }
  const damage = damageOf(world, champion)
  const along = (length: number): Point => ({ x: here.x + Math.cos(angle) * length, y: here.y + Math.sin(angle) * length })

  switch (ability) {
    case 'bolt': {
      const { speed, travel, power } = ABILITIES.bolt
      const fan = TUNING.growth.tripleBoltFan
      // a fan shares who it has hit, so nobody takes two of it
      const hit = new Set<Entity['id']>()
      for (const aside of player.picks.includes('tripleBolt') ? [-fan, 0, fan] : [0]) {
        world.bolts.push({
          ...here, team,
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
        hitByAbility(world, other, damage * power, team, player, champion.id)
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
  player.ready[slot] = world.tick + ticks(ABILITIES[ability].cooldown)
  world.happened.push({ type: 'cast', ability, at: here, team })
}

function jump(world: World, champion: Body, along: (length: number) => Point, furthest: number): void {
  const { radius } = bodyOf(champion.kind)
  for (let length = furthest; length > 10; length -= DASH_STEP) {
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

function hitByAbility(world: World, victim: Entity, damage: number, team: TeamId, player: Player, by: Body['id']): void {
  let amount = damage
  if (victim.shape === 'building') amount *= TUNING.abilityAgainstBuildings
  else if (bodyOf(victim.kind).role === 'army') amount *= TUNING.abilityAgainstArmy
  // `by` may have died since, and the hit is still its Champion's
  world.hits.push({ victim: victim.id, amount, team, player: player.id, by, byKind: 'champion' })
}

export function tickFlying(world: World): void {
  const { width } = ABILITIES.bolt
  for (const bolt of world.bolts) {
    const step = Math.min(Math.hypot(bolt.dx, bolt.dy) * TICK, bolt.left)
    bolt.x += bolt.dx * TICK
    bolt.y += bolt.dy * TICK
    bolt.left -= step
    snap(world.map, bolt)
    for (const other of world.entities.values()) {
      if (other.team === bolt.team || isFlat(other) || bolt.hit.has(other.id) || gapTo(world.map, bolt, other) >= width) continue
      bolt.hit.add(other.id)
      hitByAbility(world, other, bolt.damage, bolt.team, world.players.get(bolt.player)!, bolt.by)
    }
  }
  world.bolts = world.bolts.filter((bolt) => bolt.left > 1e-6)

  const { radius } = ABILITIES.meteor
  for (const meteor of world.meteors) {
    if (world.tick < meteor.landsAt) continue
    for (const other of world.entities.values())
      if (other.team !== meteor.team && gapTo(world.map, meteor, other) < radius)
        hitByAbility(world, other, meteor.damage, meteor.team, world.players.get(meteor.player)!, meteor.by)
    world.happened.push({ type: 'landed', at: { x: meteor.x, y: meteor.y }, team: meteor.team })
  }
  world.meteors = world.meteors.filter((meteor) => world.tick < meteor.landsAt)
}

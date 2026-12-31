// The Army player's abilities, in a 3v3 with Roles: who does them, what they do to those Units, and a Volley or Breakthrough on its way.
//
// Everyone is decided from where they stood before anyone is hurt, stopped or moved, so neither Team's comes first.

import { distance, ticks, type Point, type TeamId } from '../basics.ts'
import type { Slot } from '../content/abilities.ts'
import { ARMY_ABILITIES, isArmyAbility, type ArmyAbility } from '../content/army-abilities.ts'
import { bodyOf } from '../content/kinds.ts'
import { canStand } from '../map/terrain.ts'
import { middleOf, moreFrom, takingPart, wayFrom } from '../shared/army-abilities.ts'
import { footingFor, type Body, type Entity, type Player, type Strike, type World } from '../world.ts'
import { isFlat } from './combat.ts'
import { isArmy } from './formations.ts'
import { gapTo, SAME, snap, wins } from './geometry.ts'
import { halt } from './movement.ts'
import { reachOf } from './stats.ts'
import { canSee } from './vision.ts'

export const isStanding = (world: World, body: Body): boolean => body.under.standFast > world.tick
export const isRushing = (world: World, body: Body): boolean => body.under.rush > world.tick

/** By those named, or by the whole army. Returns why it didn't happen, or null. One wait counts for all of them. */
export function castArmy(world: World, player: Player, slot: Slot, to: Point, named: readonly Body[] | null): string | null {
  const ability = player.abilities[slot]
  if (!ability || !isArmyAbility(ability) || player.ready[slot] > world.tick) return null
  const { forward } = world.teams[player.team]
  const mine = (named ?? [...world.entities.values()]).filter((it): it is Body => it.shape === 'body' && it.owner === player.id && isArmy(it))
  const { those, lacks } = takingPart(ability, { units: mine, to, reachOf: (unit) => reachOf(world, unit), before: (a, b) => wins(a, b, forward) })
  if (lacks) return lacks
  const why = start(world, player, ability, to, those)
  if (why) return why
  player.ready[slot] = world.tick + ticks(ARMY_ABILITIES[ability].cooldown)
  return null
}

function start(world: World, player: Player, ability: ArmyAbility, to: Point, those: readonly Body[]): string | null {
  const { team } = player
  const until = (seconds: number): number => world.tick + ticks(seconds)
  switch (ability) {
    case 'rush':
      for (const { under } of those) under.rush = until(ARMY_ABILITIES.rush.lasts)
      return null
    case 'skyward': {
      const { lasts, takesAfar, more } = ARMY_ABILITIES.skyward
      for (const { under } of those) Object.assign(under, { skyward: until(lasts), takesAfar: takesAfar - moreFrom(more, those) })
      return null
    }
    case 'patchUp': {
      const { lasts, healShare, more } = ARMY_ABILITIES.patchUp
      const share = healShare + moreFrom(more, those)
      for (const { under, maxHealth } of those) Object.assign(under, { patchUp: until(lasts), heals: (maxHealth * share) / ticks(lasts) })
      return null
    }
    case 'standFast':
      for (const { under } of those) under.standFast = until(ARMY_ABILITIES.standFast.lasts)
      return null
    case 'markTarget': {
      const enemy = enemyNear(world, team, to)
      if (!enemy) return 'Mark needs an enemy where you point'
      enemy.under.marked[team] = until(ARMY_ABILITIES.markTarget.lasts)
      return null
    }
    case 'volley': {
      const { delay, waves, every, radius, damage, more, needs } = ARMY_ABILITIES.volley
      const at = { ...to }
      snap(world.map, at)
      const nextAt = until(delay)
      const whole = damage + moreFrom(more, those, needs[0].count)
      world.strikes.push({ ...at, to: at, ability, radius, ...from(player, those), damage: whole / waves, nextAt, endsAt: nextAt + (waves - 1) * ticks(every) })
      return null
    }
    case 'breakthrough': {
      const { delay, length, radius, damage } = ARMY_ABILITIES.breakthrough
      const at = middleOf(those)
      const way = wayFrom(at, to, world.teams[team].forward)
      snap(world.map, at)
      const nextAt = until(delay)
      for (const body of those) {
        body.under.breakthrough = nextAt
        body.facing = Math.atan2(way.y, way.x)
      }
      world.strikes.push({ ...at, to: { x: at.x + way.x * length, y: at.y + way.y * length }, ability, radius, ...from(player, those), damage, nextAt, endsAt: nextAt })
      return null
    }
  }
}

const from = ({ id, team }: Player, those: readonly Body[]): Pick<Strike, 'team' | 'player' | 'those' | 'by' | 'byKind'> =>
  ({ team, player: id, those: those.map((body) => body.id), by: those[0]!.id, byKind: those[0]!.kind })

/** The one in sight nearest the pointer: a Unit, a Champion or a monster. */
function enemyNear(world: World, team: TeamId, at: Point): Body | null {
  let best: Body | null = null
  let bestGap: number = ARMY_ABILITIES.markTarget.within
  for (const other of world.entities.values()) {
    if (other.shape !== 'body' || other.team === team || !canSee(world.map, world.teams[team], other)) continue
    const gap = gapTo(world.map, at, other)
    if (gap > bestGap + SAME || (best && gap >= bestGap - SAME && !wins(other, best, world.teams[team].forward))) continue
    best = other
    bestGap = gap
  }
  return best
}

export function tickArmyAbilities(world: World): void {
  stopRushes(world)
  for (const it of world.entities.values()) if (it.shape === 'body' && it.under.patchUp > world.tick) world.heals.push({ to: it.id, amount: it.under.heals })
  const due = world.strikes.filter((strike) => world.tick >= strike.nextAt)
  if (!due.length) return
  const charges = due.filter((it) => it.ability === 'breakthrough').map((strike) => chargeOf(world, strike))
  for (const strike of due) {
    if (strike.ability !== 'volley') continue
    rainOn(world, strike)
    strike.nextAt += ticks(ARMY_ABILITIES.volley.every)
  }
  for (const charge of charges) land(world, charge)
  world.strikes = world.strikes.filter((strike) => strike.nextAt <= strike.endsAt && !(strike.ability === 'breakthrough' && due.includes(strike)))
}

/** Whoever rushes into an enemy that stands fast is slowed to a walk. */
function stopRushes(world: World): void {
  const standing: Body[] = []
  const rushing: Body[] = []
  for (const it of world.entities.values()) {
    if (it.shape !== 'body') continue
    if (isStanding(world, it)) standing.push(it)
    else if (isRushing(world, it)) rushing.push(it)
  }
  if (!standing.length) return
  const { touches } = ARMY_ABILITIES.standFast
  for (const body of rushing)
    if (standing.some((other) => other.team !== body.team && distance(body, other) <= bodyOf(body.kind).radius + bodyOf(other.kind).radius + touches)) body.under.rush = 0
}

function hit(world: World, strike: Strike, victim: Entity, times: number, way: 'volley' | 'charge'): void {
  const { team, player, by, byKind, ability, damage } = strike
  const amount = damage * times * (victim.shape === 'building' ? ARMY_ABILITIES[ability].againstBuildings : 1)
  world.hits.push({ victim: victim.id, amount, team, player, by, byKind, way })
}

function rainOn(world: World, strike: Strike): void {
  for (const other of world.entities.values())
    if (other.team !== strike.team && !isFlat(other) && gapTo(world.map, strike, other) < strike.radius) hit(world, strike, other, 1, 'volley')
  world.happened.push({ type: 'burst', ability: 'volley', at: { x: strike.x, y: strike.y }, radius: strike.radius, team: strike.team })
}

type Charge = { strike: Strike; way: Point; victims: Entity[]; goes: { body: Body; to: Point }[]; reach: number }
const STEP = 6

/** Where a charge gets to, and who is in it. Nothing is changed yet. */
function chargeOf(world: World, strike: Strike): Charge {
  const { length } = ARMY_ABILITIES.breakthrough
  const way = wayFrom(strike, strike.to, world.teams[strike.team].forward)
  const along = (it: Point): number => (it.x - strike.x) * way.x + (it.y - strike.y) * way.y
  const beside = (it: Point): number => Math.abs((it.y - strike.y) * way.x - (it.x - strike.x) * way.y)
  const girthOf = (body: Body): number => bodyOf(body.kind).girth ?? bodyOf(body.kind).radius

  const goers = strike.those.map((id) => world.entities.get(id)).filter((it): it is Body => it?.shape === 'body' && it.stunUntil <= world.tick && !isStanding(world, it))
  if (!goers.length) return { strike, way, victims: [], goes: [], reach: 0 }

  // whoever stands fast stops all of it
  let wall = Infinity
  for (const other of world.entities.values()) {
    if (other.shape !== 'body' || other.team === strike.team || !isStanding(world, other)) continue
    if (along(other) > 0 && beside(other) - girthOf(other) < strike.radius) wall = Math.min(wall, along(other) - girthOf(other))
  }
  const front = Math.max(...goers.map((body) => along(body) + bodyOf(body.kind).radius))
  let reach = 0
  const goes = goers.map((body) => {
    const { radius } = bodyOf(body.kind)
    const most = Math.min(length - front, wall - along(body) - radius)
    const footing = footingFor(world, body)
    let to: Point = { x: body.x, y: body.y }
    let gone = 0
    for (let far = STEP; far <= most; far += STEP) {
      const next = { x: body.x + way.x * far, y: body.y + way.y * far }
      if (!canStand(footing, next, radius)) break
      snap(world.map, next)
      to = next
      gone = far
    }
    // whatever stopped it is hit too
    reach = Math.max(reach, along(body) + gone + radius + STEP * 2)
    return { body, to }
  })
  reach = Math.min(reach, length, wall)
  const end = { x: strike.x + way.x * reach, y: strike.y + way.y * reach }
  const victims = [...world.entities.values()].filter((other) => {
    if (other.team === strike.team || isFlat(other)) return false
    if (other.shape === 'building') return gapTo(world.map, nearestOn(strike, end, other), other) < strike.radius
    return along(other) + girthOf(other) > 0 && along(other) - girthOf(other) < reach - SAME && beside(other) - girthOf(other) < strike.radius
  })
  return { strike, way, victims, goes, reach }
}

function nearestOn(a: Point, b: Point, to: Point): Point {
  const far = (b.x - a.x) ** 2 + (b.y - a.y) ** 2
  const share = far < SAME ? 0 : Math.max(0, Math.min(1, ((to.x - a.x) * (b.x - a.x) + (to.y - a.y) * (b.y - a.y)) / far))
  return { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share }
}

function land(world: World, { strike, way, victims, goes, reach }: Charge): void {
  if (!goes.length) return
  const { stun, againstShields } = ARMY_ABILITIES.breakthrough
  for (const victim of victims) {
    const shields = victim.shape === 'body' && victim.under.skyward > world.tick
    hit(world, strike, victim, shields ? againstShields : 1, 'charge')
    if (victim.shape === 'body') victim.stunUntil = Math.max(victim.stunUntil, world.tick + ticks(stun))
  }
  for (const { body, to } of goes) {
    body.x = to.x
    body.y = to.y
    halt(body) // it carries on from here with what it was told
    body.chasing = null
    body.searchAt = 0
    if (body.task.do === 'idle' || body.task.do === 'hold') body.post = { x: to.x, y: to.y }
  }
  const at = { x: strike.x + way.x * reach, y: strike.y + way.y * reach }
  world.happened.push({ type: 'burst', ability: 'breakthrough', at, radius: strike.radius, team: strike.team })
}

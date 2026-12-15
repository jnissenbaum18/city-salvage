// Robots and Drones carrying out the Operator's orders. They keep going with nobody in the Cab.
// The Stranded's leftover machines move and fight by the same rules; what they decide to do is in stranded.ts.

import { distance, seconds, TICK, vec, type Vec3 } from '../basics.ts'
import type { HandlersFor, Rejection } from '../commands.ts'
import { findPath, flightPath, groundHeight, hasLineOfSight, moveBody } from '../city/index.ts'
import { boost, researched, truckMaxHealth } from '../boosts.ts'
import { BALANCE, RECIPES, SALVAGE, SHAPES, UNITS, UNIT_WORK, isRocketPart, type ItemKind } from '../content/index.ts'
import { emit } from '../events.ts'
import { addUnit, besideTruck, isHostile, truckShape, workingModules, type DroppedItem, type Item, type Stack, type Unit, type UnitOrder, type World, type Wreckage } from '../world.ts'
import { chest, nearestHostile, shoot, towards } from './combat.ts'
import { canPay, dropOnGround, payFromTruck, putStack, roomFor, storeInTruck, takeStack } from './items.ts'
import { repairTruck } from './repair.ts'
import { isUnderTruck } from './truck.ts'
import { tickMachine } from './stranded.ts'

export function tickUnits(world: World): void {
  tickFreeRobot(world)
  for (const entity of world.entities.values()) {
    if (entity.kind !== 'unit') continue
    if (entity.crew === null) tickUnit(world, entity)
    else tickMachine(world, entity)
  }
}

/** Robots and Haulers: the Units that break down Wreckage and carry things. */
export const isRobot = ({ unit }: Unit): boolean => (UNITS[unit].can as readonly string[]).includes('gather')

/** Only Robots can break down Wreckage, so a team with none and no way to make one gets one free. */
function tickFreeRobot(world: World): void {
  const hasOne = [...world.entities.values()].some((e) => e.kind === 'unit' && e.crew === null && isRobot(e))
  const canMakeOne = workingModules(world, 'fabricator').length > 0
    && (world.queues.fabrication.some((j) => j.what === 'robot') || canPay(world, RECIPES.robot.cost))
  if (hasOne || canMakeOne) {
    world.freeRobotAt = null
    return
  }
  world.freeRobotAt ??= world.tick + BALANCE.freeRobotDelay
  if (world.tick >= world.freeRobotAt) addUnit(world, 'robot', besideTruck(world))
}

function tickUnit(world: World, unit: Unit): void {
  const { order } = unit
  switch (order.do) {
    case 'idle': return defend(world, unit)
    case 'move':
      if (travel(world, unit, order.to, 0.5) !== 'going') stop(unit)
      return
    case 'gather': {
      const wreckage = world.entities.get(order.wreckage)
      return haul(world, unit, wreckage?.kind === 'wreckage' ? wreckage : undefined, stripping(world, unit), TRUCK)
    }
    case 'fetch': {
      const item = world.entities.get(order.item)
      return haul(world, unit, item?.kind === 'item' ? item : undefined, 0, TRUCK)
    }
    case 'drop':
      dropOnGround(world, unit.carrying, groundBelow(world, unit))
      unit.carrying = []
      return stop(unit)
    case 'attack': {
      const enemy = world.entities.get(order.target)
      // Once nobody can see it any more, they've lost it. Once it's Downed, finishing it off is up to the players.
      if (!isHostile(enemy) || !world.knowledge.observedEntities.has(enemy.id) || (enemy.kind === 'stranded' && enemy.downed)) return stop(unit)
      if (!gunOf(unit) || closeIn(world, unit, enemy.position) === 'stuck') stop(unit)
      return
    }
    case 'repairTruck': {
      // Stays with the Truck until it gets another order. With Field Repair, it fixes Units near the Truck once the Truck is whole.
      if (goToTruck(world, unit) !== 'there' || world.tick < unit.worksAt) return
      const { heals, cost } = UNIT_WORK.repairDrone
      const needsIt = world.truck.hp < truckMaxHealth(world)
      const patient = needsIt || !researched(world, 'fieldRepair') ? null : mostDamagedNearTruck(world)
      if ((!needsIt && !patient) || !payFromTruck(world, cost)) return
      unit.worksAt = world.tick + seconds(1)
      if (patient) patient.hp = Math.min(maxHealthOf(world, patient), patient.hp + heals)
      else repairTruck(world, heals)
    }
  }
}

function stop(unit: Unit): void {
  unit.order = { do: 'idle' }
  unit.route = null
}

// ---------- Robots ----------

/** Where a Robot takes its loads: the Truck for the team's, the Stash for a Crew's. `store` returns what didn't fit. */
export type Home = { goTo: (world: World, unit: Unit) => Progress; store: (world: World, item: Item) => Item | null }
const TRUCK: Home = { goTo: (world, unit) => goToTruck(world, unit), store: storeInTruck }

/** Seconds a Robot takes to break off each piece of Wreckage. Research speeds up only the team's. */
export const stripping = (world: World, unit: Unit): number =>
  1 / (UNIT_WORK.breaksDown * (unit.crew === null ? boost(world, 'robotStripping') : 1))

/**
 * Like an SCV: back and forth between something and home until there's nothing left, then idle there.
 * With no room at home, it waits there with its load, and carries on by itself once there is.
 */
export function haul(world: World, unit: Unit, source: Wreckage | DroppedItem | undefined, secondsEach: number, home: Home): void {
  const next = source?.contents.find((i): i is Stack => 'count' in i && isHaulable(i.item))
  const room = next ? roomFor(unit.carrying, UNITS[unit.unit].carries * (unit.crew === null ? boost(world, 'robotCarrying') : 1), next.item) : 0
  if (room < 1) unit.returning = true

  if (unit.returning) {
    if (home.goTo(world, unit) !== 'there') return
    unit.carrying = unit.carrying.flatMap((item) => home.store(world, item) ?? [])
    if (unit.carrying.length > 0) return
    unit.returning = false
    if (!next) stop(unit)
    return
  }

  const arrived = travel(world, unit, source!.position, isUnderTruck(world, source!.position) ? truckShape(world).radius * 2 + 2 : 2)
  if (arrived === 'stuck') return stop(unit)
  if (arrived === 'going' || world.tick < unit.worksAt) return
  unit.worksAt = world.tick + seconds(secondsEach)
  putStack(unit.carrying, next!.item, takeStack(source!.contents, next!.item, secondsEach > 0 ? 1 : room))
  if (source!.contents.length === 0) world.entities.delete(source!.id)
}

/** Robots carry Salvage and Rocket Parts. Guns and supplies are for players to pick up. */
const isHaulable = (item: ItemKind): boolean => item in SALVAGE || isRocketPart(item)

// ---------- Drones ----------

/** Combat Drones and Gunships. Null for Units without a gun. */
export const gunOf = ({ unit }: Unit) => (unit in UNIT_WORK.guns ? UNIT_WORK.guns[unit as keyof typeof UNIT_WORK.guns] : null)

/** A Drone with a gun and nothing to do fires at anything that comes close, like an Auto Turret. */
function defend(world: World, unit: Unit): void {
  const gun = gunOf(unit)
  const enemy = gun && nearestHostile(world, chest(unit.position), gun.range)
  if (enemy) fireAt(world, unit, enemy.position)
}

/** An armed Drone goes after something until it has a clear shot, then fires. */
export function closeIn(world: World, unit: Unit, feet: Vec3): Progress {
  const gun = gunOf(unit)
  if (!gun) return 'stuck'
  const inSight = distance(chest(unit.position), chest(feet)) < gun.range * 0.8 && hasLineOfSight(world.city, chest(unit.position), chest(feet))
  if (!inSight) return travel(world, unit, feet, 1)
  fireAt(world, unit, feet)
  return 'there'
}

/** One shot at someone standing here, if the gun is ready. Research makes only the team's Drones hit harder. */
export function fireAt(world: World, unit: Unit, feet: Vec3): void {
  const gun = gunOf(unit)
  if (!gun || world.tick < unit.worksAt) return
  const { damage, range, shotsPerSecond } = gun
  const from = chest(unit.position)
  unit.worksAt = world.tick + seconds(1 / shotsPerSecond)
  const side = unit.crew === null ? 'team' : 'stranded'
  shoot(world, { side, self: { kind: 'entity', id: unit.id } }, from, towards(from, chest(feet)), range, damage * (side === 'team' ? boost(world, 'droneDamage') : 1))
  emit(world, { type: 'noise', at: from, loudness: 1, side })
}

// ---------- Getting about ----------

export type Progress = 'there' | 'going' | 'stuck'

/**
 * One step towards a place, finding a way round buildings. Call it every tick until it's within `near` metres.
 * Drones fly over the rooftops, and only come down to go indoors (city/flight.ts). They've arrived once they're
 * that close at their own hovering height, so a Repair Drone sent to the Truck stops above it.
 */
export function travel(world: World, unit: Unit, to: Vec3, near: number): Progress {
  const at = unit.position
  const { flies } = UNITS[unit.unit]
  const arrived = flies
    ? distance(at, vec(to.x, groundHeight(world.city, to.x, to.z) + UNIT_WORK.hoverHeight, to.z)) <= Math.max(near, 0.5)
    : Math.hypot(to.x - at.x, to.z - at.z) <= near
  if (arrived && hasLineOfSight(world.city, chest(at), chest(to))) {
    unit.route = null
    return 'there'
  }
  const { route } = unit
  const age = route ? world.tick - route.madeAt : Infinity
  const moved = !route || distance(route.to, to) > 1
  const finished = route?.points.length === 0
  // It got as close as it can, so trying again wouldn't help. If the Truck has pushed it away since, it would.
  if (finished && !moved && Math.hypot(route.end.x - at.x, route.end.z - at.z) < 1) return 'stuck'
  // Finding a route is slow, so a moving target gets a new one once a second, and any route is checked every five.
  if (((moved || finished) && age >= seconds(1)) || age >= seconds(5)) {
    const points = flies ? flightPath(world.city, at, to, SHAPES.robot, UNIT_WORK.hoverHeight) : findPath(world.city, at, to, SHAPES.robot)
    if (!points) return 'stuck'
    unit.route = { to, points, end: points.at(-1)!, madeAt: world.tick }
  }
  if (flies) fly(world, unit)
  else follow(world, unit)
  return 'going'
}

function follow(world: World, unit: Unit): void {
  const next = unit.route?.points[0]
  if (!next) return
  const ground = groundBelow(world, unit)
  const [dx, dz] = [next.x - ground.x, next.z - ground.z]
  const away = Math.hypot(dx, dz)
  const part = Math.min(1, (speedOf(world, unit) * TICK) / (away || 1))
  unit.position = moveBody(world.city, ground, vec(dx * part, -0.1, dz * part), SHAPES.robot).position
  if (Math.hypot(next.x - unit.position.x, next.z - unit.position.z) < 0.3) unit.route!.points.shift()
}

/** Straight at the next point, up, down or across. The route already keeps every leg clear of walls and roofs. */
function fly(world: World, unit: Unit): void {
  const next = unit.route?.points[0]
  if (!next) return
  const at = unit.position
  const away = distance(at, next)
  const part = Math.min(1, (speedOf(world, unit) * TICK) / (away || 1))
  unit.position = vec(at.x + (next.x - at.x) * part, at.y + (next.y - at.y) * part, at.z + (next.z - at.z) * part)
  if (distance(unit.position, next) < 0.3) unit.route!.points.shift()
}

const speedOf = (world: World, unit: Unit): number => UNITS[unit.unit].speed * (unit.crew === null ? boost(world, 'unitSpeed') : 1)

export const groundBelow = (world: World, { position: { x, z } }: Unit): Vec3 => vec(x, groundHeight(world.city, x, z), z)

const goToTruck = (world: World, unit: Unit): Progress => travel(world, unit, world.truck.position, truckShape(world).radius + 1.5)

// ---------- Damage and orders ----------

export const maxHealthOf = (world: World, unit: Unit): number => UNITS[unit.unit].hp * (unit.crew === null ? boost(world, 'unitHealth') : 1)

function mostDamagedNearTruck(world: World): Unit | null {
  let worst: Unit | null = null
  for (const e of world.entities.values()) {
    if (e.kind !== 'unit' || e.crew !== null || e.hp >= maxHealthOf(world, e)) continue
    if (distance(e.position, world.truck.position) > truckShape(world).radius + UNIT_WORK.repairDrone.unitsWithin) continue
    if (!worst || e.hp / maxHealthOf(world, e) < worst.hp / maxHealthOf(world, worst)) worst = e
  }
  return worst
}

export function damageUnit(world: World, unit: Unit, amount: number): void {
  unit.hp -= amount
  if (unit.hp > 0) return
  dropOnGround(world, unit.carrying, groundBelow(world, unit))
  world.entities.delete(unit.id)
}

const canDo = ({ unit }: Unit, order: UnitOrder): boolean =>
  order.do === 'idle' || order.do === 'move' || (UNITS[unit].can as readonly string[]).includes(order.do)

/** You can only point Units at something the team can see. */
function whyNotOrder(world: World, order: UnitOrder): Rejection {
  const id = order.do === 'gather' ? order.wreckage : order.do === 'fetch' ? order.item : order.do === 'attack' ? order.target : null
  if (id === null) return null
  const it = world.knowledge.observedEntities.has(id) ? world.entities.get(id) : undefined
  if (!it) return "The team can't see that"
  if (order.do === 'gather') return it.kind === 'wreckage' ? null : "That isn't Wreckage"
  if (order.do === 'attack') return isHostile(it) ? null : "That isn't one of the Stranded"
  return it.kind === 'item' && it.contents.some((i) => isHaulable(i.item)) ? null : 'Robots only carry Salvage and Rocket Parts'
}

export const unitCommands: HandlersFor<'orderUnits' | 'orderTruck'> = {
  /** Units that can't do it are left alone, so you can select everything and order the Robots to gather. */
  orderUnits(world, _player, { units, order }) {
    const problem = whyNotOrder(world, order)
    if (problem !== null) return problem
    const able = units.map((id) => world.entities.get(id)).filter((e): e is Unit => e?.kind === 'unit' && e.crew === null && canDo(e, order))
    if (able.length === 0) return 'None of those Units can do that'
    for (const unit of able) {
      unit.order = order
      unit.route = null
      unit.returning = false
    }
    return null
  },
  orderTruck(world, _player, { to }) {
    const route = to && findPath(world.city, world.truck.position, to, truckShape(world))
    if (to && !route) return "The Truck can't get there"
    world.truck.route = route
    return null
  },
}

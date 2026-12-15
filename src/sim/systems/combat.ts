// Shooting, explosions and turrets. Every shot goes through shoot(), and all damage through hit().

import { distance, seconds, TICK, vec, type EntityId, type Vec3 } from '../basics.ts'
import { hasLineOfSight } from '../city/index.ts'
import { boost } from '../boosts.ts'
import { BALANCE, TURRETS } from '../content/index.ts'
import { emit } from '../events.ts'
import { isHostile, newId, roll, sideOf, truckShape, workingModules, type Attacker, type Fighter, type Hostile, type Module, type Player, type Projectile, type Target, type World } from '../world.ts'
import { eyeOf, lookAlong, selfOf } from './aim.ts'
import { damageStranded, damageStructure, provoke } from './stranded.ts'
import { heldWeapon, startReload, weaponStats } from './gear.ts'
import { payFromTruck } from './items.ts'
import { damagePlayer } from './players.ts'
import { damageModule, damageTruck } from './repair.ts'
import { turretPosition } from './truck.ts'
import { damageUnit } from './units.ts'

// ---------- Firing ----------

/** Called every tick a player on foot holds the trigger. */
export function fireWeapon(world: World, player: Player): void {
  const look = eyeOf(world, player)
  if (look) fireGun(world, player, look, { side: 'team', self: selfOf(player) }, 0)
}

/**
 * Called every tick a player or one of the Stranded holds the trigger. An empty gun reloads itself, and a gun that
 * spins up only fires once the trigger has been held long enough. `wobble` is extra spread in degrees, for the Stranded.
 */
export function fireGun(world: World, fighter: Fighter, look: { eye: Vec3; direction: Vec3 }, by: Attacker, wobble: number): void {
  const gun = heldWeapon(fighter)
  const stats = gun && weaponStats(gun) // upgrades already counted in
  if (!stats || fighter.reloading) return
  fighter.spin++
  if (fighter.spin < seconds(stats.spinUp) || world.tick < fighter.nextShotAt) return
  if (gun.loaded === 0) {
    startReload(world, fighter)
    return
  }
  gun.loaded--
  fighter.nextShotAt = world.tick + seconds(1 / stats.shotsPerSecond)
  // Aiming down the sights steadies a gun, except one fired from the hip.
  const spread = (fighter.input.aim && stats.aims ? stats.spread / 2 : stats.spread) + wobble
  for (let i = 0; i < stats.pellets; i++) {
    const direction = scatter(world, look.direction, spread)
    if (stats.splash > 0) launch(world, by, look.eye, direction, stats)
    else shoot(world, by, look.eye, direction, stats.range, stats.damage)
  }
  emit(world, { type: 'noise', at: look.eye, loudness: stats.noise, side: by.side })
}

/** Auto Turrets and Manned Turrets both feed themselves from any turret ammo in the Truck Inventory. */
export function fireTurret(world: World, turret: Module, direction: Vec3): boolean {
  if (turret.turret === 'none' || world.tick < turret.nextShotAt || !payFromTruck(world, { turretAmmo: 1 })) return false
  const { shotsPerSecond } = TURRETS[turret.turret]
  const damage = TURRETS[turret.turret].damage * boost(world, 'turretDamage')
  const range = turretRange(world, turret.turret)
  const eye = turretPosition(world, turret)
  turret.nextShotAt = world.tick + seconds(1 / shotsPerSecond)
  shoot(world, { side: 'team', self: { kind: 'module', id: turret.id } }, eye, direction, range, damage)
  emit(world, { type: 'noise', at: eye, loudness: 1, side: 'team' })
  return true
}

const turretRange = (world: World, kind: keyof typeof TURRETS): number => TURRETS[kind].range * boost(world, 'turretRange')

/** One bullet. It hits at once. */
export function shoot(world: World, by: Attacker, from: Vec3, direction: Vec3, range: number, damage: number): void {
  const { target, at } = lookAlong(world, from, direction, range, by.self, true)
  emit(world, { type: 'shot', from, to: at, side: by.side })
  if (target && canHurt(world, by, target)) hit(world, target, damage, by)
}

function launch(world: World, by: Attacker, from: Vec3, d: Vec3, stats: { range: number; damage: number; splash: number }): void {
  const id = newId<EntityId>(world)
  const speed = BALANCE.rocketSpeed
  world.entities.set(id, {
    kind: 'projectile', id, position: from, velocity: vec(d.x * speed, d.y * speed, d.z * speed),
    damage: stats.damage, splash: stats.splash, by, expiresAt: world.tick + seconds(stats.range / speed),
  })
}

/** Turns a direction by up to this many degrees, evenly spread over the circle it could land in. */
function scatter(world: World, d: Vec3, degrees: number): Vec3 {
  if (degrees === 0) return d
  const off = Math.tan((degrees * Math.PI) / 180) * Math.sqrt(roll(world))
  const turn = roll(world) * 2 * Math.PI
  const [right, up] = [Math.cos(turn) * off, Math.sin(turn) * off]
  const flat = Math.hypot(d.x, d.z)
  const [rx, rz] = flat > 1e-6 ? [d.z / flat, -d.x / flat] : [1, 0]
  return towards(vec(0, 0, 0), vec(
    d.x + rx * right + d.y * rz * up,
    d.y + (d.z * rx - d.x * rz) * up,
    d.z + rz * right - d.y * rx * up,
  ))
}

export function towards(from: Vec3, to: Vec3): Vec3 {
  const length = distance(from, to) || 1
  return vec((to.x - from.x) / length, (to.y - from.y) / length, (to.z - from.z) / length)
}

// ---------- Every tick ----------

export function tickCombat(world: World): void {
  for (const e of world.entities.values()) if (e.kind === 'projectile') fly(world, e)
  for (const turret of workingModules(world, 'turretMount')) {
    if (turret.turret !== 'auto' || world.tick < turret.nextShotAt) continue
    const eye = turretPosition(world, turret)
    const enemy = nearestHostile(world, eye, turretRange(world, 'auto'))
    if (enemy) fireTurret(world, turret, towards(eye, chest(enemy.position)))
  }
}

function fly(world: World, it: Projectile): void {
  const step = distance(vec(0, 0, 0), it.velocity) * TICK
  const d = towards(vec(0, 0, 0), it.velocity)
  const { at, hit: stopped } = lookAlong(world, it.position, d, step, it.by.self, true)
  if (stopped || world.tick >= it.expiresAt) {
    world.entities.delete(it.id)
    // Just short of the wall it hit, or that wall would shield everything from it.
    explode(world, it.by, vec(at.x - d.x * 0.1, at.y - d.y * 0.1, at.z - d.z * 0.1), it.splash, it.damage)
  } else it.position = at
}

export const chest = (feet: Vec3): Vec3 => vec(feet.x, feet.y + 1, feet.z)

/**
 * The nearest of the Stranded (a human, machine or Sentry) the team can see, with a clear shot from here. For Auto
 * Turrets and Combat Drones. They leave Barricades alone, and Stranded already Downed.
 */
export function nearestHostile(world: World, from: Vec3, range: number): Hostile | null {
  let nearest: Hostile | null = null
  let closest = range
  for (const e of world.entities.values()) {
    if (!isHostile(e) || e.kind === 'barricade' || (e.kind === 'stranded' && e.downed) || !world.knowledge.observedEntities.has(e.id)) continue
    const d = distance(from, chest(e.position))
    if (d < closest && hasLineOfSight(world.city, from, chest(e.position))) [nearest, closest] = [e, d]
  }
  return nearest
}

// ---------- Damage ----------

/** Each side's shots only hurt the other, unless friendlyFire is on (for the team only). */
function canHurt(world: World, by: Attacker, target: Target): boolean {
  const side = sideOf(world, target)
  return side === null || side !== by.side || (by.side === 'team' && BALANCE.friendlyFire)
}

/** All damage goes through here. Hurting anything of a Crew's provokes that Crew. */
export function hit(world: World, target: Target, damage: number, by: Attacker): void {
  if (target.kind === 'entity' && by.side === 'team') provoke(world, target.id, by.self)
  switch (target.kind) {
    case 'truck': return damageTruck(world, damage)
    case 'module': return damageModule(world, target.id, damage)
    case 'player': {
      const player = world.players.get(target.id)
      if (player) damagePlayer(world, player, damage)
      return
    }
    case 'entity': {
      const entity = world.entities.get(target.id)
      if (entity?.kind === 'stranded') damageStranded(world, entity, damage)
      if (entity?.kind === 'unit') damageUnit(world, entity, damage)
      if (entity?.kind === 'sentry' || entity?.kind === 'barricade') damageStructure(world, entity, damage)
    }
  }
}

/** Full damage in the middle, down to none at the edge. Walls protect you. The Truck's armor covers its Modules. */
export function explode(world: World, by: Attacker, at: Vec3, radius: number, damage: number): void {
  const caught: { target: Target; away: number }[] = []
  const consider = (target: Target, middle: Vec3, size: number) => {
    const away = Math.max(0, distance(at, middle) - size)
    if (away < radius && canHurt(world, by, target) && hasLineOfSight(world.city, at, middle)) caught.push({ target, away })
  }
  for (const e of world.entities.values())
    if (e.kind === 'unit' || isHostile(e)) consider({ kind: 'entity', id: e.id }, chest(e.position), e.kind === 'barricade' ? 1 : 0.5)
  for (const p of world.players.values()) {
    const look = eyeOf(world, p)
    if (look) consider({ kind: 'player', id: p.id }, look.eye, 0.5)
  }
  consider({ kind: 'truck' }, chest(world.truck.position), truckShape(world).radius)
  for (const { target, away } of caught) hit(world, target, damage * (1 - away / radius), by)
}

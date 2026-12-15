// What's on the line someone is looking or shooting along. Used for Pings and for every shot.

import { distance, vec, type Vec3 } from '../basics.ts'
import { raycast } from '../city/index.ts'
import { SHAPES } from '../content/index.ts'
import { findModule, truckShape, type Player, type Target, type World } from '../world.ts'
import { turretPosition } from './truck.ts'
import { shotIntoTruck } from './truck-back.ts'

export const EYE = 1.6 // how far above the feet the eyes are, for players and the Stranded
const ITEM = { radius: 0.5, height: 0.6 }
const WRECK = { radius: 1.2, height: 1.4 }

export const directionOf = (yaw: number, pitch: number): Vec3 =>
  vec(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))

/** Eye and direction for a player on foot or at a turret. Null if they can't look around. */
export function eyeOf(world: World, player: Player): { eye: Vec3; direction: Vec3 } | null {
  const { place, input: { yaw, pitch } } = player
  const direction = directionOf(yaw, pitch)
  if (place.at === 'foot') {
    const { x, y, z } = place.body.position
    return { eye: vec(x, y + EYE, z), direction }
  }
  const turret = place.at === 'turret' ? findModule(world, place.module) : undefined
  return turret ? { eye: turretPosition(world, turret), direction } : null
}

/** What a player is, as something that looks or shoots. At a turret, they're part of it. */
export const selfOf = (player: Player): Target =>
  player.place.at === 'turret' ? { kind: 'module', id: player.place.module } : { kind: 'player', id: player.id }

export type Look = { at: Vec3; target: Target | null; hit: boolean }

/**
 * The first thing on the line: something in the city, or a wall or the ground. Ignores whoever is looking.
 * Shots go over things lying on the ground, so `solidOnly` leaves those out.
 */
export function lookAlong(world: World, eye: Vec3, direction: Vec3, range: number, self: Target, solidOnly: boolean): Look {
  const along = (t: number) => vec(eye.x + direction.x * t, eye.y + direction.y * t, eye.z + direction.z * t)
  const wall = raycast(world.city, eye, along(range))
  let nearest = wall ? distance(wall, eye) : range
  let target: Target | null = null

  const consider = (feet: Vec3, { radius, height }: { radius: number; height: number }, it: Target) => {
    const t = meets(eye, direction, feet, radius, height)
    if (t !== null && t < nearest) [nearest, target] = [t, it]
  }
  for (const e of world.entities.values()) {
    if (e.kind === 'projectile' || e.kind === 'falling' || (self.kind === 'entity' && self.id === e.id)) continue
    if (solidOnly && (e.kind === 'item' || e.kind === 'corpse')) continue
    const shape = e.kind === 'stranded' ? (e.downed ? SHAPES.downed : SHAPES.stranded)
      : e.kind === 'unit' ? SHAPES.robot
      : e.kind === 'sentry' ? SHAPES.sentry
      : e.kind === 'barricade' ? SHAPES.barricade
      : e.kind === 'wreckage' ? WRECK : ITEM
    consider(e.position, shape, { kind: 'entity', id: e.id })
  }
  for (const p of world.players.values()) {
    if (self.kind === 'player' && self.id === p.id) continue
    if (p.place.at === 'foot') consider(p.place.body.position, SHAPES.player, { kind: 'player', id: p.id })
    if (p.place.at === 'turret' && !(self.kind === 'module' && self.id === p.place.module)) {
      const at = eyeOf(world, p)!.eye
      consider(vec(at.x, at.y - 0.5, at.z), { radius: SHAPES.player.radius, height: 1 }, { kind: 'player', id: p.id })
    }
  }
  // The Truck's real shape: solid Cab, sides, roof and Modules, but open where slots are empty and at the rear end.
  if (self.kind !== 'module' && self.kind !== 'truck') {
    const hit = shotIntoTruck(world, eye, direction, nearest)
    if (hit && hit.t < nearest) [nearest, target] = [hit.t, hit.target]
  }
  return { at: along(nearest), target, hit: wall !== null || target !== null }
}

/** How far along the line it meets an upright cylinder, or null. */
function meets(eye: Vec3, d: Vec3, feet: Vec3, radius: number, height: number): number | null {
  const [x, z] = [eye.x - feet.x, eye.z - feet.z]
  const a = d.x * d.x + d.z * d.z
  const b = x * d.x + z * d.z
  const c = x * x + z * z - radius * radius
  let [enter, leave] = [-Infinity, Infinity]
  if (a < 1e-9) { if (c > 0) return null } else {
    const root = b * b - a * c
    if (root < 0) return null
    ;[enter, leave] = [(-b - Math.sqrt(root)) / a, (-b + Math.sqrt(root)) / a]
  }
  if (d.y !== 0) {
    const [low, high] = [(feet.y - eye.y) / d.y, (feet.y + height - eye.y) / d.y]
    enter = Math.max(enter, Math.min(low, high))
    leave = Math.min(leave, Math.max(low, high))
  } else if (eye.y < feet.y || eye.y > feet.y + height) return null
  return enter <= leave && leave >= 0 ? Math.max(0, enter) : null
}

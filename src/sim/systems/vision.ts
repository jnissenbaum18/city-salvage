// What the team sees (ADR 0002). Everything that shows or hides something reads world.knowledge.
//
// Each friendly eye sees out to its Vision Radius, as far as walls allow. Aiming a gun with zoom also shows you things
// further away in the direction you're facing.

import { distance, vec, type Vec3 } from '../basics.ts'
import { hasLineOfSight, surfacesSeenFrom } from '../city/index.ts'
import { BALANCE, UNITS } from '../content/index.ts'
import { truckShape, type Player, type World } from '../world.ts'
import { eyeOf } from './aim.ts'
import { heldWeapon, suitStats, weaponStats } from './gear.ts'
import { boost } from '../boosts.ts'

const EVERY = 3 // ticks, so ten times a second
const ZOOMED_VIEW = Math.cos((12 * Math.PI) / 180) // how far to either side a scope shows

type Eye = { at: Vec3; radius: number; player: Player | null; scope: { direction: Vec3; radius: number } | null }

export function tickVision(world: World): void {
  if (world.tick % EVERY !== 1) return
  const { city, knowledge } = world
  knowledge.observedSurfaces = new Set()
  knowledge.observedEntities = new Set()
  knowledge.observedPlayers = new Set()
  for (const eye of eyesOf(world)) {
    for (const surface of surfacesSeenFrom(city, eye.at, eye.radius)) {
      knowledge.observedSurfaces.add(surface)
      knowledge.mapped.add(surface)
    }
    for (const e of world.entities.values())
      if (e.kind !== 'falling' && !knowledge.observedEntities.has(e.id) && sees(world, eye, e.position)) knowledge.observedEntities.add(e.id)
    for (const p of world.players.values())
      if (p !== eye.player && p.place.at === 'foot' && sees(world, eye, p.place.body.position)) knowledge.observedPlayers.add(p.id)
  }
}

function eyesOf(world: World): Eye[] {
  const { truck } = world
  const eyes: Eye[] = [{ at: above(truck.position, truckShape(world).height), radius: BALANCE.visionRadius.truck, player: null, scope: null }]
  for (const player of world.players.values()) {
    const look = eyeOf(world, player)
    if (!look) continue
    const gun = player.place.at === 'foot' && player.input.aim ? heldWeapon(player) : null
    const zoom = (gun && weaponStats(gun)?.zoom) ?? 1
    const radius = BALANCE.visionRadius.player * suitStats(player).visionTimes
    eyes.push({ at: look.eye, radius, player, scope: zoom > 1 ? { direction: look.direction, radius: radius * zoom } : null })
  }
  for (const e of world.entities.values())
    if (e.kind === 'unit' && e.crew === null) {
      const { visionRadius, flies } = UNITS[e.unit]
      eyes.push({ at: above(e.position, 1), radius: visionRadius * (flies ? boost(world, 'droneVision') : 1), player: null, scope: null })
    }
  return eyes
}

const above = ({ x, y, z }: Vec3, up: number): Vec3 => vec(x, y + up, z)

/** Seeing the top or the bottom of something is enough. */
function sees(world: World, { at, radius, scope }: Eye, feet: Vec3): boolean {
  const d = distance(at, feet)
  if (d > radius) {
    if (!scope || d > scope.radius) return false
    const inFront = ((feet.x - at.x) * scope.direction.x + (feet.y - at.y) * scope.direction.y + (feet.z - at.z) * scope.direction.z) / d
    if (inFront < ZOOMED_VIEW) return false
  }
  return hasLineOfSight(world.city, at, above(feet, 1.4)) || hasLineOfSight(world.city, at, above(feet, 0.4))
}

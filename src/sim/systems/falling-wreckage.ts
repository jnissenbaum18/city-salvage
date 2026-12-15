// Pieces of spaceships fall on the city at random times and places, all match long.
//
//   a random wait -> everyone sees it coming down, and where -> it lands -> Robots break it down, and
//                                                                           anyone can pick up what it scattered
//
// This is why a match can't run out of Salvage. Nothing is hurt when one lands.

import { seconds, vec, type EntityId, type Vec3 } from '../basics.ts'
import { findPath, fits, freeSpotNear, groundHeight, hasLineOfSight } from '../city/index.ts'
import { FALLING_WRECKAGE, FALLS, SHAPES, keysOf } from '../content/index.ts'
import { newId, roll, type FallingWreckage, type World } from '../world.ts'
import { addWreckage, dropLoot, pick } from './items.ts'

export function scheduleFall(world: World): void {
  world.nextFallAt = world.tick + seconds(FALLS.shortestWait + roll(world) * (FALLS.longestWait - FALLS.shortestWait))
}

export function tickFallingWreckage(world: World): void {
  for (const e of world.entities.values()) if (e.kind === 'falling' && world.tick >= e.landsAt) land(world, e)
  if (world.tick < world.nextFallAt) return
  scheduleFall(world)
  const position = landingSpot(world)
  if (!position) return
  const id = newId<EntityId>(world)
  const wreck = pick(world, keysOf(FALLING_WRECKAGE), (w) => FALLING_WRECKAGE[w].chance)
  world.entities.set(id, { kind: 'falling', id, position, wreck, landsAt: world.tick + seconds(FALLS.visibleFor) })
}

function land(world: World, { id, wreck, position }: FallingWreckage): void {
  world.entities.delete(id)
  const { holds, scatters } = FALLING_WRECKAGE[wreck]
  addWreckage(world, wreck, holds, position)
  scatters.forEach((rarity, i) => dropLoot(world, rarity, freeSpotNear(world.city, position, 3, SHAPES.player, i * 4)))
}

/** Somewhere random in the open that Robots can get to, away from the Truck. */
function landingSpot(world: World): Vec3 | null {
  const { city, truck } = world
  for (let tries = 0; tries < 100; tries++) {
    const [x, z] = [(roll(world) * 2 - 1) * city.half, (roll(world) * 2 - 1) * city.half]
    const spot = vec(x, groundHeight(city, x, z), z)
    if (Math.hypot(x - truck.position.x, z - truck.position.z) < FALLS.clearOfTruck || !fits(city, spot, SHAPES.fallingWreckage)) continue
    const roofless = hasLineOfSight(city, vec(x, spot.y + 100, z), vec(x, spot.y + 1, z))
    if (roofless && findPath(city, city.truckStart, spot, SHAPES.robot)) return spot
  }
  return null
}

// Routes for Drones. They cross the city above the rooftops, and only come down low to go indoors through a doorway.

import { vec, type Vec3 } from '../basics.ts'
import { boxesNear, groundHeight, overlap, type Shape } from './geometry.ts'
import { findPath } from './paths.ts'
import type { City } from './plan.ts'

const CLEARANCE = 2 // how far above the tallest roof Drones cross the city, metres
const SIDE_ROOM = 0.3 // spare room either side when climbing or coming down

const cruising = new WeakMap<City, number>()

/** The height Drones cross the city at: clear of every roof. */
export function cruiseHeight(city: City): number {
  let height = cruising.get(city)
  if (height === undefined) {
    height = city.boxes.reduce((top, box) => Math.max(top, box.max.y), city.highestGround) + CLEARANCE
    cruising.set(city, height)
  }
  return height
}

/** Nothing overhead: no roof, and no wall close enough to clip while going straight up or down. */
export function openSky(city: City, { x, z }: Vec3, shape: Shape): boolean {
  const r = shape.radius + SIDE_ROOM
  for (const box of boxesNear(city, x, z, r)) if (overlap(box, x, z, r) > 0) return false
  return true
}

/** The closest spot within 100 m with nothing overhead, or null. */
function nearestOpenSky(city: City, at: Vec3, shape: Shape): Vec3 | null {
  for (let out = 0; out <= 100; out += 2)
    for (let i = 0; i < (out === 0 ? 1 : 32); i++) {
      const turn = (i * Math.PI) / 16
      const [x, z] = [at.x + Math.cos(turn) * out, at.z + Math.sin(turn) * out]
      if (Math.max(Math.abs(x), Math.abs(z)) > city.half - shape.radius) continue
      const spot = vec(x, groundHeight(city, x, z), z)
      if (openSky(city, spot, shape)) return spot
    }
  return null
}

/**
 * Points to fly to in turn, each at the height to be there. Every leg is a straight line that hits nothing.
 * Out in the open, it's up, across and down. Indoors, it flies low along the ground route as far as the nearest open sky.
 * Null if there's no way in.
 */
export function flightPath(city: City, from: Vec3, to: Vec3, shape: Shape, hover: number): Vec3[] | null {
  const low = (p: Vec3): Vec3 => vec(p.x, groundHeight(city, p.x, p.z) + hover, p.z)
  const high = (p: Vec3): Vec3 => vec(p.x, cruiseHeight(city), p.z)
  // Already up there, perhaps over a roof: no need to find a way out first.
  const aloft = from.y > cruiseHeight(city) - 1
  if ((aloft || openSky(city, from, shape)) && openSky(city, to, shape)) return [high(from), high(to), low(to)]

  // From up there, the way in starts at the nearest open sky, not the floor under it.
  const start = aloft ? nearestOpenSky(city, from, shape) : from
  const path = start && findPath(city, start, to, shape)
  if (!path) return null
  const spots = [start!, ...path]
  // The last open sky before the target, where it comes down. Then the first after setting off, where it goes up.
  const down = spots.findLastIndex((p, i) => (aloft || i > 0) && openSky(city, p, shape))
  if (aloft) return down === -1 ? null : [high(from), high(spots[down]!), ...spots.slice(down).map(low)]
  const up = spots.findIndex((p) => openSky(city, p, shape))
  // Never under open sky, or only once: there's no rooftop to cross, so stay low.
  if (up === -1 || up >= down) return path.map(low)
  return [...spots.slice(1, up + 1).map(low), high(spots[up]!), high(spots[down]!), ...spots.slice(down).map(low)]
}

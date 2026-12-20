// Every question the rest of the game can ask about the city's shape. Nothing else does geometry against it.

export { buildCity } from './build.ts'
export { fits, freeSpotNear, groundHeight, hasLineOfSight, moveBody, raycast, surfacesSeenFrom, type Shape } from './geometry.ts'
export { findPath } from './paths.ts'
export { cruiseHeight, flightPath, openSky } from './flight.ts'
export type { City, CityPlan, Surface } from './plan.ts'

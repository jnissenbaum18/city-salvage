// The shape of a map file, and the City that gets built from it.

import type { SurfaceId, Vec3 } from '../basics.ts'
import type { CrewKind, LootSpot } from '../content/index.ts'

export type Side = 'north' | 'south' | 'east' | 'west'
export type Spot = { x: number; z: number }

export type BuildingPlan = Spot & {
  width: number // west to east
  depth: number // south to north
  height: number
  rooms: 1 | 2
  doors: Side[]
  inside: (LootSpot | 'rocketPart')[] // up to four, one per corner
}

export type CityPlan = {
  size: number
  truckStart: Spot
  hills: (Spot & { radius: number; height: number })[]
  buildings: BuildingPlan[]
  streetLoot: Spot[]
  wreckage: Spot[]
  /** Where a Stranded Crew lost its Truck, and which kind of Crew lives there now. */
  crashSites: (Spot & { crew: CrewKind })[]
}

/** Everything solid is one of these or the ground. */
export type Box = { min: Vec3; max: Vec3 }

/** A piece of wall, roof or ground that's Mapped and Observed as one (ADR 0002). */
export type Surface = { id: SurfaceId; kind: 'ground' | 'wall' | 'roof'; centre: Vec3; normal: Vec3; width: number; height: number }

/** Built once and never changed. Clients build the same one from the same plan, so it's never sent. */
export type City = {
  plan: CityPlan
  half: number // the city runs from -half to half
  /** Ground height every GROUND_STEP metres. */
  heights: Float64Array
  highestGround: number
  boxes: Box[]
  surfaces: Surface[]
  /** Which boxes and surfaces are near each CELL-sized square, so nothing has to check the whole city. */
  boxesIn: Box[][]
  surfacesIn: Surface[][]
  truckStart: Vec3
  lootSpots: { at: Vec3; spot: LootSpot }[]
  rocketPartSpots: Vec3[]
  wreckageSpots: Vec3[]
  /** Filled in by paths.ts the first time something of each size needs a path. */
  walkable: Map<number, Uint8Array>
}

export const GROUND_STEP = 2
export const CELL = 8

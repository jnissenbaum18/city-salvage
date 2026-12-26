// What each kind of thing is. Rules look stats up here by kind, so a new one is a line here and not an edit to every rule.
// Speeds are pixels a second, sight is a radius in pixels that nothing blocks, and a building's size is in tiles.

type Common = { name: string; sight: number }

/** Something that walks. */
export type BodyStats = Common & {
  shape: 'body'
  role: 'champion'
  speed: number
  /** No wider than a tile, so that every tile centre is safe to stand on. */
  radius: number
}

/** Something that stands on whole tiles. */
export type BuildingStats = Common & { shape: 'building'; size: number }

export const BODIES = {
  champion: { shape: 'body', role: 'champion', name: 'Champion', speed: 128, radius: 13, sight: 330 },
} as const satisfies Record<string, BodyStats>

export const BUILDINGS = {
  core: { shape: 'building', name: 'Core', size: 4, sight: 420 },
} as const satisfies Record<string, BuildingStats>

export type BodyKind = keyof typeof BODIES
export type BuildingKind = keyof typeof BUILDINGS
export type Kind = BodyKind | BuildingKind

const KINDS: Record<Kind, BodyStats | BuildingStats> = { ...BODIES, ...BUILDINGS }

export const kindOf = (kind: Kind): BodyStats | BuildingStats => KINDS[kind]
export const bodyOf = (kind: BodyKind): BodyStats => BODIES[kind]
export const buildingOf = (kind: BuildingKind): BuildingStats => BUILDINGS[kind]

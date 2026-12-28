// What each kind of thing is. Rules look stats up here by kind, so a new one is a line here and not an edit to every rule.
//
//   speed     pixels a second
//   sight     a radius in pixels that nothing blocks
//   reach     how far it hits: from a body's centre, or a building's, to the edge of what it hits
//   cooldown  seconds between hits
//   splash    others this near the target take part of the hit
//   against   damage times this, by the kind being hit
//   size      a building's, in tiles
//   value     what killing it is worth, before the rewards' multipliers

export type Attack = {
  damage: number
  cooldown: number
  reach: number
  splash?: number
  /** Damage times this against any building. */
  againstBuildings?: number
  against?: Readonly<Record<string, number>>
}

type Common = { name: string; health: number; sight: number; value: number; attack?: Attack }

/** Something that walks. */
export type BodyStats = Common & {
  shape: 'body'
  role: 'champion' | 'army' | 'monster'
  speed: number
  /** No wider than a tile, so that every tile centre is safe to stand on. */
  radius: number
}

/** Something that stands on whole tiles. */
export type BuildingStats = Common & {
  shape: 'building'
  size: number
  /** Added to the distance when bodies choose what to hit, so that higher is hit later. */
  priority: number
}

export const BODIES = {
  champion: {
    shape: 'body', role: 'champion', name: 'Champion', health: 620, speed: 128, radius: 13, sight: 330, value: 150,
    attack: { damage: 24, cooldown: 0.8, reach: 125, againstBuildings: 0.7 },
  },
  grunt: {
    shape: 'body', role: 'army', name: 'Grunt', health: 105, speed: 92, radius: 9, sight: 230, value: 35,
    attack: { damage: 8, cooldown: 0.9, reach: 64.5, againstBuildings: 0.6 },
  },
  beast: {
    shape: 'body', role: 'monster', name: 'Beast', health: 120, speed: 95, radius: 10, sight: 150, value: 44,
    attack: { damage: 8, cooldown: 1, reach: 35 },
  },
  brute: {
    shape: 'body', role: 'monster', name: 'Brute', health: 480, speed: 76, radius: 16, sight: 150, value: 120,
    attack: { damage: 20, cooldown: 1.3, reach: 42 },
  },
} as const satisfies Record<string, BodyStats>

export const BUILDINGS = {
  core: {
    shape: 'building', name: 'Core', health: 3200, size: 4, sight: 420, priority: 60, value: 0,
    attack: { damage: 34, cooldown: 0.8, reach: 306 },
  },
  tower: {
    shape: 'building', name: 'Tower', health: 620, size: 2, sight: 280, priority: 60, value: 110,
    attack: { damage: 20, cooldown: 0.8, reach: 263, splash: 30, against: { champion: 0.85 } },
  },
} as const satisfies Record<string, BuildingStats>

export type BodyKind = keyof typeof BODIES
export type BuildingKind = keyof typeof BUILDINGS
export type Kind = BodyKind | BuildingKind

const KINDS: Record<Kind, BodyStats | BuildingStats> = { ...BODIES, ...BUILDINGS }

export const kindOf = (kind: Kind): BodyStats | BuildingStats => KINDS[kind]
export const bodyOf = (kind: BodyKind): BodyStats => BODIES[kind]
export const buildingOf = (kind: BuildingKind): BuildingStats => BUILDINGS[kind]

// What each Team can see: a radius round everything it has, which nothing blocks (HANDOFF.md, "Fog of war").
// A tile is seen when its centre is inside a radius.

import { TEAMS, type Point } from '../basics.ts'
import { MAP } from '../content/map.ts'
import { BUILDINGS, UNITS } from '../content/units.ts'
import { inMap, tileIndex } from '../map/terrain.ts'
import type { Entity, Team, World } from '../world.ts'

export const sightOf = (entity: Entity): number => (entity.kind === 'core' ? BUILDINGS.core.sight : UNITS.champion.sight)

export function tickVision(world: World): void {
  for (const team of TEAMS) world.teams[team].visible.fill(0)
  for (const entity of world.entities.values()) lightUp(world.teams[entity.team], entity, sightOf(entity))
}

function lightUp(team: Team, at: Point, radius: number): void {
  const size = MAP.tile
  const right = Math.min(MAP.width - 1, Math.floor((at.x + radius) / size))
  const bottom = Math.min(MAP.height - 1, Math.floor((at.y + radius) / size))
  for (let y = Math.max(0, Math.floor((at.y - radius) / size)); y <= bottom; y++) {
    for (let x = Math.max(0, Math.floor((at.x - radius) / size)); x <= right; x++) {
      const dx = (x + 0.5) * size - at.x
      const dy = (y + 0.5) * size - at.y
      if (dx * dx + dy * dy >= radius * radius) continue
      const tile = tileIndex(x, y)
      team.visible[tile] = 1
      team.explored[tile] = 1
    }
  }
}

/**
 * A building is seen when any tile of it is. A body is seen when a tile it's standing on is: on the line between
 * two tiles, that's both, or the Teams would see each other's things from different distances.
 */
export function canSee(team: Team, entity: Entity): boolean {
  const size = MAP.tile
  const half = entity.kind === 'core' ? (BUILDINGS.core.size * size) / 2 : 0
  const left = half ? (entity.x - half) / size : Math.ceil(entity.x / size) - 1
  const top = half ? (entity.y - half) / size : Math.ceil(entity.y / size) - 1
  const right = half ? (entity.x + half) / size - 1 : Math.floor(entity.x / size)
  const bottom = half ? (entity.y + half) / size - 1 : Math.floor(entity.y / size)
  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++)
      if (inMap(x, y) && team.visible[tileIndex(x, y)]) return true
  return false
}

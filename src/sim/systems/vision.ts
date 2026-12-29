// What each Team can see: a radius round everything it has, which nothing blocks (HANDOFF.md, "Fog of war").
// A tile is seen when its centre is inside a radius. And what each Team remembers of the other's buildings.

import { TEAMS, type Point } from '../basics.ts'
import { buildingOf, type BuildingKind, type Kind } from '../content/kinds.ts'
import type { Grid } from '../map/shape.ts'
import { inMap, tileIndex } from '../map/terrain.ts'
import { indexOf, tilesOf } from '../shared/tiles.ts'
import { footprint, refreshGround, remember, type Team, type World } from '../world.ts'
import { reroute } from './movement.ts'
import { isBuilt, lookOf, sightOf } from './stats.ts'

export function tickVision(world: World): void {
  for (const team of TEAMS) world.teams[team].visible.fill(0)
  for (const entity of world.entities.values())
    if (entity.team !== null) lightUp(world.map, world.teams[entity.team], entity, sightOf(world, entity))
  for (const team of TEAMS) updateMemory(world, world.teams[team])
}

function lightUp(grid: Grid, team: Team, at: Point, radius: number): void {
  const size = grid.tile
  const right = Math.min(grid.width - 1, Math.floor((at.x + radius) / size))
  const bottom = Math.min(grid.height - 1, Math.floor((at.y + radius) / size))
  for (let y = Math.max(0, Math.floor((at.y - radius) / size)); y <= bottom; y++) {
    for (let x = Math.max(0, Math.floor((at.x - radius) / size)); x <= right; x++) {
      const dx = (x + 0.5) * size - at.x
      const dy = (y + 0.5) * size - at.y
      if (dx * dx + dy * dy >= radius * radius) continue
      const tile = tileIndex(grid, x, y)
      team.visible[tile] = 1
      team.explored[tile] = 1
    }
  }
}

type Place = { x: number; y: number; shape: 'body' | 'building'; kind: Kind }

/**
 * A building is seen when any tile of it is. A body is seen when a tile it's standing on is: on the line between
 * two tiles, that's both, or the Teams would see each other's things from different distances.
 */
export function canSee(grid: Grid, team: Team, thing: Place): boolean {
  if (thing.shape === 'body') return canSeePoint(grid, team, thing)
  const size = grid.tile
  const half = (buildingOf(thing.kind as BuildingKind).size * size) / 2
  const left = (thing.x - half) / size
  const top = (thing.y - half) / size
  const right = (thing.x + half) / size - 1
  const bottom = (thing.y + half) / size - 1
  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++)
      if (inMap(grid, x, y) && team.visible[tileIndex(grid, x, y)]) return true
  return false
}

export function canSeePoint(grid: Grid, team: Team, { x, y }: Point): boolean {
  const right = Math.floor(x / grid.tile)
  const bottom = Math.floor(y / grid.tile)
  for (let ty = Math.ceil(y / grid.tile) - 1; ty <= bottom; ty++)
    for (let tx = Math.ceil(x / grid.tile) - 1; tx <= right; tx++)
      if (inMap(grid, tx, ty) && team.visible[tileIndex(grid, tx, ty)]) return true
  return false
}

/** A building stays remembered until the Team sees it gone. */
function updateMemory(world: World, team: Team): void {
  let learned = false
  let changed = false
  for (const entity of world.entities.values()) {
    if (entity.shape !== 'building' || entity.team === team.id) continue
    const known = team.remembered.get(entity.id)
    if (!canSee(world.map, team, entity)) continue
    const built = isBuilt(entity)
    if (known) {
      const { tier, marks } = lookOf(world, entity)
      if (known.dir === entity.dir && known.built === built && known.tier === tier && known.marks === marks) continue
    }
    remember(world, team, entity)
    if (!known || known.built !== built) learned = changed = true
  }
  for (const seen of team.remembered.values()) {
    if (world.entities.has(seen.id) || !canSee(world.map, team, seen)) continue
    team.remembered.delete(seen.id)
    changed = true
  }
  // Wreckage is there for its Team until it sees what's been built on it, or what it's sent would tell it
  for (const wreck of world.wrecks.values()) {
    if (wreck.team !== team.id) continue
    const covered = tilesOf(footprint(world.map, wreck)).some((tile) => {
      const index = indexOf(world.map, tile)
      return team.visible[index] === 1 && world.standing[index]
    })
    if (covered) world.wrecks.delete(wreck.id)
  }
  if (!changed) return
  refreshGround(world, team)
  if (learned) reroute(world, team.id)
}

// What each Team can see: a radius round everything it has, which only mountains block (`shared/sight.ts`).
// A tile is seen when its centre is inside a radius and no mountain is between. And what each Team has found on the ground, and remembers of the other's buildings.

import { TEAMS, type Point } from '../basics.ts'
import { buildingOf, type BuildingKind, type Kind } from '../content/kinds.ts'
import type { Grid } from '../map/shape.ts'
import { inMap, tileIndex } from '../map/terrain.ts'
import { isBarrier, isNode, mapWith } from '../shared/land.ts'
import { indexOf, tilesOf } from '../shared/tiles.ts'
import { explore, findLand, footprint, refreshGround, remember, type Team, type World } from '../world.ts'
import { flagsSee, noticeFlags } from './flags.ts'
import { noticeFinds } from './finds.ts'
import { goOn, reroute } from './movement.ts'
import { noticeRelics } from './relics.ts'
import { isBuilt, lookOf, sightOf } from './stats.ts'

export function tickVision(world: World): void {
  for (const team of TEAMS) world.teams[team].visible.fill(0)
  for (const entity of world.entities.values())
    if (entity.team !== null) explore(world.map, world.teams[entity.team], entity, sightOf(world, entity), true)
  flagsSee(world)
  for (const team of TEAMS) updateMemory(world, world.teams[team])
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
  noticeRelics(world, team)
  noticeFinds(world, team)
  noticeFlags(world, team)
  // all of it is in the way but a Camp, which is only a place
  let learned = findLand(world, team).some(({ is }) => isBarrier(is) || isNode(is))
  let changed = learned
  let opened = false
  const thorns = thornsSeen(world, team)
  if (thorns !== team.thorns) {
    changed = true
    learned ||= thorns.some((tile) => !team.thorns.includes(tile))
    opened = team.thorns.some((tile) => !thorns.includes(tile))
    team.thorns = thorns
    team.map = mapWith(world.map, team.id, team.land, thorns)
  }
  for (const entity of world.entities.values()) {
    if (entity.shape !== 'building' || entity.team === team.id) continue
    const known = team.remembered.get(entity.id)
    if (!canSee(world.map, team, entity)) continue
    const built = isBuilt(entity)
    if (known) {
      const { tier, marks } = lookOf(world, entity)
      if (known.dir === entity.dir && known.set === entity.set && known.built === built && known.tier === tier && known.marks === marks) continue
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
  if (opened) goOn(world, team.id)
}

/** Where it knows of thorns by now: what it last saw of each tile. The same list if nothing changed. */
function thornsSeen(world: World, { visible, thorns }: Team): readonly number[] {
  const standing = world.gates.flatMap(({ tiles }) => tiles)
  const more = standing.filter((tile) => visible[tile] && !thorns.includes(tile))
  const left = thorns.filter((tile) => !visible[tile] || standing.includes(tile))
  return more.length === 0 && left.length === thorns.length ? thorns : [...left, ...more].sort((a, b) => a - b)
}

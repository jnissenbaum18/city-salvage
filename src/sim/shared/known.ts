// A View, arranged for asking about the map. The browser and the computer players both use it, and it knows nothing a View doesn't.

import type { EntityId, PlayerId, Point, TeamId } from '../basics.ts'
import { buildingOf, kindOf, type BuildingKind, type Product } from '../content/kinds.ts'
import type { GameMap } from '../map/types.ts'
import type { PublicPlayer, Seen, View } from '../view.ts'
import { mapWith } from './land.ts'
import type { Site } from './placement.ts'
import { hasChampion } from './roles.ts'
import type { LineWorld } from './routes.ts'
import { createTerrain, type Terrain } from './standing.ts'
import { areaOf, indexOf, onGrid, tilesOf, type Dir, type Tile } from './tiles.ts'

export type KnownStanding = {
  id: EntityId
  kind: BuildingKind
  team: TeamId
  owner: PlayerId | null
  x: number
  y: number
  first: Tile
  dir: Dir
  /** What it makes or collects. */
  set: Product | null
  built: boolean
  /** Null out of sight, where it's only remembered. */
  seen: Seen | null
}

export type Known = {
  view: View
  /** With what the Team has found on it so far. */
  map: GameMap
  me: PublicPlayer
  byId: ReadonlyMap<EntityId, Seen>
  buildings: readonly KnownStanding[]
  champion: Seen | null
  /** Yours, and `training` counts those on their way out of the Core. */
  builders: readonly Seen[]
  training: number
  /** Who does what's done by hand: your Champion, or an Engineer's Builders with Roles. */
  hands: readonly Seen[]
  explored(tile: number): boolean
  canSee(tile: number): boolean
  standingOn(tile: number): KnownStanding | null
  site(): Site
  lines(): LineWorld
  /** Where your Team can walk, as far as it knows. */
  ground(): Terrain
}

/** `start` is the map before anyone looked. Only its size and their own Core are read, whatever it holds. */
export function knownFrom(view: View, start: GameMap): Known {
  const map = mapWith(start, view.you.team, view.land, view.thorns)
  const explored = new Uint8Array(map.width * map.height)
  for (const tile of view.explored) explored[tile] = 1
  const visible = new Uint8Array(map.width * map.height)
  for (const tile of view.visible) visible[tile] = 1
  const byId = new Map<EntityId, Seen>()
  const buildings: KnownStanding[] = []
  const standing = new Map<number, KnownStanding>()

  const addBuilding = (thing: Omit<KnownStanding, 'first'>): void => {
    const area = areaOf(map, thing.kind, thing)
    const known = { ...thing, first: { x: area.x, y: area.y } }
    buildings.push(known)
    for (const tile of tilesOf(area)) if (onGrid(map, tile)) standing.set(indexOf(map, tile), known)
  }
  for (const { id, kind, team, x, y, dir, set = null, built } of view.remembered) addBuilding({ id, kind, team, owner: null, x, y, dir, set, built, seen: null })
  for (const seen of view.entities) {
    byId.set(seen.id, seen)
    if (kindOf(seen.kind).shape !== 'building') continue
    const { id, kind, team, owner, x, y } = seen
    addBuilding({ id, kind: kind as BuildingKind, team: team!, owner, x, y, dir: seen.dir ?? 0, set: seen.set ?? null, built: (seen.built ?? 1) >= 1, seen })
  }

  const me = view.players.find((player) => player.id === view.you.player)!
  const champion = (view.you.champion !== null && byId.get(view.you.champion)) || null
  const isBuilder = (kind: Seen['kind']): boolean => { const stats = kindOf(kind); return stats.shape === 'body' && stats.role === 'builder' }
  const builders = view.entities.filter((it) => it.owner === view.you.player && isBuilder(it.kind))
  const training = view.entities.flatMap((it) => it.inside?.jobs ?? []).filter((job) => job.by === view.you.player && isBuilder(job.kind)).length
  const hands = !hasChampion(me.role) ? builders : champion ? [champion] : []
  const standingOn = (tile: number): KnownStanding | null => standing.get(tile) ?? null
  let site: Site | null = null
  let ground: Terrain | null = null

  return {
    view,
    map,
    me,
    byId,
    buildings,
    champion,
    builders,
    training,
    hands,
    explored: (tile) => explored[tile] === 1,
    canSee: (tile) => visible[tile] === 1,
    standingOn,
    site() {
      if (site) return site
      const own = buildings.filter((it) => it.team === view.you.team)
      const core: Point | null = own.find((it) => it.kind === 'core') ?? null
      site = {
        map,
        team: view.you.team,
        player: view.you.player,
        picks: me.picks,
        role: me.role,
        teamLevel: view.teamLevels[view.you.team],
        core,
        collectors: own.filter((it) => it.kind === 'collector'),
        miniCores: own.filter((it) => it.kind === 'miniCore' && it.built),
        hands,
        explored: (tile) => explored[tile] === 1,
        canSee: (tile) => visible[tile] === 1,
        standingOn,
      }
      return site
    },
    lines: () => ({ map, team: view.you.team, standingOn }),
    ground() {
      const inTheWay = ({ kind, team, built }: KnownStanding): boolean => built && !buildingOf(kind).flat && !(buildingOf(kind).ownPass && team === view.you.team)
      return (ground ??= createTerrain(map, buildings.filter(inTheWay).map((it) => areaOf(map, it.kind, it))))
    },
  }
}


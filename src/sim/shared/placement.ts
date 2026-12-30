// Whether something may be built somewhere, asked of what one Team knows.
//
// Building needs sight of every tile. Then what the Team knows of those tiles is the truth, so the
// browser's preview and the server's answer are the same, and a refusal can't give away what's in the fog.

import { distance, type Area, type Point, type PlayerId, type TeamId } from '../basics.ts'
import { BUILDING_KINDS, buildingOf, type BuildingKind } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import { areaCentre } from '../map/shape.ts'
import type { GameMap, MapNode } from '../map/types.ts'
import type { Role } from './roles.ts'
import { whyLocked, type Picks } from './talents.ts'
import { centreOf, indexOf, onGrid, surveyOf, tilesOf, type Tile } from './tiles.ts'

export type Standing = { kind: BuildingKind; team: TeamId; owner: PlayerId | null }

/** What one Player knows that matters for building. */
export type Site = {
  /** As its Team knows it. */
  map: GameMap
  team: TeamId
  player: PlayerId
  picks: Picks
  role: Role | null
  teamLevel: number
  core: Point | null
  /** Its Team's finished Storages. */
  storages: readonly Point[]
  champion: Point | null
  explored(tile: number): boolean
  canSee(tile: number): boolean
  standingOn(tile: number): Standing | null
}

const NODE_NAMES: Readonly<Record<MapNode['kind'], string>> = { gold: 'a gold vein', rock: 'rock', forest: 'a forest', iron: 'iron', coal: 'coal' }

const withA = (name: string, starts = false): string => `${starts ? 'A' : 'a'}${/^[AEIOU]/.test(name) ? 'n' : ''} ${name}`

export type Circle = Point & { radius: number }

/** Where this Player may build this kind of thing. */
export function buildArea(site: Site, kind: BuildingKind): Circle[] {
  const { map, core, storages, champion, picks } = site
  const rules = TUNING.building
  const circles: Circle[] = []
  // what's carried goes anywhere its Champion is
  if (buildingOf(kind).item) return champion ? [{ x: champion.x, y: champion.y, radius: TUNING.inventory.setDown }] : []
  if (core) circles.push({ x: core.x, y: core.y, radius: rules.aroundCore[site.teamLevel - 1]! })
  for (const { x, y } of storages) circles.push({ x, y, radius: rules.aroundStorage })
  for (const node of map.nodes) if (node.contested) circles.push({ ...areaCentre(map, node), radius: rules.aroundContested })
  if (champion && picks.includes('forwardBase') && (rules.forwardKinds as readonly BuildingKind[]).includes(kind))
    circles.push({ x: champion.x, y: champion.y, radius: rules.forward })
  return circles
}

/** The things already standing that `kind` may take the place of. */
export function mayReplace(site: Site, kind: BuildingKind, old: Standing): boolean {
  if (old.team !== site.team || old.owner !== site.player || old.kind !== 'belt') return false
  const stats = buildingOf(kind)
  return stats.flat === true // a Belt turns, and the other flat pieces take its place
}

function besideNode(map: GameMap, area: Area, kind: string): boolean {
  const { node } = surveyOf(map)
  const around = { x: area.x - 1, y: area.y - 1, w: area.w + 2, h: area.h + 2 }
  return tilesOf(around).some((tile) => onGrid(map, tile) && node[indexOf(map, tile)] === kind)
}

/** Why not, or null. `first` is the first tile of its footprint. */
export function whyNotPlace(site: Site, kind: BuildingKind, first: Tile): string | null {
  const locked = whyLocked(site.picks, kind, site.role)
  if (locked) return locked
  const { map } = site
  const { size, name, on, beside, item } = buildingOf(kind)
  const area = { x: first.x, y: first.y, w: size, h: size }
  const tiles = tilesOf(area)
  if (!tiles.every((tile) => onGrid(map, tile))) return 'Off the map'

  const at = centreOf(map, kind, first)
  if (!buildArea(site, kind).some((circle) => distance(circle, at) <= circle.radius))
    return !item ? 'Too far from your base. Storage lets your Team build further out' : site.champion ? 'Too far from your Champion' : 'Your Champion is down'

  const survey = surveyOf(map)
  for (const tile of tiles) {
    const index = indexOf(map, tile)
    if (!site.explored(index)) return "Your Team hasn't been there yet"
    if (survey.rock[index]) return 'Rocks are in the way'
    const node = survey.node[index]
    if (on) {
      if (node !== on) return `${withA(name, true)} goes on ${NODE_NAMES[on]}`
    } else if (node) {
      if (node === 'forest') return 'Nothing can be built on a forest'
      return `Only ${withA(buildingOf(BUILDING_KINDS.find((it) => buildingOf(it).on === node)!).name)} goes on ${NODE_NAMES[node]}`
    }
    if (!site.canSee(index)) return "Your Team can't see there"
    const old = site.standingOn(index)
    if (old && !mayReplace(site, kind, old)) return `The ${buildingOf(old.kind).name} is in the way`
  }
  if (beside && !besideNode(map, area, beside)) return `A ${name} goes next to a ${beside}`
  return null
}

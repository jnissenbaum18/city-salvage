// Whether something may be built somewhere, asked of what one Team knows.
//
// Building needs sight of every tile. Then what the Team knows of those tiles is the truth, so the
// browser's preview and the server's answer are the same, and a refusal can't give away what's in the fog.

import { distance, type Area, type Point, type PlayerId, type TeamId } from '../basics.ts'
import { BUILDING_KINDS, buildingOf, type BuildingKind } from '../content/kinds.ts'
import { LORD } from '../content/lord.ts'
import { TUNING } from '../content/tuning.ts'
import { areaCentre } from '../map/shape.ts'
import type { Barrier, GameMap, MapNode } from '../map/types.ts'
import { hasChampion, type Role } from './roles.ts'
import { whyLocked, type Picks } from './talents.ts'
import { barrierAt, centreOf, indexOf, onGrid, surveyOf, tilesOf, type Tile } from './tiles.ts'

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
  /** Its Team's finished Mini-Cores. */
  miniCores: readonly Point[]
  /** Its Champion, or an Engineer's Builders with Roles: none while they're down. */
  hands: readonly Point[]
  explored(tile: number): boolean
  canSee(tile: number): boolean
  standingOn(tile: number): Standing | null
}

const NODE_NAMES: Readonly<Record<MapNode['kind'], string>> = { gold: 'a gold vein', rock: 'rock', forest: 'a forest', iron: 'iron', coal: 'coal' }

const IN_THE_WAY: Readonly<Record<Barrier, string>> = { rocks: 'Rocks are in the way', mountain: 'Nothing can be built on a mountain', river: 'Nothing can be built on a river', thorns: 'Thorns are in the way' }

const withA = (name: string, starts = false): string => `${starts ? 'A' : 'a'}${/^[AEIOU]/.test(name) ? 'n' : ''} ${name}`

/** Its den hides what's behind it, so that has to stay free too. */
export const inLair = (map: GameMap, { x, y }: Tile): boolean => map.lairs.some((it) => Math.max(Math.abs(it.x - x), Math.abs(it.y - y)) <= LORD.lairAcross >> 1)

/** Why nothing can be done by hand now. */
export const nobodyThere = (role: Role | null): string => (hasChampion(role) ? 'Your Champion is down' : 'You have no Builders. Train one at your Core')

export type Circle = Point & { radius: number }

/** Where this Player may build this kind of thing. */
export function buildArea(site: Site, kind: BuildingKind): Circle[] {
  const { map, core, miniCores, hands, picks } = site
  const rules = TUNING.building
  const circles: Circle[] = []
  // what's carried goes anywhere there's someone to set it down
  const round = (radius: number): Circle[] => hands.map(({ x, y }) => ({ x, y, radius }))
  if (buildingOf(kind).item) return round(TUNING.inventory.setDown)
  if (core) circles.push({ x: core.x, y: core.y, radius: rules.aroundCore[site.teamLevel - 1]! })
  for (const { x, y } of miniCores) circles.push({ x, y, radius: rules.aroundMiniCore })
  for (const node of map.nodes) if (node.contested) circles.push({ ...areaCentre(map, node), radius: rules.aroundContested })
  if (picks.includes('forwardBase') && (rules.forwardKinds as readonly BuildingKind[]).includes(kind)) circles.push(...round(rules.forward))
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
  const locked = whyLocked(site.picks, kind)
  if (locked) return locked
  const { map } = site
  const { size, name, on, beside, item } = buildingOf(kind)
  const area = { x: first.x, y: first.y, w: size, h: size }
  const tiles = tilesOf(area)
  if (!tiles.every((tile) => onGrid(map, tile))) return 'Off the map'

  const at = centreOf(map, kind, first)
  if (!buildArea(site, kind).some((circle) => distance(circle, at) <= circle.radius))
    return !item ? 'Too far from your base. A Mini-Core lets your Team build further out' : site.hands.length ? (hasChampion(site.role) ? 'Too far from your Champion' : 'Too far from your Builders') : nobodyThere(site.role)

  const survey = surveyOf(map)
  for (const tile of tiles) {
    const index = indexOf(map, tile)
    if (!site.explored(index)) return "Your Team hasn't been there yet"
    const barrier = barrierAt(survey, index)
    if (barrier) return IN_THE_WAY[barrier]
    if (inLair(map, tile)) return "Nothing can be built on a Lair"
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

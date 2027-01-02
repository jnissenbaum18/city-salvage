// Whether something may be built somewhere, asked of what one Team knows.
//
// Building needs sight of every tile. Then what the Team knows of those tiles is the truth, so the
// browser's preview and the server's answer are the same, and a refusal can't give away what's in the fog.

import { distance, type Area, type Point, type PlayerId, type TeamId } from '../basics.ts'
import { buildingOf, collectedFrom, patchOf, type BuildingKind, type Product } from '../content/kinds.ts'
import { LORD } from '../content/lord.ts'
import { TUNING } from '../content/tuning.ts'
import { areaCentre } from '../map/shape.ts'
import type { Barrier, GameMap, MapNode } from '../map/types.ts'
import { hasChampion, type Role } from './roles.ts'
import { whyLocked, whyNotMake, type Picks } from './talents.ts'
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
  /** Its Team's Collectors, by their first tile, and what they collect. */
  collectors: readonly { first: Tile; set: Product | null }[]
  /** Its Champion, or an Engineer's Builders with Roles: none while they're down. */
  hands: readonly Point[]
  explored(tile: number): boolean
  canSee(tile: number): boolean
  standingOn(tile: number): Standing | null
}

const NODE_NAMES: Readonly<Record<MapNode['kind'], string>> = { gold: 'a gold vein', rock: 'rock', forest: 'a forest', iron: 'iron', coal: 'coal' }

const IN_THE_WAY: Readonly<Record<Barrier, string>> = { rocks: 'Rocks are in the way', mountain: 'Nothing can be built on a mountain', river: 'Nothing can be built on a river', thorns: 'Thorns are in the way' }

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

/** Tiles between two areas, whichever way is further. */
const tilesApart = (a: Area, b: Area): number => Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h, 0)

const collectorAt = ({ x, y }: Tile): Area => ({ x, y, w: buildingOf('collector').size, h: buildingOf('collector').size })

export const inReach = (first: Tile, node: Area): boolean => tilesApart(collectorAt(first), node) <= TUNING.factory.reach

/** How many of a Team's Collectors a patch has work for: as many as would fit on it. */
export const collectorsFor = ({ w, h }: Area): number => {
  const { size } = buildingOf('collector')
  return Math.max(1, Math.floor(w / size) * Math.floor(h / size))
}

/** Whether a Team's Collectors leave this patch room for one more. */
export const hasRoom = ({ collectors }: Pick<Site, 'collectors'>, node: MapNode): boolean =>
  collectors.filter((it) => it.set !== null && patchOf(it.set) === node.kind && inReach(it.first, node)).length < collectorsFor(node)

/** What a Collector could collect here, the nearest first. */
export function collectable(site: Site, first: Tile): Product[] {
  const near = site.map.nodes.filter((node) => inReach(first, node) && hasRoom(site, node) && !whyNotMake(site.picks, collectedFrom(node.kind)))
  const away = (node: MapNode): number => tilesApart(collectorAt(first), node)
  const order = Object.keys(NODE_NAMES)
  near.sort((a, b) => away(a) - away(b) || order.indexOf(a.kind) - order.indexOf(b.kind))
  return [...new Set(near.map((node) => collectedFrom(node.kind)))]
}

/** Why a Collector standing here can't collect this, or anything if it isn't said what. `site` is without the Collector itself. */
export function whyNotCollect(site: Site, first: Tile, set: Product | null): string | null {
  const locked = set && whyNotMake(site.picks, set)
  if (locked) return locked
  const near = site.map.nodes.filter((node) => inReach(first, node) && (!set || patchOf(set) === node.kind))
  const what = set ? NODE_NAMES[patchOf(set)!] : 'anything to collect'
  if (!near.length) return `Not within ${TUNING.factory.reach} tiles of ${what}`
  const room = near.filter((node) => hasRoom(site, node))
  if (!room.length) return 'That patch has all the Collectors it has work for'
  return set ? null : (collectable(site, first).length ? null : whyNotMake(site.picks, collectedFrom(room[0]!.kind)))
}

/** Why not, or null. `first` is the first tile of its footprint. */
export function whyNotPlace(site: Site, kind: BuildingKind, first: Tile, set: Product | null = null): string | null {
  const locked = whyLocked(site.picks, kind)
  if (locked) return locked
  const { map } = site
  const { size, item } = buildingOf(kind)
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
    if (node) return `Nothing can be built on ${NODE_NAMES[node]}. A Collector goes beside it`
    if (!site.canSee(index)) return "Your Team can't see there"
    const old = site.standingOn(index)
    if (old && !mayReplace(site, kind, old)) return `The ${buildingOf(old.kind).name} is in the way`
  }
  return kind === 'collector' ? whyNotCollect(site, first, set) : null
}

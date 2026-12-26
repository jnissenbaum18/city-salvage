// A map as public data. Both Teams are told all of it (HANDOFF.md, "Fog of war").

import type { Area, TeamId } from '../basics.ts'
import type { CampKind, NodeKind } from '../content/map.ts'

export type MapNode = Area & { kind: NodeKind; contested: boolean }
export type Camp = { x: number; y: number; kind: CampKind }

export type GameMap = {
  width: number
  height: number
  tile: number
  cores: (Area & { team: TeamId })[]
  nodes: MapNode[]
  rocks: Area[]
  /** Centre tiles. */
  camps: Camp[]
}

// A map. A Team is only told the parts it has explored (ADR 0010), and what it knows is a GameMap too: shared/land.ts puts it together.

import type { Area, TeamId } from '../basics.ts'
import type { CampKind, NodeKind } from '../content/map.ts'

export type MapNode = Area & { kind: NodeKind; contested: boolean }
export type Camp = { x: number; y: number; kind: CampKind }

/** What lies on one tile. `rocks` is rock in the way, which nobody can use, and a Camp is on its middle tile. */
export type Land = { tile: number; is: NodeKind | 'rocks' | CampKind; contested?: true }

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

// A map. A Team is only told the parts it has explored (ADR 0010), and what it knows is a GameMap too: shared/land.ts puts it together.

import type { Area, TeamId } from '../basics.ts'
import type { CampKind, NodeKind } from '../content/map.ts'

export type MapNode = Area & { kind: NodeKind; contested: boolean }
export type Camp = { x: number; y: number; kind: CampKind }

/** What's only in the way. `rocks` is loose rock, which a jump goes over: nothing gets over a mountain or a river but shots and sight. */
export type Barrier = 'rocks' | 'mountain' | 'river'

/** What lies on one tile. A Camp is on its middle tile. */
export type Land = { tile: number; is: NodeKind | Barrier | CampKind; contested?: true }

export type GameMap = {
  width: number
  height: number
  tile: number
  cores: (Area & { team: TeamId })[]
  nodes: MapNode[]
  rocks: Area[]
  /** Areas of any shape together, which touch each other. */
  mountains: Area[]
  rivers: Area[]
  /** Centre tiles. */
  camps: Camp[]
}

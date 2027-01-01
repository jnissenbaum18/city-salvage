// A map. A Team is only told the parts it has explored (ADR 0010), and what it knows is a GameMap too: shared/land.ts puts it together.

import type { Area, TeamId } from '../basics.ts'
import type { CampKind, NodeKind } from '../content/map.ts'

/** What a 3v3 is played on: `wild` has rivers, mountains and all that comes with them, and `open` is smaller and has none of it. */
export type MapKind = 'wild' | 'open'

type Tile = { x: number; y: number }
export type MapNode = Area & { kind: NodeKind; contested: boolean }
export type Camp = { x: number; y: number; kind: CampKind }

/**
 * What's only in the way. `rocks` is loose rock, which a jump goes over: nothing gets over a mountain or a river but shots and sight. `thorns`
 * shut a crossing until its guards are beaten: only monsters get through.
 */
export type Barrier = 'rocks' | 'mountain' | 'river' | 'thorns'
/** What's there all match. */
export type Lasting = Exclude<Barrier, 'thorns'>

/** What lies on one tile. A Camp is on its middle tile, and so is a Lair. */
export type Land = { tile: number; is: NodeKind | Lasting | CampKind | 'lair'; contested?: true }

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
  /** What's left of them, and a new list each time there's less. The generator makes none: a match puts them there (world.ts). */
  thorns: Area[]
  /** Centre tiles. */
  camps: Camp[]
  /** Where the monster lord's minions come out, one on each side: their middle tiles. None on a map without rivers and mountains. */
  lairs: Tile[]
}

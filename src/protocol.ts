// Every message between a browser and the server. All JSON over one WebSocket, which arrives in order.

import type { Changes } from './changes.ts'
import { listOf, maybe, number, object, oneOf, orNull, tagged, text, whole, type Check } from './checks.ts'
import type { EntityId, Point, TeamId } from './sim/basics.ts'
import { SLOTS, type Slot } from './sim/content/abilities.ts'
import type { CombatTest } from './sim/content/combat-test.ts'
import { TUNING } from './sim/content/tuning.ts'
import type { GameMap } from './sim/map/types.ts'
import type { Order } from './sim/orders.ts'
import type { View } from './sim/view.ts'
import type { LobbyState, SeatKind } from './lobby-state.ts'

export type ToServer =
  /** The browser keeps the token, to come back as the same person. */
  | { type: 'join'; room: string; token: string; name: string; team: TeamId | null }
  | { type: 'name'; name: string }
  /** Move yourself to an open seat. */
  | { type: 'sit'; team: TeamId; seat: number }
  /** Host only. */
  | { type: 'setSeat'; team: TeamId; seat: number; kind: SeatKind }
  /** Host only. */
  | { type: 'setTest'; test: CombatTest }
  /** Host only. After a match is over, it starts the next. */
  | { type: 'start' }
  /** Host only. */
  | { type: 'end' }
  | { type: 'order'; order: Order }

export type ToClient =
  | { type: 'joined'; you: number }
  /** Whenever anything about the room changes. */
  | { type: 'lobby'; lobby: LobbyState }
  /** The map is public, and sent once. */
  | { type: 'match'; map: GameMap }
  /** The whole View: at the start, and on coming back. */
  | { type: 'view'; view: View }
  | { type: 'changes'; changes: Changes }
  | { type: 'notice'; text: string }
  /** The connection closes after this, and shouldn't be retried. */
  | { type: 'refused'; reason: string }

const FURTHEST = 1e6
const MOST_UNITS = 300
const team = oneOf<TeamId>(0, 1)
const seat = whole(0, TUNING.maxTeamSize - 1)
// the server also checks it's on the map being played, whose size isn't known here
const point = object<Point>({ x: number(0, FURTHEST), y: number(0, FURTHEST) })
const id = whole(1, Number.MAX_SAFE_INTEGER) as Check<EntityId>
const units = maybe(listOf(id, MOST_UNITS))
const order = tagged<Order>({
  move: { to: point, units },
  attackMove: { to: point, units },
  attack: { target: id, units },
  stop: { units },
  cast: { slot: oneOf<Slot>(...SLOTS), to: point },
})

const toServer: Check<ToServer> = tagged<ToServer>({
  join: { room: text(32), token: text(64), name: text(24), team: orNull(team) },
  name: { name: text(24) },
  sit: { team, seat },
  setSeat: { team, seat, kind: oneOf<SeatKind>('open', 'ai', 'closed') },
  setTest: { test: oneOf<CombatTest>('off', 'dash', 'warCry') },
  start: {},
  end: {},
  order: { order },
})

/** Null for anything malformed. */
export function parseToServer(json: string): ToServer | null {
  try {
    return toServer(JSON.parse(json))
  } catch {
    return null
  }
}

// Every message between a browser and the server. All JSON over one WebSocket, which arrives in order.

import { DIFFICULTIES, type Difficulty } from './difficulty.ts'
import type { Changes } from './changes.ts'
import { devAct, type DevAct, type DevState } from './dev-messages.ts'
import { listOf, maybe, number, object, oneOf, orNull, tagged, text, whole, type Check } from './checks.ts'
import type { EntityId, PlayerId, Point, TeamId } from './sim/basics.ts'
import { SLOTS, type Slot } from './sim/content/abilities.ts'
import { FORMATION_KINDS, type FormationKind } from './sim/content/formations.ts'
import { HEROES, type HeroKind } from './sim/content/heroes.ts'
import { ITEMS, type Item } from './sim/content/items.ts'
import { GEAR_IDS, type GearButton, type GearId } from './sim/content/gear.ts'
import { BUILDABLE, CARRIED, TRAINABLE, type BodyKind, type BuildingKind , type Product, PRODUCTS } from './sim/content/kinds.ts'
import { SIGNALS, type SignalKind } from './sim/content/signals.ts'
import { BRANCHES, TALENT_IDS, type Branch, type TalentId } from './sim/content/talents.ts'
import { DIRS, type Dir, type Tile } from './sim/shared/tiles.ts'
import type { CombatTest } from './sim/content/combat-test.ts'
import { TUNING } from './sim/content/tuning.ts'
import type { GameMap, MapKind } from './sim/map/types.ts'
import { MOST_UPGRADES, UNIT_KINDS, type UnitKind } from './sim/content/upgrades.ts'
import type { Order } from './sim/orders.ts'
import { NEEDS, type Need, type Purpose } from './sim/shared/requests.ts'
import type { View } from './sim/view.ts'
import type { Sharing } from './sharing-state.ts'
import { GAMES, MAP_KINDS, SPEEDS, type GameKind, type LobbyState, type SeatKind, type Speed } from './lobby-state.ts'

export type ToServer =
  /** The browser keeps the token, to come back as the same person. */
  | {
      type: 'join'; room: string; token: string; name: string; team: TeamId | null
      /** From a link made for one person, whose browser forgot them because the game's address changed. Works once. */
      back?: string
    }
  | { type: 'name'; name: string }
  /** Who your Champion is, before a match. */
  | { type: 'hero'; hero: HeroKind }
  /** Move yourself to an open seat. */
  | { type: 'sit'; team: TeamId; seat: number }
  /** Host only. */
  | { type: 'setSeat'; team: TeamId; seat: number; kind: SeatKind }
  /** Host only. */
  | { type: 'setTest'; test: CombatTest }
  /** Host only. */
  | { type: 'setDifficulty'; difficulty: Difficulty }
  | { type: 'setMapKind'; mapKind: MapKind }
  /** Host only. Anyone doing anything, or 3v3 with Roles. */
  | { type: 'setGame'; game: GameKind }
  /** Host only. */
  | { type: 'setRoles'; roles: boolean }
  /** Anyone playing. */
  | { type: 'pause'; paused: boolean }
  /** Only with one person playing. */
  | { type: 'speed'; speed: Speed }
  /** Host only. For when AI plays that seat. */
  | { type: 'setLean'; team: TeamId; seat: number; lean: Branch | null }
  /** Host only. For when AI plays that seat. */
  | { type: 'setSeatHero'; team: TeamId; seat: number; hero: HeroKind | null }
  /** Host only. After a match is over, it starts the next. */
  | { type: 'start' }
  /** Host only. */
  | { type: 'end' }
  | { type: 'order'; order: Order }
  /** From anyone playing: dev mode (dev-messages.ts). */
  | { type: 'dev'; act: DevAct }
  /** Only from the computer running the game. Gets this room a public link, or ends it. */
  | { type: 'share'; on: boolean }

export type ToClient =
  | { type: 'joined'; you: number }
  /** Whenever anything about the room changes. */
  | { type: 'lobby'; lobby: LobbyState }
  /** The map as it's known before a Team has looked: how big it is, and their own Core. The rest comes in Views, as it's found. */
  | { type: 'match'; map: GameMap }
  /** The whole View: at the start, and on coming back. */
  | { type: 'view'; view: View }
  | { type: 'changes'; changes: Changes }
  /** Only to the computer running the game. */
  | { type: 'sharing'; sharing: Sharing }
  | { type: 'notice'; text: string }
  /** Only in dev mode: what's on, and for whoever asked, why not and where to look. */
  | { type: 'dev'; dev: DevState; why?: string; look?: Point }
  /** The connection closes after this, and shouldn't be retried. */
  | { type: 'refused'; reason: string }

const FURTHEST = 1e6
const MOST_UNITS = 300
/** A drag across the whole map and back, about. */
const LONGEST_LINE = 260
const MOST_TILES = 1000
const MOST_ASKED = 9999
const team = oneOf<TeamId>(0, 1)
const seat = whole(0, TUNING.maxTeamSize - 1)
// the server also checks it's on the map being played, whose size isn't known here
const point = object<Point>({ x: number(0, FURTHEST), y: number(0, FURTHEST) })
const id = whole(1, Number.MAX_SAFE_INTEGER) as Check<EntityId>
const units = maybe(listOf(id, MOST_UNITS))
const tile = object<Tile>({ x: whole(0, MOST_TILES), y: whole(0, MOST_TILES) })
const dir = oneOf<Dir>(...DIRS)
const building = oneOf<BuildingKind>(...BUILDABLE)
const product = oneOf<Product>(...PRODUCTS)
const gear = oneOf<GearId>(...GEAR_IDS)
const purpose = tagged<Purpose>({
  train: { kind: oneOf<BodyKind>(...TRAINABLE) },
  build: { kind: building },
  upgrade: { kind: oneOf<UnitKind>(...UNIT_KINDS), which: whole(0, MOST_UPGRADES - 1) },
  gear: { gear },
})
const order = tagged<Order>({
  move: { to: point, from: maybe(point), units },
  attackMove: { to: point, from: maybe(point), units },
  attack: { target: id, units },
  stop: { units },
  hold: { units },
  formation: { formation: maybe(oneOf<FormationKind>(...FORMATION_KINDS)), together: maybe(oneOf<boolean>(true, false)), units: listOf(id, MOST_UNITS) },
  cast: { slot: oneOf<Slot>(...SLOTS), to: point, units },
  build: { kind: building, first: tile, dir, set: maybe(product), units },
  set: { target: id, make: product },
  line: { kind: building, path: listOf(tile, LONGEST_LINE), turn: orNull(dir), units },
  remove: { target: id },
  repair: { targets: listOf(id, MOST_UNITS), units },
  clearWreck: { target: id },
  train: { kind: oneOf<BodyKind>(...TRAINABLE), at: maybe(id) },
  untrain: { from: id, job: whole(1, Number.MAX_SAFE_INTEGER) },
  rally: { to: point, at: maybe(id) },
  talent: { talent: oneOf<TalentId>(...TALENT_IDS) },
  upgrade: { kind: oneOf<UnitKind>(...UNIT_KINDS) },
  buyGear: { gear },
  sellGear: { gear },
  pressGear: { button: oneOf<GearButton>('jump'), to: point },
  gift: { player: whole(0, 2 * TUNING.maxTeamSize - 1) as Check<PlayerId>, gold: whole(1, 1e5) },
  work: { target: id, units },
  handIn: { target: id, units },
  trade: { target: id, item: oneOf<Item>(...ITEMS), count: whole(1, TUNING.inventory.holds), into: oneOf<boolean>(true, false), units },
  make: { kind: oneOf<BuildingKind>(...CARRIED), count: whole(1, TUNING.inventory.holds) },
  pickUp: { to: point, units },
  open: { target: id },
  recall: { flag: maybe(whole(0, MOST_TILES * MOST_TILES)) },
  comeBack: { at: maybe(id) },
  ask: { need: oneOf<Need>(...NEEDS), count: whole(1, MOST_ASKED), for: orNull(purpose) },
  askDefense: { to: point, at: maybe(id) },
  answer: { request: whole(1, Number.MAX_SAFE_INTEGER), can: oneOf<boolean>(true, false) },
  unask: { request: whole(1, Number.MAX_SAFE_INTEGER) },
  signal: { kind: oneOf<SignalKind>(...SIGNALS), to: point },
})

const toServer: Check<ToServer> = tagged<ToServer>({
  join: { room: text(32), token: text(64), name: text(24), team: orNull(team), back: maybe(text(64)) },
  name: { name: text(24) },
  hero: { hero: oneOf<HeroKind>(...HEROES) },
  sit: { team, seat },
  setSeat: { team, seat, kind: oneOf<SeatKind>('open', 'ai', 'closed') },
  setTest: { test: oneOf<CombatTest>('off', 'dash', 'warCry') },
  setDifficulty: { difficulty: oneOf<Difficulty>(...DIFFICULTIES) },
  setMapKind: { mapKind: oneOf<MapKind>(...MAP_KINDS) },
  setLean: { team, seat, lean: orNull(oneOf<Branch>(...BRANCHES)) },
  setSeatHero: { team, seat, hero: orNull(oneOf<HeroKind>(...HEROES)) },
  setGame: { game: oneOf<GameKind>(...GAMES) },
  setRoles: { roles: oneOf<boolean>(true, false) },
  pause: { paused: oneOf<boolean>(true, false) },
  speed: { speed: oneOf<Speed>(...SPEEDS) },
  start: {},
  end: {},
  order: { order },
  dev: { act: devAct },
  share: { on: oneOf<boolean>(true, false) },
})

/** Null for anything malformed. */
export function parseToServer(json: string): ToServer | null {
  try {
    return toServer(JSON.parse(json))
  } catch {
    return null
  }
}

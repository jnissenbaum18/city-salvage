// What the dev panel asks for, and what it's told. Anyone playing in a match may ask, and until somebody has, nothing is told.

import { listOf, number, object, oneOf, orNull, tagged, text, whole, type Check } from './checks.ts'
import type { Numbers } from './dev-numbers.ts'
import type { EntityId, PlayerId, Point, TeamId } from './sim/basics.ts'
import { FIND_HOLDS, type FindHolds } from './sim/content/finds.ts'
import { GEAR_IDS, type GearId } from './sim/content/gear.ts'
import { HEROES, type HeroKind } from './sim/content/heroes.ts'
import { RELIC_KINDS, type RelicKind } from './sim/content/relics.ts'
import { BODY_KINDS, BUILDING_KINDS, type Kind } from './sim/content/kinds.ts'
import { TUNING } from './sim/content/tuning.ts'
import { UNIT_KINDS, type UnitKind } from './sim/content/upgrades.ts'
import { DIRS, type Dir } from './sim/shared/tiles.ts'

/** Times the usual, on top of the match's own speed. */
export const DEV_SPEEDS = [0.25, 0.5, 1, 2, 4, 8] as const
export type DevSpeed = (typeof DEV_SPEEDS)[number]
export const SETUPS = ['armies', 'base', 'late'] as const
export type Setup = (typeof SETUPS)[number]
export const PRACTICE = ['champion', 'crowd', 'siege'] as const
export type PracticeTarget = (typeof PRACTICE)[number]
export const MOST_ADDED = 60
export type Treatment = 'heal' | 'hurt' | 'kill' | 'remove'

/** `who` is whom it's for: any Players, of either Team. */
export type DevAct =
  /** Units, monsters or a building, finished. Units are shared out between `who`. */
  | { type: 'add'; kind: Kind; who: PlayerId[]; to: Point; count: number; dir: Dir }
  /** Brings their Champions here, and back if they're down. */
  | { type: 'bring'; who: PlayerId[]; to: Point }
  | { type: 'hero'; who: PlayerId[]; hero: HeroKind }
  | { type: 'gold'; who: PlayerId[]; more: number }
  /** Fills their Teams' stores, or empties them. */
  | { type: 'goods'; who: PlayerId[]; full: boolean }
  | { type: 'points'; who: PlayerId[]; more: number }
  | { type: 'level'; who: PlayerId[]; level: number }
  | { type: 'teamLevel'; who: PlayerId[]; level: number }
  /** Every talent, both of each pair, or none and the points back. */
  | { type: 'talents'; who: PlayerId[]; all: boolean }
  /** With both of a pair, which of the two that ability is. */
  | { type: 'swap'; who: PlayerId[]; slot: 'w' | 'e' | 'r' }
  /** Gives one, in place of the last when they're full. With as many as they may have, it's taken away. */
  | { type: 'gear'; who: PlayerId[]; gear: GearId }
  /** Takes away the one in this place. Null is all of them. */
  | { type: 'dropGear'; who: PlayerId[]; at: number | null }
  /** Gives the next upgrade for a kind of Unit, or takes the last back. Null is every kind. */
  | { type: 'upgrade'; who: PlayerId[]; kind: UnitKind | null; take: boolean }
  /** Puts one on the ground, or the strong one into their Teams' Cores or out of them. */
  | { type: 'relic'; kind: RelicKind; to: Point }
  | { type: 'find'; holds: FindHolds; to: Point }
  /** The next one lands now. */
  | { type: 'bigFind' }
  | { type: 'coreRelic'; who: PlayerId[]; has: boolean }
  /** Every ability, and whatever Gear waits for, can be used at once: now, or all the time. */
  | { type: 'ready'; who: PlayerId[] }
  | { type: 'quick'; who: PlayerId[]; on: boolean }
  /** Gold and goods that never run out. What they had before comes back after. */
  | { type: 'free'; who: PlayerId[]; on: boolean }
  /** Something of the other Team's near your Champion, that stands still and never hits back. Null lets them all go. */
  | { type: 'practice'; target: PracticeTarget | null }
  | { type: 'clearMeter' }
  /** Whatever these are, whoever's. Hurting takes a quarter of their health and never kills. */
  | { type: 'picked'; how: Treatment; ids: EntityId[] }
  | { type: 'clear'; what: 'units' | 'monsters' }
  /** Their Units attack the nearest enemies. */
  | { type: 'attack'; who: PlayerId[] }
  | { type: 'wave' }
  | { type: 'bigMonster' }
  /** Only in the monster lord's match. */
  | { type: 'littleBoss' }
  | { type: 'sight'; all: boolean }
  | { type: 'freeze'; frozen: boolean }
  | { type: 'speed'; speed: DevSpeed }
  | { type: 'setup'; setup: Setup }
  /** Null puts one back. */
  | { type: 'numbers'; to: { path: string; value: number | null }[] }
  | { type: 'usualNumbers' }

/** What the panel shows as on. The rest is in a Player's View. */
export type DevState = {
  /** Who used it last and for what, which everyone in the match is told. */
  last: { by: string; what: string } | null
  /** What's being set up right now, while nothing else happens. */
  busy: string | null
  numbers: Numbers
  frozen: boolean
  speed: DevSpeed
  seesAll: TeamId[]
  quick: PlayerId[]
  free: PlayerId[]
  targets: number
  /** Yours alone: each second lately, and in all. */
  meter: { rate: Meter; total: Meter }
}

export const METER_SECONDS = 5
/** Damage by your Champion and by your Units, Towers and turrets, what your Champion took, and health it and your Units got back. */
export type Meter = { champion: number; units: number; taken: number; healed: number; unitsHealed: number }

/** What came of it: why not, and where to look. */
export type DevAnswer = { why: string | null; look?: Point }

const NOTHING: Meter = { champion: 0, units: 0, taken: 0, healed: 0, unitsHealed: 0 }
/** Before anybody has used it. */
export const UNUSED: DevState = {
  last: null, busy: null, numbers: {}, frozen: false, speed: 1, seesAll: [], quick: [], free: [], targets: 0, meter: { rate: NOTHING, total: NOTHING },
}

/** A match's way in for dev mode. */
export type Dev = {
  /** Null until somebody has used it. */
  state(player: PlayerId): DevState | null
  /** Something is being set up, which goes on while the match is paused too. */
  busy(): boolean
  act(by: PlayerId, act: DevAct): DevAnswer
}

const player = whole(0, 99) as Check<PlayerId>
const who = listOf(player, 10)
const point = object<Point>({ x: number(0, 1e6), y: number(0, 1e6) })
const yes = oneOf<boolean>(true, false)

const ACTS: Parameters<typeof tagged<DevAct>>[0] = {
  add: { kind: oneOf<Kind>(...BODY_KINDS, ...BUILDING_KINDS), who, to: point, count: whole(1, MOST_ADDED), dir: oneOf<Dir>(...DIRS) },
  bring: { who, to: point },
  hero: { who, hero: oneOf<HeroKind>(...HEROES) },
  gold: { who, more: whole(-1e6, 1e6) },
  goods: { who, full: yes },
  points: { who, more: whole(1, 50) },
  level: { who, level: whole(1, 50) },
  teamLevel: { who, level: whole(1, TUNING.xp.teamLevels.length + 1) },
  talents: { who, all: yes },
  swap: { who, slot: oneOf<'w' | 'e' | 'r'>('w', 'e', 'r') },
  gear: { who, gear: oneOf<GearId>(...GEAR_IDS) },
  dropGear: { who, at: orNull(whole(0, 20)) },
  upgrade: { who, kind: orNull(oneOf<UnitKind>(...UNIT_KINDS)), take: yes },
  relic: { kind: oneOf<RelicKind>(...RELIC_KINDS), to: point },
  find: { holds: oneOf<FindHolds>(...FIND_HOLDS), to: point },
  bigFind: {},
  coreRelic: { who, has: yes },
  ready: { who },
  quick: { who, on: yes },
  free: { who, on: yes },
  practice: { target: orNull(oneOf<PracticeTarget>(...PRACTICE)) },
  clearMeter: {},
  picked: { how: oneOf<Treatment>('heal', 'hurt', 'kill', 'remove'), ids: listOf(whole(1, Number.MAX_SAFE_INTEGER) as Check<EntityId>, 300) },
  clear: { what: oneOf<'units' | 'monsters'>('units', 'monsters') },
  attack: { who },
  wave: {},
  bigMonster: {},
  littleBoss: {},
  sight: { all: yes },
  freeze: { frozen: yes },
  speed: { speed: oneOf<DevSpeed>(...DEV_SPEEDS) },
  setup: { setup: oneOf<Setup>(...SETUPS) },
  numbers: { to: listOf(object<{ path: string; value: number | null }>({ path: text(80), value: orNull(number(-1e6, 1e6)) }), 100) },
  usualNumbers: {},
}
export const devAct: Check<DevAct> = tagged<DevAct>(ACTS)
export const DEV_ACTS = Object.keys(ACTS) as DevAct['type'][]

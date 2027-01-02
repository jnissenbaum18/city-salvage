// All the state of one match, as plain data. Anything a Team owns lives on that Team.

import { TEAMS, ticks, type Area, type EntityId, type PlayerId, type Point, type Side, type TeamId } from './basics.ts'
import { type AbilityKind, type Loadout, type MadeKind, type Slot } from './content/abilities.ts'
import { COMBAT_TEST, type CombatTest } from './content/combat-test.ts'
import { STARTING_FORMATION, type FormationKind } from './content/formations.ts'
import { abilitiesFor, HERO, type HeroKind } from './content/heroes.ts'
import { eachGood, type Counts, type Good, type Item } from './content/items.ts'
import { bodyOf, buildingOf, type BodyKind, type BuildingKind, type Kind, type Product } from './content/kinds.ts'
import type { CampKind } from './content/map.ts'
import type { GearId, GearWait, Held } from './content/gear.ts'
import { FINDS, type FindHolds } from './content/finds.ts'
import type { RelicKind } from './content/relics.ts'
import type { SignalKind } from './content/signals.ts'
import { FREE_WITH_ROLES, type TalentId } from './content/talents.ts'
import { TUNING } from './content/tuning.ts'
import { WAVES } from './content/waves.ts'
import { LORD } from './content/lord.ts'
import type { BossSpots } from './map/lord-places.ts'
import { surveyMap } from './map/generate.ts'
import { standingSpot } from './map/paths.ts'
import { areaCentre, createTerrain, tileCount, worldSize, type Terrain } from './map/terrain.ts'
import type { GameMap, Land, MapKind } from './map/types.ts'
import { createRandom } from './random.ts'
import { standInRows } from './shared/formation.ts'
import { easyFirst } from './shared/camps.ts'
import { areasOf, landOf, landTiles, mapWith, NO_THORNS, startOf } from './shared/land.ts'
import { priced, type Price } from './shared/prices.ts'
import type { Ask, Want } from './shared/requests.ts'
import { hasChampion, leadsUnits, type Role } from './shared/roles.ts'
import { sightFrom } from './shared/sight.ts'
import { startingUnits } from './shared/starting.ts'
import { areaOf, indexOf, onGrid, tilesOf, type Dir } from './shared/tiles.ts'
import type { Upgrades } from './shared/upgrades.ts'
import { hideFinds } from './systems/finds.ts'
import { hideRelics } from './systems/relics.ts'
import { isBuilt, lookOf, maxHealthOf, refreshHealth } from './systems/stats.ts'

type OnMap = {
  id: EntityId
  x: number
  y: number
  health: number
  maxHealth: number
  /** The tick it may next hit. */
  readyAt: number
  target: EntityId | null
  /** The tick it was last hit, and by what. */
  hitAt: number
  hitBy: EntityId | null
}

/** What a body was told to do. Only its owner is ever told. */
export type Task =
  /** In a row: how it stands there, and until when it goes back to its very place. */
  | { do: 'idle'; facing?: number; tidyUntil?: number }
  | { do: 'move'; to: Point; march?: number; facing?: number }
  /** `march` is who it was sent with: only they share a search when they set off again. `facing` is how it stands once there. */
  | { do: 'attackMove'; to: Point; march?: number; facing?: number }
  /** `march` as above, and `lag` is how much further it had to go than the first of them. */
  | { do: 'attack'; target: EntityId; march?: number; lag?: number }
  /** Keeps its place, and fights only what comes in reach. */
  | { do: 'hold' }
  /** A Champion building or repairing. A Builder has its `job`. */
  | { do: 'work'; target: EntityId }
  /** Carrying their Player's inventory into a building: a Champion, or an Engineer's Builder, as in the next two. */
  | { do: 'handIn'; target: EntityId }
  /** Moving chosen things between the inventory and a building. */
  | { do: 'trade'; target: EntityId; moves: Move[] }
  /** Picking up what lies on the ground round a place. */
  | { do: 'pickUp'; to: Point }
  /** Going to a Relic's chest and opening it. `told` once its Player knows that somebody else is at it. */
  | { do: 'open'; relic: EntityId; told: boolean }
  /** A Hero's Champion on its way home by standing still: systems/recall.ts. */
  /** To its Core, or to the flag on this tile. */
  | { do: 'recall'; flag: number | null; since: number }

/** How it was last sent to stand in rows. `to` and `from` are that Order's, or null once it has no place of its own there. */
export type Rows = { march: number; ahead: Point; to: Point | null; from?: Point }

/** Why it's walking where it's walking. */
export type Errand = 'task' | 'chase' | 'home' | 'job'

/** Anything that walks. */
export type Body = OnMap & {
  shape: 'body'
  kind: BodyKind
  team: Side
  owner: PlayerId | null
  /** A monster's: whose army Units hit it (systems/spoils.ts). */
  hurtByArmyOf?: Set<PlayerId>
  /** Radians: the way it faces. */
  facing: number

  task: Task
  /** Army Units': systems/formations.ts. Its owner's choice, and whether it marches with the others or at its own speed. */
  formation: FormationKind
  together: boolean
  /** The tick its formation begins to count, and until when it does while enough of them are near. */
  formsAt: number
  formedUntil: number
  rows: Rows | null
  errand: Errand | null
  /** Where its path ends. */
  destination: Point | null
  path: Point[]
  heldUp: number
  /** Where it was left: an idle body comes back here. */
  post: Point
  /** The tick it may next look for a fight, and next search for a path by itself. */
  lookAt: number
  searchAt: number
  /** Where its target was when it set off after it. */
  chasing: Point | null
  /** The tick it last hit something. */
  struckAt: number
  /** What a Builder took on. */
  job: EntityId | null

  /** The tick it last lost health, was thrown, or used an ability: what cancels the opening of a chest. */
  disturbedAt: number
  slowUntil: number
  stunUntil: number
  cryUntil: number
  rageUntil: number
  shieldUntil: number
  /** What the Army's abilities do to it now. */
  under: Under
  /** From its Gear, after an ability: until when it walks faster, and its next attack is stronger. */
  strideUntil: number
  /** From a find. */
  boostUntil: number
  followUntil: number
  /** With an upgrade that covers friends: the tick it may next. */
  coverAt: number
  /** Damage a barrier still takes, and until when. */
  barrier: number
  barrierUntil: number
  /** In a Bastion. */
  domeUntil: number
  /** Who it has to fight, and until when. */
  tauntedBy: EntityId | null
  tauntUntil: number
  /** The tick a turret wears out. */
  wearsOutAt: number | null
  /** A Champion's Second wind, gone for this life. */
  windUsed: boolean
  /** A monster that gave up and is going back to its spot. */
  retreating: boolean
  /** A wave's monster, or null for everything else. */
  wave: Raid | null
  /** A Camp's monster in a match with Roles (TUNING.withRoles.camps). */
  tough: boolean
  /** The crossing it guards, or null. */
  gate: Gate | null
  /** A Camp's or a crossing's that stays cleared: times the damage and the XP of its kind (content/camps.ts). */
  times: { damage: number; xp: number }
}

/** The tick each of the Army's abilities is over for it (content/army-abilities.ts). */
export type Under = {
  rush: number
  skyward: number
  /** What it takes of a shot from afar meanwhile. */
  takesAfar: number
  patchUp: number
  /** Health a tick. */
  heals: number
  standFast: number
  /** Getting ready to charge. */
  breakthrough: number
  /** By the Team that marked it. */
  marked: Record<TeamId, number>
}

/** Whose base a wave's monster is going for. Until `restUntil` it won't turn aside, and `breaking` is what's in its way. */
export type Raid = { team: TeamId; restUntil: number; breaking: EntityId | null }

/** An item on a Belt or a piece like one, and the tick it arrived. */
export type Carried = {
  item: Item
  since: number
  /** Through an Underpass: the way it's going. */
  dir: Dir
  /** What handed it over, which a Splitter never gives it back to. */
  from: EntityId | null
}

/** So many of one thing, into a building or out of it. */
export type Move = { item: Item; count: number; into: boolean }

/** One Unit being trained, or waiting to be. `id` is its own within its building, and `by` ordered it, paid for it and gets it. */
export type Job = { id: number; kind: BodyKind; by: PlayerId; left: number; spent: Price }

/** Anything that stands on tiles. No Player owns a Core. */
export type Building = OnMap & {
  shape: 'building'
  kind: BuildingKind
  team: TeamId
  owner: PlayerId | null
  /** What it makes or collects, of what its kind can be set to. Null until someone says. */
  set: Product | null
  /** Which way it's turned, or a Belt points. */
  dir: Dir
  /** 0 to 1. Until then it's a site: it does nothing, and is walked through. */
  built: number
  /** Who paid for it and how much, while it's a site. */
  spent: { by: PlayerId; price: Price } | null
  /** What was last paid for it, to build or to repair it. It outlasts `spent`. */
  paid: Price
  /** Seconds into the cycle being worked on, or null. */
  work: number | null
  /** Cycles left in the coal it's burning. */
  fuel: number
  /** Waiting in its output buffer. */
  ready: number
  /** Waiting to be worked on. */
  stock: Counts
  carried: Carried | null
  /** An Underpass' two lanes. */
  lanes: [Carried | null, Carried | null]
  /** Where a Splitter looks first next. */
  turn: number
  /** It's Wreckage being repaired. */
  repairing: boolean
  /** A Tinker's Overclock. */
  overclockUntil: number
  jobs: Job[]
  /** How many have ever been ordered here, for their ids. */
  ordered: number
  rally: Point | null
}

export type Entity = Body | Building

/** What a destroyed building leaves. It's in nobody's way and can't be hit. */
export type Wreck = { id: EntityId; kind: BuildingKind; team: TeamId; owner: PlayerId | null; set: Product | null; x: number; y: number; dir: Dir }

/** A building as last seen. */
export type Remembered = { id: EntityId; shape: 'building'; kind: BuildingKind; team: TeamId; set: Product | null; x: number; y: number; dir: Dir; built: boolean; tier: number; marks: number }

export type Stats = { kills: number; deaths: number; lost: number; trained: number; mined: number; fought: number; made: number }

export type Player = {
  id: PlayerId
  name: string
  team: TeamId
  /** The one part of the game that's theirs, or null where anyone does anything: shared/roles.ts. */
  role: Role | null
  ai: boolean
  connected: boolean
  /** Who their Champion is, all match. */
  hero: HeroKind
  /** The last one, alive or not, or null for whoever never has one: shared/roles.ts. */
  champion: EntityId | null
  /** Their place in their Team. */
  place: number
  level: number
  /** Toward the next Level. Fractions are kept. */
  xp: number
  gold: number
  /** Times what Collectors on gold and passive gold pay: difficulty. */
  income: number
  /** To spend on talents. */
  points: number
  picks: TalentId[]
  /** Gear and the inventory outlive the Champion. */
  gear: Held[]
  /** The tick each thing it does by a button or by itself is ready. It outlasts the Gear, or selling or combining it would skip the wait. */
  gearReady: Partial<Record<GearWait, number>>
  /** The tick its Champion may recall again. */
  recallReady: number
  /** Bought for their army: shared/upgrades.ts. */
  upgrades: Upgrades
  /** Gear of theirs that waits for a free place. */
  kept: GearId[]
  /** Strong Relics it carries, each in one of the places for Gear. The Champion drops them as it falls. */
  relics: number
  inventory: Counts
  /** Where their new Army Units go. */
  rally: Point
  /** The tick their Champion comes back at its Core, while it's down. At a Mini-Core it takes longer: systems/champions.ts. */
  respawnAt: number | null
  /** The Mini-Core they chose to come back at, or null for the Core. */
  home: EntityId | null
  /** Seconds toward the next free Grunt of Levies. */
  levyIn: number
  abilities: Loadout
  /** The tick each ability is ready. */
  ready: Record<Slot, number>
  /** Said to this Player alone since the last update. */
  told: Told[]
  /** When all it asked its Team for, and signalled, would have been spread out enough: systems/requests.ts. */
  askedUntil: number
  stats: Stats
}

/** What Players of one Team ask of the others: goods, gold, defense of a place, or an attack on one. */
export type Request = {
  /** Counted for each Team by itself, or it would tell how much the other one asks. */
  id: number
  /** Null for defense. */
  need: Want
  /** `total` is how many there have to be before that one is met. */
  asks: (Ask & { total: number })[]
  /** Where to defend or attack, and what stands there if it's a building of theirs. */
  at: Point | null
  building: EntityId | null
  onIt: PlayerId[]
  cant: PlayerId[]
  /** The tick it ends, put off while someone is on it. */
  until: number
  /** Since when whoever is on it has been there with no enemy near. */
  quietSince: number | null
}

/** What a Player told teammates about a place. */
export type Signal = {
  /** Counted for each Team by itself, as a request is. */
  id: number
  kind: SignalKind
  by: PlayerId
  at: Point
  /** The tick it goes. */
  until: number
}

/** Good news, or why an Order didn't happen. */
export type Told = { text: string; bad: boolean }

export type Team = {
  id: TeamId
  core: EntityId
  /** Times the usual health its Core has. */
  coreTimes: number
  size: number
  /** All its Players' XP, for the Team level. */
  xp: number
  goods: Record<Good, number>
  trophies: number
  /** Strong Relics in its Core, for good. */
  relics: number
  /** Where it last saw each Relic that's on the map. */
  knownRelics: Map<EntityId, KnownRelic>
  /** And each find. */
  knownFinds: Map<EntityId, KnownFind>
  /** And each flag, by its tile. */
  knownFlags: Map<number, KnownFlag>
  /** Until this tick it hits this many times as hard, for the big monster. */
  buffUntil: number
  buffTimes: number
  /** And until this one, harder still against buildings. */
  breakingUntil: number
  breakingTimes: number
  /** 1 if it faces right, -1 if left. What one Team does one way, the other does turned round. */
  forward: number
  /** By tile: 1 where the Team can see now. */
  visible: Uint8Array
  /** By tile: 1 where it has ever seen. */
  explored: Uint8Array
  /** What it has found on the ground it has explored, in the order of the tiles. A new list each time there's more. */
  land: readonly Land[]
  /** By tile: 1 where that's in `land`. */
  found: Uint8Array
  /** The tiles, in order, where it last saw thorns. A new list each time that changes. */
  thorns: readonly number[]
  /** The map as this Team knows it, from `land` and `thorns`. */
  map: GameMap
  /** The other Team's buildings, as last seen. */
  remembered: Map<EntityId, Remembered>
  /** The ground as this Team knows it. Paths are found on this, so that a walk can't give away what it hasn't seen. */
  ground: Terrain
  /** The ground as it really is for this Team, whose own Walls it walks through. */
  footing: Terrain
  /** What it witnessed since the last update. */
  events: Witnessed[]
  alarmAt: number
  coreAlarmAt: number
  /** What its Players ask each other for, the oldest first, and how many there have ever been. */
  requests: Request[]
  asked: number
  /** And what they've signalled lately, likewise. */
  signals: Signal[]
  signalled: number
}

export type Bolt = {
  ability: AbilityKind
  byKind: BodyKind
  width: number
  x: number
  y: number
  dx: number
  dy: number
  left: number
  damage: number
  team: TeamId
  player: PlayerId
  by: EntityId
  hit: Set<EntityId>
}

/** An ability on the ground: once, again and again, or waiting for someone to step on it. */
export type Zone = Point & {
  ability: MadeKind
  radius: number
  team: TeamId
  player: PlayerId
  by: EntityId
  byKind: BodyKind
  /** Its Champion's damage and health as it was used. */
  damage: number
  health: number
  nextAt: number
  endsAt: number
}

/** A Volley or a Breakthrough on its way, from where to where. A Volley is all in one place. */
export type Strike = Point & {
  ability: 'volley' | 'breakthrough'
  to: Point
  radius: number
  team: TeamId
  player: PlayerId
  /** Who does it: only those still there charge, but arrows ordered are shot. */
  those: EntityId[]
  by: EntityId
  byKind: BodyKind
  /** Each time. */
  damage: number
  nextAt: number
  endsAt: number
}

export type Meteor = { byKind: BodyKind } & { x: number; y: number; landsAt: number; damage: number; team: TeamId; player: PlayerId; by: EntityId }

/** A hit decided this tick. They all land together at its end, so that nobody gains from acting first. */
export type Hit = {
  victim: EntityId
  amount: number
  team: Side
  player: PlayerId | null
  by: EntityId
  byKind: Kind
  /** Seconds it slows what it hits. */
  slows?: number
  /** An ordinary attack, and how it came. Splash, bursts and Champions' abilities have none, and the Army's have their own. */
  way?: 'close' | 'afar' | 'volley' | 'charge'
  /** By a Hero's ability or burst with Roles, on an army Unit: less the more of them are hit at once (TUNING.withRoles.crowd). */
  sharedOut?: true
  /** It's what Spikes gave back, which they don't do again. */
  spiked?: true
}

/** Everything that happened this tick, before anyone decides who saw it (view.ts). */
export type Happening =
  | { type: 'shot'; from: Point; fromKind: Kind; to: Point; toKind: Kind; by: Kind; team: Side; victimTeam: Side }
  | { type: 'fell'; at: Point; kind: Kind; team: Side }
  | { type: 'cast'; ability: AbilityKind; at: Point; team: TeamId }
  | { type: 'landed'; at: Point; team: TeamId }
  /** An ability on the ground going off. */
  | { type: 'burst'; ability: AbilityKind; at: Point; radius: number; team: TeamId }
  | { type: 'healed'; at: Point; team: TeamId }
  /** A chest opened, or the opening of one cancelled, or a strong one put into the Core. */
  | { type: 'relic'; what: 'opened' | 'cancelled' | 'home'; kind: RelicKind; at: Point; team: TeamId }
  /** One went up where a Camp was cleared, or somebody of this Team begins to take one, or has. */
  | { type: 'flag'; what: 'up' | 'taking' | 'taken'; big: boolean; at: Point; team: TeamId }
  /** Given up, or gone from here, or come out there. */
  | { type: 'recall'; what: 'cancelled' | 'left' | 'arrived'; at: Point; team: TeamId }
  /** Taken, or some of it. */
  | { type: 'find'; holds: FindHolds; big: boolean; at: Point; team: TeamId }
  | { type: 'alarm'; at: Point; kind: Kind; team: TeamId; owner: PlayerId | null }

/** What a Team saw of them. */
export type Witnessed =
  | { type: 'shot'; from: Point | null; to: Point | null; by: Kind | null; team: Side }
  | Exclude<Happening, { type: 'shot' }>

/** The big monster. Both Teams are always told when it comes and who last killed it. */
/**
 * The monster lord's match: with Roles, on a map with crossings. He himself is the big monster, which then comes to `spots.lord`.
 * `over` once he has come: from then on nobody sets out any more.
 */
export type LordState = {
  lairs: Record<TeamId, Point>
  spots: { little: Point; lord: Point }
  minions: { nextAt: number; sent: number }
  little: { id: EntityId | null; at: number; done: boolean; lastKilledBy: TeamId | null }
  over: boolean
}

export type BigMonster = { id: EntityId | null; backAt: number; fallen: number; lastKilledBy: TeamId | null }

export type CampState = { at: Point; kind: CampKind; forward: number; monsters: EntityId[]; backAt: number | null; last?: LastKill } & Spoiled
/** The Teams whose kills there were the last, and the tick of those. */
export type LastKill = { tick: number; teams: TeamId[] }

/** Whose army Units hit any who fell there, and whether its spoils are gone (systems/spoils.ts). */
export type Spoiled = { helped?: Set<PlayerId>; spoiled?: true }

/**
 * Where a Camp was cleared for good, or a crossing opened, which is a big one (systems/flags.ts). `tile` is the one it stands on, and
 * `taking` counts the ticks that a Team has stood there alone.
 */
export type Flag = Point & { tile: number; big: boolean; owner: TeamId | null; taking: { team: TeamId; done: number } | null; warnedAt: number }
export type KnownFlag = Pick<Flag, 'x' | 'y' | 'big' | 'owner'>

/**
 * A crossing that's still shut: nobody of either Team gets over its `tiles`, in order, until all of `guards` have fallen. Then it's open for
 * good. `backAt` is when the fallen come back if nobody disturbs the rest.
 */
export type Gate = { at: Point; tiles: readonly number[]; forward: number; guards: EntityId[]; backAt: number | null; last?: LastKill } & Spoiled

/** A Relic on the map, in its chest. `guarded` while its Camp hasn't been cleared: nobody can open it until then. It has a new id each time it's put down. */
export type Relic = Point & { id: EntityId; kind: RelicKind; guarded: boolean; opening: Opening | null }
/** Which Champion is opening a chest, and since when. Only ever one. */
export type Opening = { by: EntityId; player: PlayerId; team: TeamId; since: number }
/** Who is standing still on a find, where, and since when. */
export type Grab = Point & { by: EntityId; team: TeamId; since: number }
export type KnownRelic = Point & { kind: RelicKind; guarded: boolean }

/** A crate on the map. `count` is of goods, and 0 for a boost. */
export type Find = Point & { id: EntityId; holds: FindHolds; count: number; big: boolean; grab: Grab | null; /** Who was told there's no room for it. */ told: PlayerId[] }
export type KnownFind = Point & Pick<Find, 'holds' | 'count' | 'big'>

export type World = {
  tick: number
  map: GameMap
  /** The ground as it really is, with everything solid in it. */
  terrain: Terrain
  /** The same for monsters, who walk through thorns. */
  wilds: Terrain
  test: CombatTest
  teams: Record<TeamId, Team>
  players: Map<PlayerId, Player>
  entities: Map<EntityId, Entity>
  /** The building on each tile. */
  standing: (Building | null)[]
  /** What lies on the ground, by tile. */
  lying: Map<number, Item[]>
  wrecks: Map<EntityId, Wreck>
  camps: CampState[]
  /** Only those still shut. None on a map without rivers and mountains. */
  gates: Gate[]
  /** With Roles, on a map with crossings, a cleared Camp stays cleared and belongs to a Team. */
  ownCamps: boolean
  flags: Flag[]
  relics: Relic[]
  finds: Find[]
  /** The tick the next pair of finds comes. */
  nextFinds: number
  /** When the next big find lands and on which side of the middle, by turns. `at` is where, once both Teams are told. */
  bigFind: { landsAt: number; side: 1 | -1; at: Point | null }
  bigMonster: BigMonster
  /** Null in every other match. */
  lord: LordState | null
  /** When the next wave sets out for both bases, and how many have. */
  waves: { nextAt: number; sent: number }
  /** Healing decided this tick. It lands as the hits do. */
  heals: { to: EntityId; amount: number }[]
  bolts: Bolt[]
  meteors: Meteor[]
  zones: Zone[]
  strikes: Strike[]
  hits: Hit[]
  happened: Happening[]
  winner: TeamId | 'draw' | null
  /** How many Orders to walk somewhere there have been, to tell them apart. */
  marches: number
  /** For ids. The server's comes from a source nobody can predict, unrelated to the seed. */
  secret: Secret
}

/** A random whole number nobody can predict. */
export type Secret = () => number

export type PlayerSetup = { name: string; team: TeamId; ai: boolean; income?: number; hero?: HeroKind; role?: Role | null }

export function createWorld(
  seed: number,
  setup: readonly PlayerSetup[],
  secret: Secret = repeatable(seed),
  test: CombatTest = 'off',
  land: MapKind = 'wild',
): World {
  const sizeOf = (team: TeamId): number => setup.filter((p) => p.team === team).length
  const { map, gateways, spots } = surveyMap(createRandom(seed), Math.max(...TEAMS.map(sizeOf)), land)
  const terrain = createTerrain(map)
  const middle = worldSize(map).width / 2
  const shutOff = gateways.length > 0

  const teams = {} as Record<TeamId, Team>
  for (const id of TEAMS) {
    const area = map.cores.find((c) => c.team === id)
    if (!area) throw new Error(`No Core for team ${id}`)
    const size = sizeOf(id)
    if (size > TUNING.maxTeamSize) throw new Error(`Team ${id} is too big`)
    const known = startOf(map, id)
    const more = 1 + TUNING.goodsForEachTeammate * Math.max(0, size - 1)
    teams[id] = {
      id,
      core: 0 as EntityId,
      coreTimes: (1 + TUNING.coreForEachTeammate * Math.max(0, size - 1)) * (test === 'off' ? 1 : COMBAT_TEST.coreHealth),
      size,
      xp: 0,
      trophies: 0,
      relics: 0,
      knownRelics: new Map(),
      knownFinds: new Map(),
      knownFlags: new Map(),
      buffUntil: 0,
      buffTimes: TUNING.bigMonster.buff.times,
      breakingUntil: 0,
      breakingTimes: TUNING.bigMonster.breaking.times,
      goods: eachGood((good) => TUNING.start.goods[good] * more),
      forward: areaCentre(map, area).x < middle ? 1 : -1,
      visible: new Uint8Array(tileCount(map)),
      explored: new Uint8Array(tileCount(map)),
      land: [],
      thorns: NO_THORNS,
      found: new Uint8Array(tileCount(map)),
      map: known,
      remembered: new Map(),
      ground: createTerrain(known),
      footing: terrain,
      events: [],
      alarmAt: 0,
      coreAlarmAt: 0,
      requests: [],
      asked: 0,
      signals: [],
      signalled: 0,
    }
  }
  const world: World = {
    tick: 0, map, terrain, wilds: terrain, test, teams,
    players: new Map(), entities: new Map(),
    standing: new Array<Building | null>(tileCount(map)).fill(null),
    lying: new Map(),
    wrecks: new Map(),
    camps: [], gates: [], ownCamps: shutOff && setup.some(({ role }) => role != null), flags: [], relics: [], finds: [], heals: [],
    nextFinds: ticks(FINDS.every), bigFind: { landsAt: ticks(shutOff ? TUNING.gates.firstBigFind : FINDS.big.every), side: secret() % 2 ? 1 : -1, at: null },
    bigMonster: { id: null, backAt: ticks(shutOff ? TUNING.gates.firstBigMonster : TUNING.bigMonster.first), fallen: 0, lastKilledBy: null },
    waves: { nextAt: ticks(WAVES.first), sent: 0 },
    lord: null,
    bolts: [], meteors: [], zones: [], strikes: [], hits: [], happened: [],
    winner: null, marches: 0, secret,
  }

  for (const id of TEAMS) {
    const team = teams[id]
    const core = addBuilding(world, 'core', id, null, areaCentre(map, map.cores.find((c) => c.team === id)!))
    core.maxHealth *= team.coreTimes
    core.health = core.maxHealth
    team.core = core.id
  }
  // the same round either Core, on every map: enough to begin with
  for (const id of TEAMS) explore(map, teams[id], world.entities.get(teams[id].core)!, TUNING.start.explored)

  const places: Record<TeamId, number> = { 0: 0, 1: 0 }
  setup.forEach(({ name, team, ai, income = 1, hero = 'champion', role = null }, index) => {
    const id = index as PlayerId
    const place = places[team]++
    const player: Player = {
      id, name, team, role, ai, connected: !ai, place, income, hero,
      level: 1,
      xp: 0,
      gold: TUNING.start.gold,
      points: 1,
      picks: role ? [...FREE_WITH_ROLES[role]] : [],
      gear: [],
      gearReady: {},
      recallReady: 0,
      kept: [],
      upgrades: {},
      relics: 0,
      inventory: {},
      champion: null,
      rally: fromCore(world, team, TUNING.rally.ahead, TUNING.rally.aside[place]!),
      respawnAt: null,
      home: null,
      levyIn: 0,
      abilities: abilitiesFor(hero, test === 'off' ? [] : [HERO[hero].e[COMBAT_TEST.choice[test]], HERO[hero].r[COMBAT_TEST.choice[test]]], role),
      ready: { q: 0, w: 0, e: 0, r: 0 },
      told: [],
      askedUntil: 0,
      stats: { kills: 0, deaths: 0, lost: 0, trained: 0, mined: 0, fought: 0, made: 0 },
    }
    world.players.set(id, player)
    if (hasChampion(role)) spawnChampion(world, player)
    if (role === 'engineer') addBuilders(world, player, TUNING.start.builders)
  })
  for (const id of TEAMS) addStartingArmy(world, id)

  if (test !== 'off') setUpCombatTest(world)

  if (world.ownCamps) easyFirst(map)
  for (const camp of map.camps) {
    const at = areaCentre(map, { x: camp.x, y: camp.y, w: 1, h: 1 })
    world.camps.push({ at, kind: camp.kind, forward: at.x < middle ? 1 : -1, monsters: [], backAt: null })
  }
  for (const { x, y, tiles } of gateways) {
    const at = { x: x * map.tile, y: y * map.tile }
    world.gates.push({ at, tiles, forward: at.x < middle ? 1 : -1, guards: [], backAt: null })
  }
  if (shutOff) growThorns(world)
  // by its crossings, never by how big it is: an open map keeps its waves and its big monster
  if (shutOff && spots && setup.some(({ role }) => role)) {
    world.lord = lordOf(map, spots)
    world.bigMonster.backAt = ticks(LORD.lord.latest)
  }
  hideRelics(world)
  hideFinds(world)
  return world
}

function lordOf(map: GameMap, { little, lord }: BossSpots): LordState {
  const at = ({ x, y }: Point): Point => ({ x: x * map.tile, y: y * map.tile })
  // the generator lists the first Team's first
  const [one, two] = map.lairs.map(({ x, y }) => at({ x: x + 0.5, y: y + 0.5 }))
  return {
    lairs: { 0: one!, 1: two! }, spots: { little: at(little), lord: at(lord) }, over: false,
    minions: { nextAt: ticks(LORD.minions.first), sent: 0 },
    little: { id: null, at: ticks(LORD.little.at), done: false, lastKilledBy: null },
  }
}

/** A place this far from a Team's Core, toward the enemy and aside. The same for both Teams, turned round. */
export function fromCore(world: World, team: TeamId, ahead: number, aside: number): Point {
  const { core, forward } = world.teams[team]
  const at = world.entities.get(core)!
  return { x: at.x + forward * ahead, y: at.y + forward * aside }
}

/** A Team's stands together, Grunts in front and Archers behind, each Player's as near their own Champion as the rows allow. */
function addStartingArmy(world: World, team: TeamId): void {
  const { ahead, aside, wide } = TUNING.startingArmy
  const { footing, forward } = world.teams[team]
  const leaders = [...world.players.values()].filter((player) => player.team === team && leadsUnits(player.role))
  const units = leaders.flatMap((player, i) => {
    const from = fromCore(world, team, ahead, TUNING.spawnAside[player.place]!)
    return startingUnits(leaders.length, i).map((kind) => ({ kind, formation: STARTING_FORMATION, owner: player.id, ...from }))
  })
  const end = (side: number): Point => fromCore(world, team, ahead, aside + (side * wide) / 2)
  const { places } = standInRows(footing, units, end(1), end(-1), forward)
  units.forEach(({ kind, owner }, i) => addBody(world, kind, team, owner, places[i]!))
}

/** Beside their Core, for free. */
export function addBuilders(world: World, player: Player, count: number): void {
  const { footing, core } = world.teams[player.team]
  for (let i = 0; i < count; i++) {
    const wanted = fromCore(world, player.team, TUNING.spawnBuilders.ahead, TUNING.spawnBuilders.aside + i * TUNING.formation)
    addBody(world, 'builder', player.team, player.id, standingSpot(footing, wanted, bodyOf('builder').radius, world.entities.get(core)!))
  }
}

function setUpCombatTest(world: World): void {
  const from = COMBAT_TEST.gruntsFrom
  for (const team of TEAMS) {
    addBuilding(world, 'tower', team, null, fromCore(world, team, COMBAT_TEST.towerAhead, 0))
    const players = [...world.players.values()].filter((p) => p.team === team)
    if (players.length === 0) continue
    for (let i = 0; i < COMBAT_TEST.grunts; i++) {
      const ahead = from.ahead + (i % from.across) * from.spacing
      const aside = from.aside - Math.floor(i / from.across) * from.spacing
      const { radius } = bodyOf('grunt')
      const wanted = fromCore(world, team, ahead, aside)
      const at = standingSpot(world.terrain, wanted, radius, world.entities.get(world.teams[team].core)!)
      addBody(world, 'grunt', team, players[i % players.length]!.id, at)
    }
  }
}

/** Where their Champion comes out beside its Core. */
export function homeSpot(world: World, player: Player): Point {
  const wanted = fromCore(world, player.team, TUNING.spawnAhead, TUNING.spawnAside[player.place]!)
  return standingSpot(world.teams[player.team].footing, wanted, bodyOf(player.hero).radius, world.entities.get(world.teams[player.team].core)!)
}

export function spawnChampion(world: World, player: Player, at: Point = homeSpot(world, player)): Body {
  const champion = addBody(world, player.hero, player.team, player.id, at)
  player.champion = champion.id
  player.respawnAt = null
  return champion
}

export function addBody(world: World, kind: BodyKind, team: Side, owner: PlayerId | null, at: Point, maxHealth?: number): Body {
  const forward = team === null ? 1 : world.teams[team].forward
  const body: Body = {
    shape: 'body', kind, team, owner,
    ...fresh(world, at, maxHealth ?? bodyOf(kind).health),
    facing: forward > 0 ? 0 : Math.PI,
    task: { do: 'idle' },
    formation: STARTING_FORMATION,
    together: true,
    formsAt: 0,
    formedUntil: 0,
    rows: null,
    errand: null,
    destination: null,
    path: [],
    heldUp: 0,
    post: { x: at.x, y: at.y },
    lookAt: 0,
    searchAt: 0,
    chasing: null,
    struckAt: -Infinity,
    job: null,
    slowUntil: 0,
    disturbedAt: -Infinity,
    stunUntil: 0,
    cryUntil: 0,
    rageUntil: 0,
    under: { rush: 0, skyward: 0, takesAfar: 1, patchUp: 0, heals: 0, standFast: 0, breakthrough: 0, marked: { 0: 0, 1: 0 } },
    shieldUntil: 0,
    strideUntil: 0,
    boostUntil: 0,
    followUntil: 0,
    coverAt: 0,
    barrier: 0,
    barrierUntil: 0,
    domeUntil: 0,
    tauntedBy: null,
    tauntUntil: 0,
    wearsOutAt: null,
    windUsed: false,
    retreating: false,
    wave: null,
    tough: false,
    gate: null,
    times: { damage: 1, xp: 1 },
  }
  world.entities.set(body.id, body)
  if (team !== null && maxHealth === undefined) refreshHealth(world, [body])
  return body
}

export type Placing = { dir?: Dir; set?: Product | null; site?: { by: PlayerId; price: Price }; repairing?: boolean }

/** `at` is its centre. Finished, unless it's placed as a site. */
export function addBuilding(world: World, kind: BuildingKind, team: TeamId, owner: PlayerId | null, at: Point, { dir = 0, set = null, site, repairing = false }: Placing = {}): Building {
  const building: Building = {
    shape: 'building', kind, team, owner, set, dir,
    ...fresh(world, at, buildingOf(kind).health),
    built: site ? 0 : 1,
    spent: site ?? null,
    paid: site?.price ?? priced(buildingOf(kind).cost ?? { gold: 0 }),
    work: null,
    fuel: 0,
    ready: 0,
    stock: {},
    carried: null,
    lanes: [null, null],
    turn: 0,
    repairing,
    overclockUntil: 0,
    jobs: [],
    ordered: 0,
    rally: null,
  }
  world.entities.set(building.id, building)
  // before a Team has its Core, there's nothing to grow from
  if (world.teams[team].core) building.maxHealth = maxHealthOf(world, building)
  building.health = building.maxHealth * (site ? TUNING.building.siteHealth : 1)
  const area = footprint(world.map, building)
  for (const tile of tilesOf(area)) if (onGrid(world.map, tile)) world.standing[indexOf(world.map, tile)] = building
  // building over your own Team's Wreckage clears it. The other Team's only goes once they see (vision.ts)
  for (const wreck of world.wrecks.values()) {
    if (wreck.team !== team) continue
    const under = footprint(world.map, wreck)
    if (under.x < area.x + area.w && area.x < under.x + under.w && under.y < area.y + area.h && area.y < under.y + under.h) world.wrecks.delete(wreck.id)
  }
  if (isSolid(building)) refreshTerrain(world)
  return building
}

/** Takes it off the map. What was in it is the caller's business. */
export function removeBuilding(world: World, building: Building): void {
  world.entities.delete(building.id)
  for (const tile of tilesOf(footprint(world.map, building))) {
    const index = indexOf(world.map, tile)
    if (world.standing[index] === building) world.standing[index] = null
  }
  if (isSolid(building)) refreshTerrain(world)
}

/** What's left where a building stood. */
export function leaveWreck(world: World, building: Building): void {
  // what's carried isn't rebuilt: there's another where it came from
  if (building.id === world.teams[building.team].core || buildingOf(building.kind).item || !(isBuilt(building) || building.repairing)) return
  const { kind, team, owner, set, x, y, dir } = building
  const { id } = fresh(world, building, 0)
  world.wrecks.set(id, { id, kind, team, owner, set, x, y, dir })
}

/** Whether it's in the way. Sites and flat things aren't. */
export const isSolid = (building: Building): boolean => isBuilt(building) && !buildingOf(building.kind).flat

function fresh(world: World, at: Point, health: number): OnMap {
  let id: EntityId
  // scattered, so that they don't tell the other Team how many things have been made
  do id = world.secret() as EntityId
  while (world.entities.has(id) || world.wrecks.has(id))
  return { id, x: at.x, y: at.y, health, maxHealth: health, readyAt: 0, target: null, hitAt: -Infinity, hitBy: null }
}

export const footprint = (map: GameMap, building: { kind: BuildingKind; x: number; y: number }): Area => areaOf(map, building.kind, building)

export function remember(world: World, team: Team, building: Building): void {
  const { id, kind, team: theirs, set, x, y, dir } = building
  team.remembered.set(id, { id, shape: 'building', kind, team: theirs, set, x, y, dir, built: isBuilt(building), ...lookOf(world, building) })
}

/** After what's solid changes. */
export function refreshTerrain(world: World): void {
  const everything: Area[] = []
  const forTeam: Record<TeamId, Area[]> = { 0: [], 1: [] }
  world.standing.fill(null)
  for (const thing of world.entities.values()) {
    if (thing.shape !== 'building') continue
    const area = footprint(world.map, thing)
    for (const tile of tilesOf(area)) if (onGrid(world.map, tile)) world.standing[indexOf(world.map, tile)] = thing
    if (!isSolid(thing)) continue
    everything.push(area)
    for (const team of TEAMS) if (thing.team !== team || !buildingOf(thing.kind).ownPass) forTeam[team].push(area)
  }
  world.terrain = createTerrain(world.map, everything)
  world.wilds = world.map.thorns.length ? createTerrain({ ...world.map, thorns: [] }, everything) : world.terrain
  for (const id of TEAMS) {
    const team = world.teams[id]
    team.footing = forTeam[id].length === everything.length ? world.terrain : createTerrain(world.map, forTeam[id])
    refreshGround(world, team)
  }
}

/** Thorns where the gates are that are still shut, and nowhere else. */
export function growThorns(world: World): void {
  world.map.thorns = world.gates.flatMap(({ tiles }) => areasOf(world.map, tiles))
  refreshTerrain(world)
}

/** After what a Team knows of them changes. */
export function refreshGround(world: World, team: Team): void {
  const known: Area[] = []
  for (const thing of world.entities.values())
    if (thing.shape === 'building' && thing.team === team.id && isSolid(thing) && !buildingOf(thing.kind).ownPass) known.push(footprint(world.map, thing))
  for (const seen of team.remembered.values())
    if (seen.built && !buildingOf(seen.kind).flat) known.push(footprint(world.map, seen))
  team.ground = createTerrain(team.map, known)
}

/** Marks every tile whose centre is inside this radius as explored, and as in sight if asked: then mountains hide what's behind them. */
export function explore(map: GameMap, team: Pick<Team, 'visible' | 'explored'>, at: Point, radius: number, inSight = false): void {
  const size = map.tile
  const right = Math.min(map.width - 1, Math.floor((at.x + radius) / size))
  const bottom = Math.min(map.height - 1, Math.floor((at.y + radius) / size))
  const clear = inSight ? sightFrom(map, at, radius) : null
  for (let y = Math.max(0, Math.floor((at.y - radius) / size)); y <= bottom; y++) {
    for (let x = Math.max(0, Math.floor((at.x - radius) / size)); x <= right; x++) {
      const dx = (x + 0.5) * size - at.x
      const dy = (y + 0.5) * size - at.y
      if (dx * dx + dy * dy >= radius * radius) continue
      if (clear && !clear({ x, y })) continue
      const tile = indexOf(map, { x, y })
      if (inSight) team.visible[tile] = 1
      team.explored[tile] = 1
    }
  }
}

/** Adds what lies on ground explored since, however it came to be explored. Gives the new part. */
export function findLand(world: World, team: Team): Land[] {
  const more: Land[] = []
  const tiles = landTiles(world.map)
  for (let i = 0; i < tiles.length; i++) if (!team.found[tiles[i]!] && team.explored[tiles[i]!]) more.push(landOf(world.map)[i]!)
  if (more.length === 0) return more
  for (const { tile } of more) team.found[tile] = 1
  team.land = [...team.land, ...more].sort((a, b) => a.tile - b.tile)
  team.map = mapWith(world.map, team.id, team.land, team.thorns)
  return more
}

/** The ground something finds its way on. Monsters know theirs. */
export const groundFor = (world: World, body: Body): Terrain => (body.team === null ? world.wilds : world.teams[body.team].ground)

/** The ground something really walks on. */
export const footingFor = (world: World, body: Body): Terrain => (body.team === null ? world.wilds : world.teams[body.team].footing)

/** For scenarios, which have to play the same way every time. */
function repeatable(seed: number): Secret {
  const random = createRandom(seed ^ 0x5f3759df)
  return () => random.whole(1, 2_000_000_000)
}

export function championOf(world: World, player: PlayerId): Body | null {
  const found = world.players.get(player)
  const entity = found && found.champion !== null && world.entities.get(found.champion)
  return entity && entity.shape === 'body' ? entity : null
}

// All the state of one match, as plain data. Systems read and change it; nothing else holds state.

import { vec, type EntityId, type GearId, type JobId, type ModuleId, type PlayerId, type SurfaceId, type Vec3 } from './basics.ts'
import { boost } from './boosts.ts'
import { freeSpotNear, type City, type Shape } from './city/index.ts'
import {
  BALANCE, MODULES, SHAPES, TEAM_SIZE, TRUCK_SIZES, UNITS,
  type Cost, type EnemyKind, type FallingWreckageKind, type GearKind, type ModuleKind, type RecipeKind, type RocketPartKind, type StackKind,
  type SuitSlot, type TechKind, type UnitKind, type UpgradeKind, type UpgradeSlot, type WreckageKind,
} from './content/index.ts'
import type { Input } from './commands.ts'
import type { GameEvent } from './events.ts'

export type World = {
  tick: number
  phase: Phase
  city: City
  /** Drives every dice roll, so a match with the same seed and inputs plays out the same. */
  random: number
  players: Map<PlayerId, Player>
  truck: Truck
  /** Null until the Launch Pad is Deployed. */
  rocket: Rocket | null
  entities: Map<EntityId, Entity>
  knowledge: Knowledge
  queues: Queues
  researched: TechKind[]
  buildRequests: BuildRequest[]
  pings: Ping[]
  /** When a free Robot arrives, if the team has none and can't make one. */
  freeRobotAt: number | null
  /** When the next piece of a spaceship appears in the sky. */
  nextFallAt: number
  /** What happened this tick. Cleared at the start of the next one. */
  events: GameEvent[]
  nextId: number
}

// ---------- The match ----------

// Everything before a match (parties, readying up, the match queue) is in server/lobby.ts.
export type Phase =
  | { name: 'field' } // the Truck roams the city
  | { name: 'deployed' } // the Truck is now the Launch Pad; the Rocket is being built
  | { name: 'countdown'; endsAt: number }
  | { name: 'ended'; outcome: Outcome }

export type Outcome = { result: 'extraction'; survivors: PlayerId[] } | { result: 'defeat' }

export type Rocket = {
  hull: { state: 'none' } | { state: 'building'; doneAt: number } | { state: 'built' }
  installed: RocketPartKind[]
}

// ---------- Items ----------

export type Item = Stack | Gear
export type Stack = { item: StackKind; count: number }
/** One particular gun, with its own Upgrades. */
export type Gear = { item: GearKind; id: GearId; fitted: Partial<Record<UpgradeSlot, UpgradeKind>>; loaded: number }

// ---------- Players ----------

export type Player = {
  id: PlayerId
  name: string
  connected: boolean
  hp: number
  /** Exactly one of these is true of a player at any time. */
  place: Place
  inventory: Item[]
  /** Which gun from the inventory is in their hands. */
  held: GearId | null
  /** The Upgrades fitted to the Suit they always wear. */
  suit: Partial<Record<SuitSlot, UpgradeKind>>
  /** When something last hurt them, for Life Support. */
  hurtAt: number
  nextShotAt: number
  /** Stops if they change guns, or aren't on foot any more. */
  reloading: { gun: GearId; doneAt: number } | null
  /** The latest held keys and aim. Reused each tick until a newer one arrives. */
  input: Input
}

export type Place =
  | { at: 'foot'; body: Body }
  | { at: 'cab'; seat: Seat }
  | { at: 'turret'; module: ModuleId }
  | { at: 'rocket' }
  | { at: 'dead'; respawnsAt: number }

export type Seat = 'driver' | 'passenger'

/**
 * `position` is where the feet are, in the city. In the back of the Truck, `aboard` is where they stand relative to it
 * (x to its right, z forwards, in metres from its middle), and the Truck keeps `position` in step (truck-back.ts).
 */
export type Body = { position: Vec3; falling: number; grounded: boolean; aboard?: { x: number; z: number } }

// ---------- The Truck ----------

export type Truck = {
  hp: number // shared by the Truck, the Deployed Launch Pad and the Rocket. Modules have their own
  position: Vec3
  heading: number // radians, 0 is north
  speed: number
  /** Points still to drive through, set by the Operator in Scanner Mode. */
  route: Vec3[] | null
  /** What it does by itself while nobody is in the Cab. */
  standing: StandingOrder
  size: number // which of TRUCK_SIZES it has reached
  hold: Item[] // built in, and lasts as long as the Truck
  modules: Module[]
}

export type StandingOrder =
  | { do: 'hold' }
  | { do: 'gather'; wreckage: EntityId | null } // the Wreckage it has picked, if any
  | { do: 'patrol'; points: Vec3[]; next: number }

export type Module = {
  id: ModuleId
  kind: ModuleKind
  slot: Vec3 // corner of the box of Module Slots it fills
  hp: number
  /** 'planned' keeps its slots reserved while it waits in the queue. */
  state: 'planned' | 'building' | 'working' | 'deconstructing'
  contents: Item[] // Cargo Holds only
  turret: 'none' | 'auto' | 'manned' // Turret Mounts only
  nextShotAt: number
}

// ---------- Queues ----------

export type Queues = {
  fabrication: Job<RecipeKind>[]
  construction: Job<Construction>[]
  research: Job<TechKind>[]
}
export type Construction = { do: 'build' | 'deconstruct'; module: ModuleId } | { do: 'expand' }

export type Job<T> = {
  id: JobId
  what: T
  paid: Cost
  by: PlayerId
  /** While locked, only the player who queued it can cancel it. */
  locked: boolean
  started: boolean
  ticksLeft: number
}

export type BuildRequest = { id: JobId; from: PlayerId; wants: { make: RecipeKind } | { research: TechKind } }

// ---------- Everything else in the city ----------

export type Entity = Unit | Enemy | Corpse | Wreckage | FallingWreckage | DroppedItem | Projectile

type Thing = { id: EntityId; position: Vec3 }
export type Unit = Thing & { kind: 'unit'; unit: UnitKind; hp: number; order: UnitOrder; carrying: Item[]
  /** Robots: taking a load to the Truck, rather than fetching one. */
  returning: boolean
  /** Where it's heading, and the points still to pass on the way. */
  route: { to: Vec3; points: Vec3[]; end: Vec3; madeAt: number } | null
  /** When it can next break off a piece, fire or repair. */
  worksAt: number
}
export type Enemy = Thing & { kind: 'enemy'; enemy: EnemyKind; hp: number; target: Target | null }
export type Corpse = Thing & { kind: 'corpse'; of: PlayerId; contents: Item[]; despawnsAt: number }
export type Wreckage = Thing & { kind: 'wreckage'; wreck: WreckageKind; contents: Item[] }
/** Still in the sky. `position` is where it will land. What's in it is rolled when it does. */
export type FallingWreckage = Thing & { kind: 'falling'; wreck: FallingWreckageKind; landsAt: number }
export type DroppedItem = Thing & { kind: 'item'; contents: Item[] }
export type Projectile = Thing & { kind: 'projectile'; velocity: Vec3; damage: number; splash: number; by: Attacker; expiresAt: number }

export type Target = { kind: 'player'; id: PlayerId } | { kind: 'entity'; id: EntityId } | { kind: 'module'; id: ModuleId } | { kind: 'truck' }

/** `self` is what fired, so it can't hit itself on the way out. */
export type Attacker = { side: 'team' | 'enemy'; self: Target }

export type UnitOrder =
  | { do: 'idle' }
  | { do: 'move'; to: Vec3 }
  | { do: 'gather'; wreckage: EntityId } // Robots
  | { do: 'fetch'; item: EntityId } // Robots: Rocket Parts and loose Salvage
  | { do: 'drop' } // Robots: put down what it's carrying
  | { do: 'attack'; target: EntityId } // Combat Drones
  | { do: 'repairTruck' } // Repair Drones

// ---------- What the team knows ----------

export type Knowledge = {
  /** Every surface ever seen. Only ever grows, in the order it was seen. */
  mapped: Set<SurfaceId>
  /** Recomputed by Vision. */
  observedSurfaces: Set<SurfaceId>
  observedEntities: Set<EntityId>
  /** Players seen by *another* friendly entity, who get a green Silhouette. */
  observedPlayers: Set<PlayerId>
}

export type Ping = { by: PlayerId; meaning: PingMeaning; at: Vec3; follows: EntityId | null; expiresAt: number }
export type PingMeaning = 'go' | 'danger' | 'enemy' | 'loot' | 'defend'

// ---------- Creating ----------

export function createWorld(city: City, seed: number): World {
  const world: World = {
    tick: 0,
    phase: { name: 'field' },
    city,
    random: seed,
    players: new Map(),
    truck: { hp: BALANCE.truckHp, position: city.truckStart, heading: 0, speed: 0, route: null, standing: { do: 'hold' }, size: 0, hold: [], modules: [] },
    rocket: null,
    entities: new Map(),
    knowledge: { mapped: new Set(), observedSurfaces: new Set(), observedEntities: new Set(), observedPlayers: new Set() },
    queues: { fabrication: [], construction: [], research: [] },
    researched: [],
    buildRequests: [],
    pings: [],
    freeRobotAt: null,
    nextFallAt: 0, // match-flow sets the first one
    events: [],
    nextId: 1,
  }
  addModule(world, 'fabricator', vec(0, 0, 0), 'working')
  return world
}

export function newId<T extends number>(world: World): T {
  return world.nextId++ as T
}

/** A random number from 0 up to 1. */
export function roll(world: World): number {
  world.random = (world.random + 0x6d2b79f5) | 0
  let t = Math.imul(world.random ^ (world.random >>> 15), 1 | world.random)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
}

export function addModule(world: World, kind: ModuleKind, slot: Vec3, state: Module['state']): Module {
  const module: Module = { id: newId(world), kind, slot, hp: MODULES[kind].hp, state, contents: [], turret: 'none', nextShotAt: 0 }
  world.truck.modules.push(module)
  return module
}

export function addUnit(world: World, unit: UnitKind, position: Vec3): void {
  const id = newId<EntityId>(world)
  world.entities.set(id, { kind: 'unit', id, position, unit, hp: UNITS[unit].hp * boost(world, 'unitHealth'), order: { do: 'idle' }, carrying: [], returning: false, route: null, worksAt: 0 })
}

// ---------- Looking things up ----------

/** What's different for a team this size. Counts who's connected now. */
export function forTeamSize(world: World): (typeof TEAM_SIZE)[keyof typeof TEAM_SIZE] {
  const playing = [...world.players.values()].filter((p) => p.connected).length
  return TEAM_SIZE[Math.max(1, Math.min(BALANCE.maxPlayers, playing)) as keyof typeof TEAM_SIZE]
}

export const findModule = (world: World, id: ModuleId): Module | undefined => world.truck.modules.find((m) => m.id === id)

/** A Module being deconstructed has already stopped working. */
export const workingModules = (world: World, kind: ModuleKind): Module[] =>
  world.truck.modules.filter((m) => m.kind === kind && m.state === 'working')

/** Every working Module that stores items: Cargo Holds of any size. */
export const workingHolds = (world: World): Module[] =>
  world.truck.modules.filter((m) => MODULES[m.kind].capacity > 0 && m.state === 'working')

/** The Truck gets wider as it grows, so a bigger one no longer fits down every alley. */
export function truckShape(world: World): Shape {
  const { grid } = TRUCK_SIZES[world.truck.size]!
  return { radius: 0.4 + 0.7 * Math.max(grid.x, grid.z), height: 1 + grid.y }
}

/** A clear spot next to the Truck. `nth` gives different spots to different things. */
export const besideTruck = (world: World, nth = 0): Vec3 =>
  freeSpotNear(world.city, world.truck.position, truckShape(world).radius + 1, SHAPES.player, nth)

/** Where a player is in the city, or null if they're dead. */
export function positionOf(world: World, player: Player): Vec3 | null {
  const { place } = player
  if (place.at === 'dead') return null
  return place.at === 'foot' ? place.body.position : world.truck.position
}

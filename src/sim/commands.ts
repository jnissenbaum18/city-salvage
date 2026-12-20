// Everything a player can ask for. This file is the complete list of what players can do.
//
// Input is continuous (held keys, aim) and the latest one wins.
// A Command is a single action that is either carried out or rejected with a reason.

import type { EntityId, GearId, JobId, ModuleId, PlayerId, Vec3 } from './basics.ts'
import type { ModuleKind, RecipeKind, RocketPartKind, StackKind, SuitSlot, TechKind, UpgradeKind, GunSlot } from './content/index.ts'
import type { BuildRequest, PingMeaning, Player, Seat, UnitOrder, World } from './world.ts'

export type Input = {
  seq: number // lets a client match server results to its own predicted movement
  forward: number // -1..1, also the Truck's throttle
  right: number // -1..1, also the Truck's steering
  yaw: number
  pitch: number
  jump: boolean
  fire: boolean
  aim: boolean // down the sights: see further with a scope, and shoot straighter
  sprint: boolean // faster, but only running forwards, and not while firing or aiming
}
export const NO_INPUT: Input = { seq: 0, forward: 0, right: 0, yaw: 0, pitch: 0, jump: false, fire: false, aim: false, sprint: false }

/** Somewhere items can be. */
export type Container =
  | { in: 'backpack' }
  | { in: 'truckHold' } // the Truck's built-in hold
  | { in: 'cargoHold'; module: ModuleId }
  | { in: 'entity'; id: EntityId } // a Corpse or dropped item: take only
  | { in: 'ground' } // put only

export type Command =
  // Everyone
  | { type: 'chat'; text: string }
  | { type: 'pingMap'; meaning: PingMeaning; at: Vec3; follows: EntityId | null } // on the Field Map or Scanner
  | { type: 'pingAim'; meaning: PingMeaning } // at whatever you're looking at
  | { type: 'requestBuild'; wants: BuildRequest['wants'] }
  | { type: 'lockJob'; job: JobId; locked: boolean } // only your own jobs, even when you aren't the Operator any more
  // Cab
  | { type: 'enterCab'; seat: Seat }
  | { type: 'switchSeat' } // this is how you change between Drive Mode and Scanner Mode
  | { type: 'leaveCab' }
  // Items and gear
  | { type: 'moveStack'; item: StackKind; count: number; from: Container; to: Container }
  | { type: 'moveGear'; gear: GearId; from: Container; to: Container }
  | { type: 'equip'; gear: GearId } // a gun goes in your hands
  | { type: 'fitUpgrade'; gear: GearId; upgrade: UpgradeKind } // swaps out whatever was in that slot
  | { type: 'removeUpgrade'; gear: GearId; slot: GunSlot }
  | { type: 'fitSuitUpgrade'; upgrade: UpgradeKind } // swaps out whatever was in that slot
  | { type: 'removeSuitUpgrade'; slot: SuitSlot }
  // Ground Players
  | { type: 'reload' }
  | { type: 'useResupplyPack' }
  | { type: 'repair'; what: { the: 'truck' } | { the: 'module'; id: ModuleId } } // uses up one Repair Kit
  | { type: 'mountTurret'; module: ModuleId }
  | { type: 'leaveTurret' }
  | { type: 'revive'; player: PlayerId } // a Downed teammate within reach
  // Operator: Scanner Mode
  | { type: 'orderUnits'; units: EntityId[]; order: UnitOrder }
  | { type: 'setStandingOrder'; order: { do: 'hold' } | { do: 'gather' } | { do: 'patrol'; points: Vec3[] } } // for when the Cab is empty
  | { type: 'orderTruck'; to: Vec3 | null }
  // Operator: the three queues
  | { type: 'fabricate'; recipe: RecipeKind }
  | { type: 'buildModule'; module: ModuleKind; slot: Vec3 }
  | { type: 'deconstructModule'; module: ModuleId }
  | { type: 'expandTruck' }
  | { type: 'research'; tech: TechKind }
  | { type: 'cancelJob'; job: JobId } // any queue, waiting or under way, for a full refund
  | { type: 'dismissRequest'; request: JobId }
  // Rocket
  | { type: 'deploy' }
  | { type: 'buildHull' }
  | { type: 'installPart'; part: RocketPartKind }
  | { type: 'restartCountdown' }
  | { type: 'boardRocket' }
  | { type: 'leaveRocket' }

export type CommandType = Command['type']
export type Queued = { from: PlayerId; command: Command }

/** Null means it was carried out. Otherwise, the reason it wasn't, shown to that player. */
export type Rejection = string | null

/** Each system exports handlers for the commands it owns. */
export type HandlersFor<T extends CommandType> = {
  [K in T]: (world: World, player: Player, command: Extract<Command, { type: K }>) => Rejection
}

// Checks that a message from a browser is exactly the shape the types promise. Never trust a browser.
// The compiler rejects this file if a command is missing or a field is checked as the wrong type.
// Anything not listed is dropped, so nothing unexpected gets into the simulation.

import type { Vec3 } from './sim/basics.ts'
import type { Command, CommandType, Container, Input } from './sim/commands.ts'
import { MODULES, RECIPES, RESEARCH, ROCKET_PARTS, SALVAGE, SUIT, SUPPLIES, UPGRADES, keysOf, type GunSlot, type SuitSlot } from './sim/content/index.ts'
import type { BuildRequest, PingMeaning, Seat, UnitOrder } from './sim/world.ts'

/** Returns a clean copy, or throws. */
export type Check<T> = (value: unknown) => T
type Fields<T> = { [K in keyof T]: Check<T[K]> }

const bad = (): never => { throw new Error('Malformed message') }

export const bool: Check<boolean> = (v) => (typeof v === 'boolean' ? v : bad())
export const number = (min: number, max: number): Check<number> => (v) => (typeof v === 'number' && v >= min && v <= max ? v : bad())
const whole = (min: number, max: number): Check<number> => (v) => (Number.isInteger(v) ? number(min, max)(v) : bad())
export const text = (longest: number): Check<string> => (v) => (typeof v === 'string' && v.trim().length > 0 && v.length <= longest ? v : bad())
const id = <T extends number>(): Check<T> => whole(0, Number.MAX_SAFE_INTEGER) as Check<T>
const oneOf = <T extends string>(...options: T[]): Check<T> => (v) => options.find((o) => o === v) ?? bad()
const orNull = <T>(check: Check<T>): Check<T | null> => (v) => (v === null ? null : check(v))
const listOf = <T>(check: Check<T>, longest: number): Check<T[]> => (v) => (Array.isArray(v) && v.length <= longest ? v.map(check) : bad())

export const object = <T extends object>(fields: Fields<T>): Check<T> => (v) => {
  if (typeof v !== 'object' || v === null) return bad()
  return Object.fromEntries(keysOf(fields as Record<string, Check<unknown>>).map((k) =>
    [k, (fields as Record<string, Check<unknown>>)[k]!(Object.hasOwn(v, k) ? (v as Record<string, unknown>)[k] : undefined)])) as T
}

/** One of several shapes, told apart by the field named `tag`. */
const tagged = <T extends object, K extends keyof T & string>(tag: K, shapes: { [V in T[K] & string]: Fields<Omit<Extract<T, Record<K, V>>, K>> }): Check<T> => (v) => {
  const name = typeof v === 'object' && v !== null ? (v as Record<string, unknown>)[tag] : undefined
  if (typeof name !== 'string' || !Object.hasOwn(shapes, name)) return bad()
  const fields = (shapes as unknown as Record<string, Fields<object>>)[name]!
  return { [tag]: name, ...object(fields)(v) } as T
}

// ---------- The game's own shapes ----------

const place: Check<Vec3> = object({ x: number(-1000, 1000), y: number(-1000, 1000), z: number(-1000, 1000) })
const seat = oneOf<Seat>('driver', 'passenger')
const meaning = oneOf<PingMeaning>('go', 'danger', 'enemy', 'loot', 'defend')
const upgrade = oneOf(...keysOf(UPGRADES))
const stack = oneOf(...keysOf(UPGRADES), ...keysOf(SUPPLIES), ...keysOf(SALVAGE), ...keysOf(ROCKET_PARTS))
const recipe = oneOf(...keysOf(RECIPES))
const tech = oneOf(...keysOf(RESEARCH))
const slot = oneOf<GunSlot>('magazine', 'sight', 'muzzle')
const suitSlot = oneOf<SuitSlot>(...SUIT.slots)

const container = tagged<Container, 'in'>('in', {
  backpack: {}, truckHold: {}, ground: {}, cargoHold: { module: id() }, entity: { id: id() },
})
const order = tagged<UnitOrder, 'do'>('do', {
  idle: {}, drop: {}, repairTruck: {}, move: { to: place }, gather: { wreckage: id() }, fetch: { item: id() }, attack: { target: id() },
})
const standing = tagged<Extract<Command, { type: 'setStandingOrder' }>['order'], 'do'>('do', { hold: {}, gather: {}, patrol: { points: listOf(place, 8) } })
const repairable = tagged<Extract<Command, { type: 'repair' }>['what'], 'the'>('the', { truck: {}, module: { id: id() } })
const wants: Check<BuildRequest['wants']> = (v) =>
  typeof v === 'object' && v !== null && 'make' in v ? object({ make: recipe })(v) : object({ research: tech })(v)

export const input: Check<Input> = object({
  seq: whole(0, Number.MAX_SAFE_INTEGER),
  forward: number(-1, 1), right: number(-1, 1), // any more and you could run faster than allowed
  yaw: number(-1e6, 1e6), pitch: number(-Math.PI / 2, Math.PI / 2),
  jump: bool, fire: bool, aim: bool, sprint: bool,
})

const COMMANDS: { [T in CommandType]: Fields<Omit<Extract<Command, { type: T }>, 'type'>> } = {
  chat: { text: text(200) },
  pingMap: { meaning, at: place, follows: orNull(id()) },
  pingAim: { meaning },
  requestBuild: { wants },
  lockJob: { job: id(), locked: bool },
  enterCab: { seat },
  switchSeat: {},
  leaveCab: {},
  moveStack: { item: stack, count: whole(1, 100_000), from: container, to: container },
  moveGear: { gear: id(), from: container, to: container },
  equip: { gear: id() },
  fitUpgrade: { gear: id(), upgrade },
  removeUpgrade: { gear: id(), slot },
  fitSuitUpgrade: { upgrade },
  removeSuitUpgrade: { slot: suitSlot },
  reload: {},
  useResupplyPack: {},
  repair: { what: repairable },
  mountTurret: { module: id() },
  leaveTurret: {},
  revive: { player: text(64) },
  orderUnits: { units: listOf(id(), 200), order },
  orderTruck: { to: orNull(place) },
  setStandingOrder: { order: standing },
  fabricate: { recipe },
  buildModule: { module: oneOf(...keysOf(MODULES)), slot: place },
  deconstructModule: { module: id() },
  expandTruck: {},
  research: { tech },
  cancelJob: { job: id() },
  dismissRequest: { request: id() },
  deploy: {},
  buildHull: {},
  installPart: { part: oneOf(...keysOf(ROCKET_PARTS)) },
  restartCountdown: {},
  boardRocket: {},
  leaveRocket: {},
}

export const command: Check<Command> = tagged<Command, 'type'>('type', COMMANDS as never)

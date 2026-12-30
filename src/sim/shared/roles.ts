// What each Role may do in a 3v3 with strict Roles, asked the same way by the server, the browser and computer players.
// A Player without a Role is in a match where anyone does anything.

import { buildingOf, bodyOf, kindOf, type BodyKind, type BuildingKind } from '../content/kinds.ts'
import type { Item } from '../content/items.ts'
import { BRANCH_NAMES, talentOf, type Branch } from '../content/talents.ts'
import type { PlayerId, TeamId } from '../basics.ts'
import type { Order } from '../orders.ts'

/** Each Role has the Branch of the same name, and buys from that alone. */
export type Role = Branch

type Rule = { by: readonly Role[]; /** Said after "can". */ does: string } | 'everyone'

/**
 * Whose job each Order is. Moving and attacking are everyone's: they're only ever for the sender's own Units, and each Role has only its own kind.
 * Training depends on what's trained, and a talent on its Branch.
 */
const RULES: Readonly<Record<Order['type'], Rule>> = {
  move: 'everyone', attackMove: 'everyone', attack: 'everyone', stop: 'everyone', hold: 'everyone',
  gift: 'everyone', ask: 'everyone', askDefense: 'everyone', answer: 'everyone', unask: 'everyone',
  talent: 'everyone', train: 'everyone',

  cast: { by: ['hero'], does: 'use abilities' },
  buyGear: { by: ['hero'], does: 'buy items' },
  sellGear: { by: ['hero'], does: 'sell items' },
  pressGear: { by: ['hero'], does: 'use items' },

  upgrade: { by: ['army'], does: 'upgrade Units' },
  formation: { by: ['army'], does: 'change formations' },
  rally: { by: ['army'], does: 'set where Units gather' },
  /** Only what they ordered themselves. */
  untrain: { by: ['army', 'engineer'], does: 'cancel training' },

  build: { by: ['engineer'], does: 'build' },
  line: { by: ['engineer'], does: 'build' },
  remove: { by: ['engineer'], does: 'remove buildings' },
  repair: { by: ['engineer'], does: 'repair' },
  clearWreck: { by: ['engineer'], does: 'clear Wreckage' },
  work: { by: ['engineer'], does: 'build and repair' },
  handIn: { by: ['engineer'], does: 'carry goods' },
  trade: { by: ['engineer'], does: 'carry goods' },
  pickUp: { by: ['engineer'], does: 'carry goods' },
  make: { by: ['engineer'], does: 'make Walls' },
}

const only = (by: readonly Role[], does: string): string => `Only your Team's ${by.map((role) => BRANCH_NAMES[role]).join(' and ')} can ${does}`

/** Why this isn't theirs to ask for, saying whose job it is, or null. */
export function whyNotYours(role: Role | null, order: Order): string | null {
  if (role === null) return null
  if (order.type === 'talent') {
    const { branch } = talentOf(order.talent)
    return branch === role ? null : only([branch], 'buy that talent')
  }
  if (order.type === 'train') return trains(role, order.kind) ? null : only([trainerOf(order.kind)], `train ${bodyOf(order.kind).name}s`)
  const rule = RULES[order.type]
  return rule === 'everyone' || rule.by.includes(role) ? null : only(rule.by, rule.does)
}

/** Whether an Order that depends on nothing but its type is theirs: what a menu, a key or a click is for. */
export function mayDo(role: Role | null, type: Exclude<Order['type'], 'talent' | 'train'>): boolean {
  const rule = RULES[type]
  return role === null || rule === 'everyone' || rule.by.includes(role)
}

const trainerOf = (kind: BodyKind): Role => (bodyOf(kind).role === 'army' ? 'army' : 'engineer')
export const trains = (role: Role | null, kind: BodyKind): boolean => role === null || trainerOf(kind) === role

/** Where someone may train: their Team's Core and their own Barracks. With Roles the Army has every Barracks of its Team, and an Engineer's Builders come from the Core. */
export function trainsAt({ id, team, role }: { id: PlayerId; team: TeamId; role: Role | null }, building: { team: TeamId | null; owner: PlayerId | null }): boolean {
  if (building.team !== team || role === 'hero') return false
  return building.owner === null || role === 'army' || (role === null && building.owner === id)
}

/** Whether what they train takes up the army's room. Without Roles, everything does. */
export const needsRoom = (role: Role | null, kind: BodyKind): boolean => role === null || trainerOf(kind) === 'army'

/** Whether they have an army: its Units at the start, all its room, and every Barracks to train it in. */
export const leadsUnits = (role: Role | null): boolean => role === null || role === 'army'

/** Relics are for whoever has a Shop to go with them. */
export const takesRelics = (role: Role | null): boolean => role === null || role === 'hero'

/** Whether its Tower needs nothing brought to it. With Roles, defending a base takes a factory. */
const shootsForNothing = (kind: BuildingKind): boolean => {
  const stats = kindOf(kind)
  return stats.shape === 'building' && stats.attack !== undefined && stats.shoots === undefined
}

/** Why nobody can build one in this game, or null. */
export const whyNotInRoles = (role: Role | null, kind: BuildingKind): string | null =>
  role !== null && shootsForNothing(kind) ? 'With Roles, every Tower needs a Belt that brings it arrows or shells' : null

/** With Roles, what a Tower shoots comes by Belt and never by hand (Peter, 30 Dec). */
export const onlyByBelt = (role: Role | null, kind: BuildingKind, item: Item): boolean => role !== null && buildingOf(kind).shoots === item

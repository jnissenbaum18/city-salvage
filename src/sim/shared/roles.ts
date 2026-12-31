// What each Role may do in a 3v3 with strict Roles, asked the same way by the server, the browser and computer players.
// A Player without a Role is in a match where anyone does anything.

import { bodyOf, type BodyKind } from '../content/kinds.ts'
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
  gift: 'everyone', ask: 'everyone', askDefense: 'everyone', answer: 'everyone', unask: 'everyone', signal: 'everyone',
  talent: 'everyone', train: 'everyone',

  cast: { by: ['hero', 'army'], does: 'use abilities' },
  buyGear: { by: ['hero'], does: 'buy items' },
  sellGear: { by: ['hero'], does: 'sell items' },
  pressGear: { by: ['hero'], does: 'use items' },
  open: { by: ['hero'], does: 'open chests' },
  recall: { by: ['hero'], does: 'recall' },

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

/** Finds are for whoever has a Champion to walk there. */
export const takesFinds = (role: Role | null): boolean => hasChampion(role)

/** Whether they have a Champion on the map. With Roles only the Hero does. */
export const hasChampion = (role: Role | null): boolean => role === null || role === 'hero'

/** A text about someone's Champion, for whoever has Builders to do what a Champion would. */
export const inWordsOf = (role: Role | null, text: string): string => (hasChampion(role) ? text : text.replaceAll('your Champion', 'one of your Builders'))

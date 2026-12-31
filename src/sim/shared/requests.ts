// Team requests, as the server and the browser both work them out: who could answer one, what somebody is short of, and what has to stand
// before a good can be made.

import type { PlayerId, TeamId } from '../basics.ts'
import type { GearId } from '../content/gear.ts'
import { FUELS, GOODS, ITEMS, type Good, type Item } from '../content/items.ts'
import { buildingOf, makerOf, type BodyKind, type BuildingKind } from '../content/kinds.ts'
import type { UnitKind } from '../content/upgrades.ts'
import type { Price } from './prices.ts'
import type { Role } from './roles.ts'

/** What can be asked for, besides defense. Gold is a Player's own, and a teammate can give some. */
export const NEEDS = ['gold', ...GOODS] as const
export type Need = (typeof NEEDS)[number]
/** All that a request can be for. Null is defense of a place, and an attack on one comes from a signal (systems/signals.ts). */
export type Want = Need | 'attack' | null
/** Whether it's for something to have, and not for coming to a place. */
export const isNeed = (want: Want): want is Need => want !== null && want !== 'attack'

/** What it's for. It's named and never written out, so nobody can put words on a teammate's screen. */
export type Purpose =
  | { type: 'train'; kind: BodyKind }
  | { type: 'build'; kind: BuildingKind }
  /** `which` of the three, from 0. */
  | { type: 'upgrade'; kind: UnitKind; which: number }
  | { type: 'gear'; gear: GearId }

/** One Player's part of a request. For defense and an attack there's nothing to count. */
export type Ask = { by: PlayerId; count: number; for: Purpose | null }

type Person = { id: PlayerId; team: TeamId; ai: boolean; connected: boolean; role: Role | null }

/** Whether someone with this Role could do anything about it: only an Engineer makes goods, everyone else can fight, and anyone can give gold. */
export const canHelp = (role: Role | null, need: Want): boolean =>
  role === null || need === 'gold' || (isNeed(need) ? role === 'engineer' : role !== 'engineer')

/** Whether this one would answer. Computer players give gold and fight, but don't make goods for anyone yet. */
export const answers = ({ ai, connected, role }: Pick<Person, 'ai' | 'connected' | 'role'>, need: Want): boolean =>
  canHelp(role, need) && (ai ? !isNeed(need) || need === 'gold' : connected)

/** Who on their Team could answer them: everyone else, and with Roles whoever's job it is. */
export const helpersOf = <P extends Person>(players: Iterable<P>, me: Person, need: Want): P[] =>
  [...players].filter((it) => it.team === me.team && it.id !== me.id && answers(it, need))

/** Why there's no point in asking, or null. */
export function whyNotAsk(players: Iterable<Person>, me: Person, need: Want): string | null {
  const all = [...players]
  if (helpersOf(all, me, need).length) return null
  const others = all.filter((it) => it.team === me.team && it.id !== me.id)
  return others.length && !others.some((it) => canHelp(it.role, need)) ? "That's your own job" : 'Nobody to ask: computer teammates only help with gold and defense'
}

/** Two people who want the same building mean one of it. Anything else is each Player's own. */
export const askKey = ({ by, for: purpose }: Pick<Ask, 'by' | 'for'>): string =>
  purpose?.type === 'build' ? `build ${purpose.kind}` : `${by} ${JSON.stringify(purpose)}`

/** How many in all, with what two of them want once counted once. */
export function inAll<A extends Ask>(asks: readonly A[], count: (ask: A) => number): number {
  const most = new Map<string, number>()
  for (const ask of asks) most.set(askKey(ask), Math.max(most.get(askKey(ask)) ?? 0, count(ask)))
  return [...most.values()].reduce((sum, it) => sum + it, 0)
}

/** What to ask teammates for: every good that's missing, or gold if that's all that is. */
export function shortOf(price: Price, gold: number, goods: Readonly<Record<Good, number>>): Need[] {
  const short: Need[] = GOODS.filter((good) => goods[good] < price[good])
  return short.length || gold >= price.gold ? short : ['gold']
}

/** The buildings still missing before this can be made, from the first of the chain to the last. */
export function stillToBuild(item: Item, stands: (kind: BuildingKind) => boolean): BuildingKind[] {
  const missing: BuildingKind[] = []
  const looked = new Set<Item>()
  const look = (it: Item): void => {
    const maker = makerOf(it)
    if (!maker || looked.has(it)) return
    looked.add(it)
    const { from, burns } = buildingOf(maker).makes!
    for (const part of ITEMS) if (from[part]) look(part)
    const fires = FUELS.map((fuel) => makerOf(fuel.item)).some((kind) => kind && stands(kind))
    if (burns !== undefined && !fires) look('coal')
    if (!stands(maker)) missing.push(maker)
  }
  look(item)
  return missing
}

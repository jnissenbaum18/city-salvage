// The Shop at the Core, where Gear is bought, combined and sold. Who may buy what, and what it leaves to pay, worked out the same way
// by the server, the browser and computer players.

import { distance, type Point } from '../basics.ts'
import { GEAR, isFound, SHOP, SUGGESTED, TIERS, type GearId, type Goods, type Held, type TierRules } from '../content/gear.ts'
import type { HeroKind } from '../content/heroes.ts'
import type { Good } from '../content/items.ts'
import type { Known } from './known.ts'
import { addPrice, priced, whyShort, type Price } from './prices.ts'

export type Shopper = {
  near: boolean
  /** Whether their Team has a Forge standing. */
  forge: boolean
  gold: number
  goods: Readonly<Record<Good, number>>
  held: readonly Held[]
  /** Strong Relics being carried, each in one of the places. */
  relics: number
  /** Whether a strong Relic is in the Team's Core. */
  opened: boolean
}

/** While it's down a Champion counts as beside its Core, which is where it comes back. */
export const nearShop = (champion: Point | null, core: Point | null): boolean =>
  core !== null && (champion === null || distance(champion, core) <= SHOP.within)

export function shopperFrom({ view, buildings, champion }: Known): Shopper {
  const { you, base } = view
  const ours = buildings.filter((it) => it.team === you.team)
  return {
    near: nearShop(champion, ours.find((it) => it.kind === 'core') ?? null),
    forge: ours.some((it) => it.kind === 'forge' && it.built),
    gold: you.gold, goods: base, held: you.gear, relics: you.relics, opened: base.relics > 0,
  }
}

const AWAY = 'Your Champion has to be beside your Core'

export const rulesFor = (gear: GearId): TierRules => TIERS[GEAR[gear].tier]

/**
 * The goods that open a piece, on top of its own: the steel of a top one. With a strong Relic in the Core (`opened`) it's nothing, for every
 * Player on the Team.
 */
export const openedBy = (gear: GearId, opened = false): Goods => (opened ? {} : rulesFor(gear).goods)

/** What a piece costs by itself, without its parts. */
export function ownPrice(gear: GearId, opened = false): Price {
  const price = priced({ gold: GEAR[gear].gold, ...GEAR[gear].goods })
  addPrice(price, priced({ gold: 0, ...openedBy(gear, opened) }))
  return price
}

export type Deal = {
  /** All that's left to pay: its own gold and goods, and those of every part that's missing. */
  price: Price
  /** Places in `held` of the parts it uses up, and of their parts. */
  uses: number[]
  /** What is made along the way, itself last, in an order that works. */
  steps: GearId[]
}

/** What buying it now would take. Whatever part is missing is bought along with it (Peter, 31 Dec). */
export function dealFor(held: readonly Held[], gear: GearId, opened = false): Deal {
  const uses: number[] = []
  const steps: GearId[] = []
  const price = priced({ gold: 0 })
  const make = (it: GearId): void => {
    for (const part of GEAR[it].from) {
      const at = held.findIndex((one, i) => one.gear === part && !uses.includes(i))
      if (at >= 0) uses.push(at)
      else make(part)
    }
    steps.push(it)
    addPrice(price, ownPrice(it, opened))
  }
  make(gear)
  return { price, uses, steps }
}

export const countHeld = (held: readonly Held[], gear: GearId): number => held.filter((it) => it.gear === gear).length

/** Why a Champion can't take one, however it comes by it, or null. `uses` is how many places its parts make, and `relics` how many are taken up by strong Relics. */
export function whyNotHold(held: readonly Held[], gear: GearId, relics: number, uses = 0): string | null {
  return whyEnough(held, gear) ?? whyNoPlace(held, relics - uses)
}

/** Why they can't have another, or null. */
export function whyEnough(held: readonly Held[], gear: GearId): string | null {
  const { most } = rulesFor(gear)
  if (countHeld(held, gear) < most) return null
  return most === 1 ? 'You have it already' : `You have ${most} already`
}

/** Why there's no place left, or null. */
export const whyNoPlace = (held: readonly Held[], relics: number): string | null =>
  held.length + relics >= SHOP.holds ? `You can only hold ${SHOP.holds}. Combine or sell some first` : null

/** The parts that are missing come with it, and never need a place of their own. */
export function whyNotGear({ near, forge, gold, goods, held, relics, opened }: Shopper, gear: GearId): string | null {
  if (isFound(gear)) return 'Found in a Camp, and never sold'
  const { price, uses } = dealFor(held, gear, opened)
  const why = whyNotHold(held, gear, relics, uses.length)
  if (why) return why
  if (!near) return AWAY
  if (rulesFor(gear).forge && !forge) return 'Needs a Forge, an Engineer building'
  return whyShort(gold, goods, price)
}

export const whyNotSell = ({ near }: Pick<Shopper, 'near'>): string | null => (near ? null : AWAY)

/** The gold that selling it gives. */
export const worthOf = ({ gear, paid }: Held): number => GEAR[gear].sells ?? Math.floor(paid * SHOP.sellsFor)

/** The top piece a Player is after: the one they pinned, or else the first suggested for their hero that they don't have. */
export function goalFor(hero: HeroKind, held: readonly Held[], pinned: GearId | null = null): GearId | null {
  if (pinned && countHeld(held, pinned) === 0) return pinned
  return SUGGESTED[hero].find((gear) => countHeld(held, gear) === 0) ?? null
}

/**
 * What to buy next on the way to one: the biggest step that can be paid for now, wherever they stand, with the parts it's missing. With
 * none, the first there's a place for, which is what to save for.
 */
export function nextToward(shopper: Shopper, goal: GearId): GearId {
  const { held, relics } = shopper
  const { steps } = dealFor(held, goal)
  const can = steps.filter((gear) => !whyNotGear({ ...shopper, near: true }, gear))
  const size = (gear: GearId): number => Object.keys(TIERS).indexOf(GEAR[gear].tier)
  return can.reduce<GearId | null>((best, gear) => (!best || size(gear) > size(best) ? gear : best), null)
    ?? steps.find((gear) => !whyNotHold(held, gear, relics, dealFor(held, gear).uses.length)) ?? steps[0]!
}

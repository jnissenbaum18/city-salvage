// The Shop at the Core, where Gear is bought, combined and sold. Who may buy what, and what it leaves to pay, worked out the same way
// by the server, the browser and computer players.

import { distance, type Point } from '../basics.ts'
import { GEAR, SHOP, SUGGESTED, TIERS, type GearId, type Goods, type Held, type TierRules } from '../content/gear.ts'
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
    gold: you.gold, goods: base, held: you.gear,
  }
}

const AWAY = 'Your Champion has to be beside your Core'

export const rulesFor = (gear: GearId): TierRules => TIERS[GEAR[gear].tier]

/**
 * The goods that open a piece, on top of its own. Relics don't exist yet, so for a top one it's always the steel. Once they do, a strong one in
 * the Team's Core makes this nothing, for every Player on the Team: put whether it's there in Shopper, and ask about it here.
 */
export const openedBy = (gear: GearId): Goods => rulesFor(gear).goods

export type Deal = {
  /** What's left to pay, for everything missing at once. */
  price: Price
  /** Places in `held` of the parts it uses up. */
  uses: number[]
}

/** What buying it now would take, with the parts already held. */
export function dealFor(held: readonly Held[], gear: GearId): Deal {
  const price = priced({ gold: 0 })
  const uses: number[] = []
  const make = (id: GearId): void => {
    for (const part of GEAR[id].from) {
      const at = held.findIndex((it, i) => it.gear === part && !uses.includes(i))
      if (at >= 0) uses.push(at)
      else make(part)
    }
    addPrice(price, priced({ gold: GEAR[id].gold, ...GEAR[id].goods }))
    addPrice(price, priced({ gold: 0, ...openedBy(id) }))
  }
  make(gear)
  return { price, uses }
}

export const countHeld = (held: readonly Held[], gear: GearId): number => held.filter((it) => it.gear === gear).length

/** Why a Champion can't take one, however it comes by it, or null. `uses` is how many places its parts make. */
export function whyNotHold(held: readonly Held[], gear: GearId, uses = 0): string | null {
  const { most } = rulesFor(gear)
  if (countHeld(held, gear) >= most) return most === 1 ? 'You have it already' : `You have ${most} already`
  if (held.length - uses >= SHOP.holds) return `You can only hold ${SHOP.holds}. Combine or sell some first`
  return null
}

export function whyNotGear({ near, forge, gold, goods, held }: Shopper, gear: GearId): string | null {
  const { price, uses } = dealFor(held, gear)
  const why = whyNotHold(held, gear, uses.length)
  if (why) return why
  if (!near) return AWAY
  if (rulesFor(gear).forge && !forge) return 'Needs a Forge, an Engineer building'
  return whyShort(gold, goods, price)
}

export const whyNotSell = ({ near }: Pick<Shopper, 'near'>): string | null => (near ? null : AWAY)

/** The gold that selling it gives. */
export const worthOf = ({ paid }: Held): number => Math.floor(paid * SHOP.sellsFor)

/** The top piece a Player is after: the one they pinned, or else the first suggested for their hero that they don't have. */
export function goalFor(hero: HeroKind, held: readonly Held[], pinned: GearId | null = null): GearId | null {
  if (pinned && countHeld(held, pinned) === 0) return pinned
  return SUGGESTED[hero].find((gear) => countHeld(held, gear) === 0) ?? null
}

/**
 * What to buy next on the way to one: the biggest step that can be bought now, wherever they stand. With none,
 * the first that's missing, which is what to save for.
 */
export function nextToward(shopper: Shopper, goal: GearId): GearId {
  const { held } = shopper
  const used = new Set<number>()
  const steps: GearId[] = []
  /** Everything still to be made for it, in the order to make it. */
  const missing = (gear: GearId): void => {
    for (const part of GEAR[gear].from) {
      const at = held.findIndex((it, i) => it.gear === part && !used.has(i))
      if (at >= 0) used.add(at)
      else missing(part)
    }
    steps.push(gear)
  }
  missing(goal)
  const can = steps.filter((gear) => !whyNotGear({ ...shopper, near: true }, gear))
  const size = (gear: GearId): number => Object.keys(TIERS).indexOf(GEAR[gear].tier)
  return can.reduce<GearId | null>((best, gear) => (!best || size(gear) > size(best) ? gear : best), null) ?? steps[0]!
}

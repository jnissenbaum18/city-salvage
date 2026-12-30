// The shop at the Core: Relics, and Gear as its best. Who may buy what, asked the same way by the server, the browser and computer players.

import { distance, type Point } from '../basics.ts'
import type { Good } from '../content/items.ts'
import { RELICS, type Held, type RelicId } from '../content/relics.ts'
import { TUNING } from '../content/tuning.ts'
import type { Known } from './known.ts'
import { gearPrice, priced, whyShort, type GearKind, type Price } from './prices.ts'

export type Shopper = {
  near: boolean
  /** Whether their Team has a Forge standing. */
  forge: boolean
  gold: number
  goods: Readonly<Record<Good, number>>
  gear: Readonly<Record<GearKind, number>>
  relics: readonly Held[]
}

/** While it's down a Champion counts as beside its Core, which is where it comes back. */
export const nearShop = (champion: Point | null, core: Point | null): boolean =>
  core !== null && (champion === null || distance(champion, core) <= TUNING.shop.within)

export function shopperFrom({ view, buildings, champion }: Known): Shopper {
  const { you, base } = view
  const ours = buildings.filter((it) => it.team === you.team)
  return {
    near: nearShop(champion, ours.find((it) => it.kind === 'core') ?? null),
    forge: ours.some((it) => it.kind === 'forge' && it.built),
    gold: you.gold, goods: base, gear: you.gear, relics: you.relics,
  }
}

const AWAY = 'Your Champion has to be beside your Core'

export const needsForge = (level: number): boolean => level >= TUNING.gear.withoutForge

/** Why the next level can't be bought now, or null. */
export function whyNotGear({ near, forge, gold, goods, gear }: Shopper, kind: GearKind): string | null {
  const price = gearPrice(kind, gear[kind])
  if (!price) return 'Already the best there is'
  if (!near) return AWAY
  if (needsForge(gear[kind]) && !forge) return 'Better Gear needs a Forge, an Engineer building'
  return whyShort(gold, goods, price)
}

/** Why a Champion can't take one, however it comes by it, or null. */
export function whyNotHold(relics: readonly Held[], relic: RelicId): string | null {
  if (relics.some((held) => held.relic === relic)) return 'You have it already'
  if (relics.length >= TUNING.shop.holds) return `You can only hold ${TUNING.shop.holds} Relics. Sell one first`
  return null
}

export const relicPrice = (relic: RelicId): Price => priced({ gold: RELICS[relic].gold })

export function whyNotRelic({ near, gold, goods, relics }: Shopper, relic: RelicId): string | null {
  return whyNotHold(relics, relic) ?? (near ? whyShort(gold, goods, relicPrice(relic)) : AWAY)
}

export const whyNotSell = ({ near }: Pick<Shopper, 'near'>): string | null => (near ? null : AWAY)

/** The gold that selling it gives. */
export const worthOf = ({ paid }: Held): number => Math.floor(paid * TUNING.shop.sellsFor)

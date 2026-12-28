// What things cost a Player, after talents.

import { GOODS, type Good } from '../content/items.ts'
import { kindOf, type Cost, type Kind } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import type { Picks } from './talents.ts'

export const GEAR = ['weapon', 'armor'] as const
export type GearKind = (typeof GEAR)[number]

export type Price = { gold: number } & Record<Good, number>

export const priced = ({ gold, stone = 0, planks = 0, steel = 0 }: Cost): Price => ({ gold, stone, planks, steel })

export function priceOf(picks: Picks, kind: Kind): Price {
  const stats = kindOf(kind)
  const full = priced(stats.cost ?? { gold: 0 })
  const { prices } = TUNING
  if (stats.shape === 'building') {
    let times = 1
    if (picks.includes('thrifty')) times *= prices.thrifty
    if (picks.includes('masterBuilder')) times *= prices.masterBuilder
    if (times === 1) return full
    const cut = { gold: Math.max(1, Math.round(full.gold * times)) } as Price
    for (const good of GOODS) cut[good] = Math.ceil(full[good] * times)
    return cut
  }
  return stats.role === 'army' && picks.includes('drill') ? { ...full, gold: Math.max(1, Math.round(full.gold * prices.drill)) } : full
}

/** The next level of a weapon or armor, or null at the best. */
export function gearPrice(gear: GearKind, level: number): Price | null {
  const next = level + 1
  const { price, best } = TUNING.gear
  if (next > best.level) return null
  if (next === best.level) return priced({ gold: best.gold, steel: best.steel })
  const goods = price.goods * next
  return priced(gear === 'weapon' ? { gold: price.gold * next, stone: goods } : { gold: price.gold * next, planks: goods })
}

/** The less of two prices, in each thing. */
export function lesserPrice(a: Price, b: Price): Price {
  const less = { gold: Math.min(a.gold, b.gold) } as Price
  for (const good of GOODS) less[good] = Math.min(a[good], b[good])
  return less
}

export const repairShare = (picks: Picks): number => (picks.includes('salvageCrews') ? TUNING.building.salvage : TUNING.building.repair)

/** What putting Wreckage right costs. */
export function repairPrice(picks: Picks, kind: Kind): Price {
  const share = repairShare(picks)
  const price = priceOf(picks, kind)
  const part = { gold: Math.ceil(price.gold * share) } as Price
  for (const good of GOODS) part[good] = Math.ceil(price[good] * share)
  return part
}

/** What's missing, in words, or null. */
export function whyShort(gold: number, store: Readonly<Record<Good, number>>, price: Price): string | null {
  if (gold < price.gold) return `Not enough gold: ${price.gold} needed`
  for (const good of GOODS) if (store[good] < price[good]) return `Not enough ${good}: ${price[good]} needed`
  return null
}

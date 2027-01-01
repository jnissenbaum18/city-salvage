// What things cost a Player, after talents.

import { eachGood, GOODS, ITEM_NAMES, type Good } from '../content/items.ts'
import { bodyOf, kindOf, type BodyKind, type Cost, type Kind } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import { UPGRADED } from '../content/upgrades.ts'
import type { Role } from './roles.ts'
import type { Picks } from './talents.ts'
import { boughtOf, isUnitKind, type Upgrades } from './upgrades.ts'

export type Price = { gold: number } & Record<Good, number>

export const priced = (cost: Cost): Price => ({ gold: cost.gold, ...eachGood((good) => cost[good] ?? 0) })

/** Several at once. */
export function addPrice(total: Price, price: Price, times = 1): void {
  total.gold += price.gold * times
  for (const good of GOODS) total[good] += price[good] * times
}

/** For a Unit, also with its owner's upgrades, which can change what each one costs. */
export function priceOf(picks: Picks, kind: Kind, upgrades: Upgrades = {}): Price {
  const stats = kindOf(kind)
  const upgraded = isUnitKind(kind) && boughtOf(upgrades, kind) > 0 ? UPGRADED[kind]?.cost : undefined
  const full = priced(upgraded ?? stats.cost ?? { gold: 0 })
  const { prices } = TUNING
  if (stats.shape === 'building') {
    let times = 1
    if (picks.includes('thrifty')) times *= prices.thrifty
    if (picks.includes('masterBuilder')) times *= prices.masterBuilder
    if (times === 1) return full
    const cut = { gold: full.gold && Math.max(1, Math.round(full.gold * times)) } as Price
    for (const good of GOODS) cut[good] = Math.ceil(full[good] * times)
    return cut
  }
  return stats.role === 'army' && picks.includes('drill') ? { ...full, gold: Math.max(1, Math.round(full.gold * prices.drill)) } : full
}

/** With no Builders left, alive or in training, an Engineer's next one costs nothing: they have nobody else to work for them. */
export const trainingPrice = (role: Role | null, picks: Picks, kind: BodyKind, upgrades: Upgrades, builders: number): Price =>
  role !== null && builders === 0 && bodyOf(kind).role === 'builder' ? priced({ gold: 0 }) : priceOf(picks, kind, upgrades)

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
  for (const good of GOODS) if (store[good] < price[good]) return `Not enough ${ITEM_NAMES[good]}: ${price[good]} needed`
  return null
}

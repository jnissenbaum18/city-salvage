// The Build and Army menus, and their letters.

import type { BodyKind, BuildingKind } from '../sim/content/kinds.ts'
import { bodyOf, buildingOf } from '../sim/content/kinds.ts'
import { talentOf } from '../sim/content/talents.ts'
import type { Known } from '../sim/shared/known.ts'
import { priceOf, whyShort, type Price } from '../sim/shared/prices.ts'
import { whyLocked } from '../sim/shared/talents.ts'

export type MenuName = 'build' | 'army'

/** `only` letters work just while their menu is open, because they mean something else the rest of the time. */
type Key<K> = { kind: K; key: string; only?: true }

export const BUILD_KEYS: readonly Key<BuildingKind>[] = [
  { kind: 'goldMine', key: 'g' },
  { kind: 'barracks', key: 'k' },
  { kind: 'house', key: 'h' },
  { kind: 'tower', key: 't' },
  { kind: 'wall', key: 'l' },
  { kind: 'belt', key: 'c' },
  { kind: 'quarry', key: 'u' },
  { kind: 'masonry', key: 'n' },
  { kind: 'lumberCamp', key: 'm' },
  { kind: 'sawmill', key: 'j' },
  { kind: 'splitter', key: 'v', only: true },
  { kind: 'fletcher', key: 'f', only: true },
  { kind: 'archerTower', key: 's', only: true },
  { kind: 'underpass', key: 'p', only: true },
  { kind: 'steelworks', key: 'd', only: true },
  { kind: 'storage', key: 'o' },
]

export const TRAIN_KEYS: readonly Key<BodyKind>[] = [
  { kind: 'grunt', key: 'z' },
  { kind: 'builder', key: 'd', only: true },
]

export type Offer =
  | { menu: 'build'; kind: BuildingKind; key: string; only: boolean; name: string; price: Price; locked: string | null; short: string | null }
  | { menu: 'army'; kind: BodyKind; key: string; only: boolean; name: string; price: Price; locked: string | null; short: string | null }

export function offersFor(known: Known): Offer[] {
  const { picks } = known.me
  const { view } = known
  const offers: Offer[] = []
  for (const { kind, key, only } of BUILD_KEYS) {
    const price = priceOf(picks, kind)
    offers.push({
      menu: 'build', kind, key, only: only === true, name: buildingOf(kind).name, price,
      locked: whyLocked(picks, kind),
      short: whyShort(view.you.gold, view.base, price),
    })
  }
  const barracks = known.buildings.some((it) => it.kind === 'barracks' && it.owner === view.you.player && it.built)
  for (const { kind, key, only } of TRAIN_KEYS) {
    const { role, name, population = 0 } = bodyOf(kind)
    const price = priceOf(picks, kind)
    const engineer = picks.some((id) => talentOf(id).branch === 'engineer')
    offers.push({
      menu: 'army', kind, key, only: only === true, name, price,
      locked: role === 'builder' && !engineer ? 'Needs the first Engineer talent (Tab)' : null,
      short: !barracks
        ? 'You need a finished Barracks first'
        : whyShort(view.you.gold, view.base, price) ??
          (view.you.population + population > view.you.populationRoom ? 'No room: build a House, or raise your Team level' : null),
    })
  }
  return offers
}

export function priceText({ gold, stone, planks, steel }: Price): string {
  const parts: string[] = []
  if (gold) parts.push(`${gold} gold`)
  if (stone) parts.push(`${stone} stone`)
  if (planks) parts.push(`${planks} planks`)
  if (steel) parts.push(`${steel} steel`)
  return parts.join(', ')
}

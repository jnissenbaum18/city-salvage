// Upgrades on the screen: the square beside each Unit in the training list, what it says, and the marks for the ones you have.

import { GOODS } from '../sim/content/items.ts'
import { bodyOf } from '../sim/content/kinds.ts'
import { MOST_UPGRADES, UNIT_KINDS, type UnitKind, type Upgrade } from '../sim/content/upgrades.ts'
import type { Known } from '../sim/shared/known.ts'
import { priceOf, type Price } from '../sim/shared/prices.ts'
import { whyUntrainable } from '../sim/shared/talents.ts'
import { boughtOf, nextUpgrade, saysOf, upgradePrice, upgraderFrom, upgradesOf, whyNotUpgrade } from '../sim/shared/upgrades.ts'
import type { Controls } from './controls.ts'
import { el, type Child } from './dom.ts'
import type { Look } from './look.ts'
import { costRow, keyOf, picture, sign, tile } from './pieces.ts'
import { askButton, askState } from './requests.ts'
import { buildingPicture, signOf, type Sign } from './talent-icons.ts'
import { doing, problem, tipped } from './tips.ts'

const SIGNS: Readonly<Record<UnitKind, readonly [Sign, Sign, Sign]>> = {
  grunt: ['sword', 'heart', 'cleave'],
  archer: ['sword', 'heart', 'three'],
  giant: ['sword', 'heart', 'quake'],
  outrider: ['sword', 'heart', 'boot'],
  shieldbearer: ['sword', 'heart', 'shields'],
  healer: ['plus', 'heart', 'hearts'],
  catapult: ['sword', 'heart', 'burst'],
  trebuchet: ['sword', 'heart', 'reach'],
}

export type UpgradeOffer = {
  kind: UnitKind
  bought: number
  /** Null with all of them. */
  next: Upgrade | null
  price: Price | null
  /** They can't train this kind yet, so there's nothing to say about its upgrades. */
  locked: string | null
  forge: boolean
  /** Why it can't be bought now. */
  why: string | null
}

export function upgradeOffers(known: Known): UpgradeOffer[] {
  const upgrader = upgraderFrom(known)
  return UNIT_KINDS.map((kind) => {
    const next = nextUpgrade(upgrader.upgrades, kind)
    return {
      kind, next, bought: boughtOf(upgrader.upgrades, kind), price: next && upgradePrice(next), forge: upgrader.forge,
      locked: whyUntrainable(upgrader.picks, kind, null), why: whyNotUpgrade(upgrader, kind),
    }
  })
}

const COSTS = ['gold', ...GOODS] as const
const pips = (bought: number): HTMLElement => el('span', 'pips', ...Array.from({ length: MOST_UPGRADES }, (_, i) => el('i', i < bought ? 'got' : '')))

/** On a kind's square: a chevron with how many upgrades it has. Null with none. */
export function upgradeMark(bought: number): HTMLElement | null {
  if (!bought) return null
  const made = el('span', 'upgraded')
  made.append(signOf('faster'), bought > 1 ? String(bought) : '')
  return made
}

const nameOf = (upgrade: Upgrade | null, kind: UnitKind): string => upgrade?.name ?? `${bodyOf(kind).name}s: every upgrade`

/** The square to buy the next one, and what goes under it: its price, or the Forge that's missing. */
export function upgradeTile(offer: UpgradeOffer, known: Known, look: Look, key: string, buy: (event: MouseEvent) => void, controls: Pick<Controls, 'askUpgrade' | 'unask'>): [HTMLElement, HTMLElement | null] {
  const { kind, bought, next, price, locked, forge, why } = offer
  const { view, me } = known
  const has = { gold: view.you.gold, goods: view.base }
  const state = locked ? 'far' : !next ? 'all' : why ? 'bad' : 'can'
  const made = tile(`upgrade ${state}`, buy, sign(SIGNS[kind][Math.min(bought, MOST_UPGRADES - 1)]!), !locked && next && keyOf(`⇧${key}`), pips(bought))
  made.dataset['upgrade'] = kind
  tipped(made, nameOf(next, kind), (): Child[] => {
    const later = upgradesOf(kind).slice(bought + 1)
    const had = upgradesOf(kind).slice(0, bought)
    const now = priceOf(me.picks, kind, view.you.upgrades)
    const then = priceOf(me.picks, kind, { ...view.you.upgrades, [kind]: bought + 1 })
    return [
      next && problem(why), next && el('span', '', saysOf(kind, next)), price && costRow(price, has),
      next && COSTS.some((part) => then[part] !== now[part]) && el('span', 'then', `Each ${bodyOf(kind).name} then costs`, costRow(then, null)),
      ...had.flatMap((it) => [el('span', 'had', `Bought: ${it.name}`), !next && el('span', '', saysOf(kind, it))]),
      ...later.map((it, i) => el('span', 'later', el('span', 'plain', `${i ? 'Last' : 'Then'}: ${it.name}`), el('span', '', saysOf(kind, it)), costRow(upgradePrice(it), null))),
      next && !why && doing(`Click to buy (Shift+${key})`),
    ]
  })
  if (locked || !next || !price) return [made, null]
  if (!forge) return [made, tipped(el('span', 'needs-forge', picture(buildingPicture('forge', look))), 'Upgrades need a Forge', () => [problem('Your Team has none. An Engineer builds it')])]
  const cost = costRow(price, has)
  cost.classList.add('slim')
  const ask = askButton(known, price, { type: 'upgrade', kind, which: bought }, { ask: () => controls.askUpgrade(kind), cancel: controls.unask })
  return [el('span', 'askable', made, ask), cost]
}

/** What makes the squares look different, for a panel to know when to draw them again. */
export const upgradeState = ({ kind, bought, locked, forge, why, price }: UpgradeOffer, known: Known): unknown =>
  [kind, bought, locked, forge, why, price && [askState(known, price, { type: 'upgrade', kind, which: bought }), known.view.you.gold < price.gold, ...GOODS.map((good) => known.view.base[good] < price[good])]]

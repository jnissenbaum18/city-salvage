// The few pieces every panel is made of: a square with a picture in it, a bar, and what something costs.

import { GOODS, ITEMS, ITEM_NAMES, type Item } from '../sim/content/items.ts'
import { recipeFor, type Product } from '../sim/content/kinds.ts'
import type { Price } from '../sim/shared/prices.ts'
import { button, el, type Child } from './dom.ts'
import { itemPicture } from './item-shapes.ts'
import { signOf, type Sign } from './talent-icons.ts'

export const capital = (text: string): string => text[0]!.toUpperCase() + text.slice(1)

export const clockText = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

export function picture(src: string, className = ''): HTMLImageElement {
  const made = el('img', className)
  made.src = src
  made.alt = ''
  made.draggable = false
  return made
}

/** Coal and shells are too dark for a dark panel. */
export const itemIcon = (item: Item): HTMLImageElement => picture(itemPicture(item), item === 'coal' || item === 'shell' ? 'item dark' : 'item')

/** The picture of anything that can be made or collected. */
export const productIcon = (made: Product): HTMLElement => (made === 'gold' ? el('i', 'coin') : itemIcon(made))

export function sign(name: Sign): HTMLElement {
  const made = el('span', 'sign')
  made.append(signOf(name))
  return made
}

/** A square. With something to do it's a button. */
export function tile(className: string, act: ((event: MouseEvent) => void) | null, ...children: Child[]): HTMLElement {
  return act ? button(`tile ${className}`, act, ...children) : el('span', `tile ${className}`, ...children)
}

export const keyOf = (key: string): HTMLElement => el('kbd', '', key.toUpperCase())

/** How full something is, 0 to 1. */
export function meter(share: number, className = ''): HTMLElement {
  const fill = el('i')
  fill.style.width = `${Math.round(Math.max(0, Math.min(1, share)) * 100)}%`
  return el('span', `meter ${className}`, fill)
}

export type Purse = { gold: number; goods: Readonly<Record<(typeof GOODS)[number], number>> }

/** What it costs. What you're short of is red. */
export function costRow(price: Price, has: Purse | null): HTMLElement {
  const made = el('span', 'cost')
  for (const part of ['gold', ...GOODS] as const) {
    if (!price[part]) continue
    const short = has !== null && (part === 'gold' ? has.gold : has.goods[part]) < price[part]
    made.append(el('span', short ? 'short' : '', part === 'gold' ? el('i', 'coin') : itemIcon(part), String(price[part])))
  }
  return made
}

/** Pictures of what goes in, an arrow, and what comes out. */
export function recipeRow(made: Product): HTMLElement | null {
  const makes = recipeFor(made)
  if (!makes) return null
  const some = (item: Item, count: number): HTMLElement => el('span', '', itemIcon(item), count > 1 ? String(count) : null)
  return el('span', 'recipe',
    ...ITEMS.filter((item) => makes.from[item]).map((item) => some(item, makes.from[item]!)),
    makes.burns ? sign('flame') : null, sign('reach'), some(makes.item, makes.amount), ITEM_NAMES[makes.item])
}

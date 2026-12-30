// The shop at the Core: the sword and armor, the Relics, and the ones you hold. It can be looked at from anywhere.

import { ABILITIES } from '../sim/content/abilities.ts'
import { GOODS } from '../sim/content/items.ts'
import { RELICS, RELIC_IDS, type RelicId } from '../sim/content/relics.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { Order } from '../sim/orders.ts'
import type { Known } from '../sim/shared/known.ts'
import { GEAR, gearPrice, type GearKind, type Price } from '../sim/shared/prices.ts'
import { waitOf } from '../sim/shared/relics.ts'
import { needsForge, relicPrice, shopperFrom, whyNotGear, whyNotRelic, whyNotSell, worthOf, type Shopper } from '../sim/shared/shop.ts'
import { priceText } from './commands.ts'
import { button, createPanel, el, type Child } from './dom.ts'
import { ownerLook, type Look } from './look.ts'
import { gearName, gearPicture, relicAbout, relicKey, relicLabel, relicPicture } from './relic-pictures.ts'
import { isSimple } from './stamps.ts'
import { buildingPicture, signOf, type Sign } from './talent-icons.ts'

/** Whether anything could be bought right now, where they stand. */
export const canShop = (known: Known): boolean => {
  const shopper = shopperFrom(known)
  return shopper.near && (GEAR.some((gear) => !whyNotGear(shopper, gear)) || RELIC_IDS.some((relic) => !whyNotRelic(shopper, relic)))
}

const label = (key: string | null, text: string, signs: readonly Sign[]): HTMLElement => {
  const made = el('span', 'label', key ? el('u', '', key) : null, el('b', '', text))
  made.append(...signs.map(signOf))
  return made
}

const tip = (name: string, about: string, note: string, why: string | null): HTMLElement =>
  el('span', 'tip', el('b', '', name), el('span', '', about), note ? el('span', '', note) : null, why ? el('em', '', why) : null)

export function createShop(box: HTMLElement, send: (order: Order) => void, close: () => void) {
  const show = createPanel(box)

  /** What's missing of it is red. */
  function cost(price: Price, { gold, goods }: Shopper, more: Child = null): HTMLElement {
    const made = el('span', 'cost')
    for (const part of ['gold', ...GOODS] as const) {
      if (!price[part]) continue
      const short = (part === 'gold' ? gold : goods[part]) < price[part]
      made.append(el('span', short ? 'short' : '', el('i', `icon ${part}`), String(price[part])))
    }
    if (more) made.append(more)
    return made
  }

  function tile(state: 'can' | 'far' | 'got', name: string, says: string, act: () => void, face: HTMLElement, under: HTMLElement, tipOf: HTMLElement): HTMLButtonElement {
    const made = button(`ware ${state}`, act, face, under, tipOf)
    made.setAttribute('aria-label', `${name}: ${says}`)
    return made
  }

  function gear(shopper: Shopper, kind: GearKind, look: Look): HTMLElement {
    const level = shopper.gear[kind]
    const price = gearPrice(kind, level)
    const why = whyNotGear(shopper, kind)
    const gains = `+${Math.round(TUNING.gear.eachLevel * 100)}%`
    const face = el('span', 'face', gearPicture(kind), el('i', '', String(level)), label(null, gains, [kind === 'weapon' ? 'sword' : 'heart']))
    let forge: HTMLElement | null = null
    if (price && needsForge(level) && !shopper.forge) {
      const picture = el('img')
      picture.alt = 'Forge'
      picture.src = buildingPicture('forge', look)
      forge = el('span', 'short forge', picture)
    }
    const name = gearName(kind)
    const about = price ? `${gains} ${kind === 'weapon' ? 'damage' : 'health'}. It has a place of its own, and can't be sold` : 'The best there is'
    const made = tile(!price ? 'got' : why ? 'far' : 'can', name, about, () => send({ type: 'gear', gear: kind }), face,
      price ? cost(price, shopper, forge) : el('span', 'cost', '✓'),
      tip(`${name} ${price ? level + 1 : level}`, about, price ? priceText(price) : '', price ? why : null))
    made.dataset['ware'] = kind
    return made
  }

  const noteOn = (relic: RelicId, known: Known): string => {
    const { ability } = RELICS[relic]
    if (!ability) return ''
    const key = relicKey(relic)!.replace('⇧', 'Shift+')
    return `${key}${ABILITIES[ability].aimed ? ', toward the mouse' : ''}. Every ${Math.round(waitOf(ability, known.me.picks, known.view.you.relics))}s`
  }

  function relicTile(shopper: Shopper, relic: RelicId, known: Known): HTMLElement {
    const { name } = RELICS[relic]
    const got = shopper.relics.some((held) => held.relic === relic)
    const why = whyNotRelic(shopper, relic)
    const { text, signs } = relicLabel(relic)
    const face = el('span', 'face', label(relicKey(relic), text, signs))
    face.prepend(relicPicture(relic))
    const price = relicPrice(relic)
    const made = tile(got ? 'got' : why ? 'far' : 'can', name, relicAbout(relic), () => send({ type: 'buyRelic', relic }), face,
      got ? el('span', 'cost', '✓') : cost(price, shopper),
      tip(name, `${relicAbout(relic)}. ${noteOn(relic, known)}`.trim(), got ? '' : priceText(price), got ? null : why))
    made.dataset['ware'] = relic
    return made
  }

  function heldTiles(shopper: Shopper): HTMLElement[] {
    return Array.from({ length: TUNING.shop.holds }, (_, i) => {
      const held = shopper.relics[i]
      if (!held) return el('span', 'ware none', el('span', 'face'))
      const { name } = RELICS[held.relic]
      const why = whyNotSell(shopper)
      const face = el('span', 'face')
      face.append(relicPicture(held.relic))
      const gives = el('span', 'cost', el('span', '', el('i', 'icon gold'), `+${worthOf(held)}`))
      const made = tile(why ? 'far' : 'can', name, `sell for ${worthOf(held)} gold`, () => send({ type: 'sellRelic', relic: held.relic }), face, gives,
        tip(`Sell ${name}`, `Gives back ${worthOf(held)} gold`, '', why))
      made.dataset['held'] = held.relic
      return made
    })
  }

  function draw(known: Known): void {
    const { view, me } = known
    const shopper = shopperFrom(known)
    const { near, forge, gear: levels, relics } = shopper
    const look = ownerLook(view, view.you.team, me.id)
    const focused = box.contains(document.activeElement) ? { ...(document.activeElement as HTMLElement).dataset } : null
    // gold changes all the time, so only what it changes counts
    const short = [...GEAR.map((kind) => gearPrice(kind, levels[kind])), ...RELIC_IDS.map(relicPrice)]
      .map((price) => price && [shopper.gold < price.gold, ...GOODS.map((good) => shopper.goods[good] < price[good])].map(Number).join(''))
    show([near, forge, levels, relics, short, me.picks, look, isSimple()], () => {
      const shut = button('close', close, '✕')
      shut.title = 'Close (0)'
      shut.setAttribute('aria-label', 'Close')
      const core = el('img')
      core.alt = ''
      core.src = buildingPicture('core', look)
      const place = el('span', `place ${near ? 'near' : 'away'}`, core, near ? null : tip('Too far', 'Buy and sell beside your Core', '', null))
      place.setAttribute('aria-label', near ? 'Beside your Core' : 'Too far from your Core to buy or sell')
      const half = RELIC_IDS.length / 2
      return [
        place, shut,
        el('div', 'wares', ...GEAR.map((kind) => gear(shopper, kind, look))),
        el('div', 'wares', ...RELIC_IDS.slice(0, half).map((relic) => relicTile(shopper, relic, known))),
        el('div', 'wares', ...RELIC_IDS.slice(half).map((relic) => relicTile(shopper, relic, known))),
        el('div', 'wares yours', ...heldTiles(shopper)),
      ]
    })
    // someone using the keyboard stays where they were
    for (const [name, value] of Object.entries(focused ?? {})) if (!box.contains(document.activeElement)) box.querySelector<HTMLElement>(`[data-${name}="${value}"]`)?.focus()
  }

  return {
    show(known: Known | null, open: boolean): void {
      box.hidden = !open || !known
      if (open && known) draw(known)
    },
  }
}

// The Shop at the Core: all the Gear on three shelves, and beside them the piece that was clicked, with what it goes into over it and
// what it's made of under it. It can be looked at from anywhere. A click on a piece shows it. Buying it
// is its button, a double click or a right-click, and buys the parts that are missing too.

import { GEAR, isFound, SHOP, SHOP_GEAR, TIERS, type GearId } from '../sim/content/gear.ts'
import { GOODS, ITEM_NAMES, type Good } from '../sim/content/items.ts'
import type { Order } from '../sim/orders.ts'
import type { Known } from '../sim/shared/known.ts'
import type { Price } from '../sim/shared/prices.ts'
import type { Purpose } from '../sim/shared/requests.ts'
import { countHeld, dealFor, nextToward, openedBy, ownPrice, rulesFor, shopperFrom, whyEnough, whyNotGear, whyNotSell, worthOf, type Shopper } from '../sim/shared/shop.ts'
import { button, createPanel, el, type Child } from './dom.ts'
import { gainRow, gainSigns, gearLines, gearPicture, GEAR_SHORT, gearSayings } from './gear-pictures.ts'
import type { Aim, Goal } from './goal.ts'
import { ownerLook, type Look } from './look.ts'
import { capital, costRow, itemIcon, picture } from './pieces.ts'
import { carriedTile, coreRelic, relicLines, relicPicture } from './relic-marks.ts'
import { askButton, askState } from './requests.ts'
import { isSimple } from './stamps.ts'
import { buildingPicture, signOf, svg } from './talent-icons.ts'
import { doing, problem, tipped } from './tips.ts'

/** Whether anything could be bought right now, where they stand. */
export const canShop = (known: Known): boolean => {
  const shopper = shopperFrom(known)
  return shopper.near && SHOP_GEAR.some((gear) => !whyNotGear(shopper, gear))
}

/** What's on each shelf, the best on top: things are built up to it, as beside the shelves. */
export const shelves = (): GearId[][] =>
  Object.keys(TIERS).reverse().map((tier) => SHOP_GEAR.filter((gear) => GEAR[gear].tier === tier)).filter((shelf) => shelf.length > 0)

/** What it's a part of. */
export const goesInto = (gear: GearId): GearId[] => SHOP_GEAR.filter((it) => GEAR[it].from.includes(gear))

export type Feed =
  | { kind: 'part'; gear: GearId; has: boolean }
  | { kind: 'good'; good: (typeof GOODS)[number]; have: number; need: number; has: boolean }
  /** What stands in for the steel once it's in the Core. */
  | { kind: 'relic'; has: boolean }

/** Everything that goes into one besides gold, and whether it's there. */
export function feedsOf(shopper: Shopper, gear: GearId): Feed[] {
  const { from } = GEAR[gear]
  const parts = from.map((part, i): Feed => {
    const before = from.slice(0, i).filter((it) => it === part).length
    return { kind: 'part', gear: part, has: countHeld(shopper.held, part) > before }
  })
  const price = ownPrice(gear, shopper.opened)
  const opens = openedBy(gear)
  const isKey = (good: (typeof GOODS)[number]): boolean => opens[good] !== undefined
  const goods = [...GOODS].filter((good) => price[good] > 0).sort((a, b) => Number(isKey(a)) - Number(isKey(b)))
    .map((good): Feed => ({ kind: 'good', good, have: shopper.goods[good], need: price[good], has: shopper.goods[good] >= price[good] }))
  return [...parts, ...goods, ...(Object.keys(opens).length ? [{ kind: 'relic', has: shopper.opened } as const] : [])]
}

/** What to buy first on the way to one, or null when that's the piece itself, or they have it. */
export function nextFor(shopper: Shopper, gear: GearId): GearId | null {
  if (isFound(gear) || whyEnough(shopper.held, gear)) return null
  const next = nextToward(shopper, gear)
  return next === gear ? null : next
}

type Asks = {
  askFor(need: Good, count: number, purpose: Purpose): void
  askForAll(price: Price, purpose: Purpose): void
  unask(requests: readonly number[]): void
}

/** What teammates can help with. A Hero's gold is their own to earn, and Alt-clicking it in the top bar asks for some. */
const goodsOnly = (price: Price): Price => ({ ...price, gold: 0 })

export function createShop(box: HTMLElement, goal: Goal, send: (order: Order) => void, close: () => void, changed: () => void, asks: Asks) {
  const show = createPanel(box)

  /** A double click isn't for two of them. */
  const once = (order: Order) => ({ detail }: MouseEvent): void => { if (detail < 2) send(order) }
  const gold = (amount: number, short = false): HTMLElement => el('span', `gold ${short ? 'short' : ''}`, el('i', 'coin'), String(amount))

  /** The piece that was clicked last. A click shows it, which can put another one under the pointer before the second click of two. */
  let clicked: GearId | null = null
  box.addEventListener('click', (event) => {
    if (event.detail < 2 || !clicked) {
      clicked = null
      return
    }
    event.stopPropagation()
    if (event.detail === 2) send({ type: 'buyGear', gear: clicked })
  }, true)

  /** A piece to click: its name, its picture, and something under it. */
  function piece(shopper: Shopper, gear: GearId, className: string, under: Child, ...on: Child[]): HTMLElement {
    const face = el('span', 'face', ...on)
    face.prepend(gearPicture(gear))
    const show = (): void => {
      goal.pick(gear)
      changed()
    }
    const made = button(`piece ${className}`, () => {
      clicked = gear
      show()
    }, el('span', 'called', GEAR[gear].name), face, under)
    made.dataset['piece'] = gear
    made.oncontextmenu = (event) => {
      event.preventDefault()
      send({ type: 'buyGear', gear })
      show()
    }
    return tipped(made, GEAR[gear].name, () => [el('span', '', GEAR_SHORT[gear]), !whyNotGear(shopper, gear) && doing('Double-click or right-click to buy it')])
  }

  const tick = (count = 1): HTMLElement => el('i', 'tick', '✓'.repeat(count))
  const owned = (): HTMLElement => el('span', 'enough', 'owned')

  function onShelf(shopper: Shopper, gear: GearId, shown: GearId, next: GearId | null): HTMLElement {
    const held = countHeld(shopper.held, gear)
    const can = !whyNotGear(shopper, gear)
    const { price } = dealFor(shopper.held, gear, shopper.opened)
    const signs = el('span', 'signs')
    signs.append(...gainSigns(gear).map(signOf))
    const made = piece(shopper, gear, `${held ? 'got' : ''} ${can ? 'can' : ''} ${gear === shown ? 'shown' : ''}`,
      whyEnough(shopper.held, gear) ? owned() : gold(price.gold, shopper.gold < price.gold), signs, held > 0 && tick(held), gear === next && el('i', 'more', '+'))
    made.setAttribute('aria-pressed', String(gear === shown))
    return made
  }

  const slot = (name: string, icon: Element, has: boolean, under: string): HTMLElement => {
    const face = el('span', 'face', has && tick())
    face.prepend(icon)
    return el('span', `piece feed ${has ? 'got' : 'lacks'}`, el('span', 'called', name), face, el('span', has ? 'enough' : 'short', under))
  }

  function feed(shopper: Shopper, it: Feed, gear: GearId): HTMLElement {
    if (it.kind === 'part') {
      const { price } = dealFor(shopper.held, it.gear, shopper.opened)
      return piece(shopper, it.gear, `feed ${it.has ? 'got' : ''}`, it.has ? owned() : gold(price.gold, shopper.gold < price.gold), it.has && tick())
    }
    if (it.kind === 'relic') return tipped(slot('Relic', relicPicture('strong'), it.has, it.has ? 'in Core' : 'none'), 'The strong Relic', () => relicLines('strong'))
    const name = capital(ITEM_NAMES[it.good])
    const made = slot(name, itemIcon(it.good), it.has, `${it.have} / ${it.need}`)
    if (!it.has) made.onclick = ({ altKey, detail }) => { if (altKey && detail < 2) asks.askFor(it.good, it.need, { type: 'gear', gear }) }
    return tipped(made, name, () => [el('span', '', `Your Team has ${it.have}, and it takes ${it.need}`), !it.has && doing('Alt-click to ask your Team for it')])
  }

  /** Under the piece: its parts, then its goods. Steel or the Relic is one or the other. */
  function feeds(shopper: Shopper, gear: GearId): HTMLElement[] {
    const all = feedsOf(shopper, gear)
    const made = all.map((it) => feed(shopper, it, gear))
    const last = made.length - 1
    const key = all[last]
    if (key?.kind !== 'relic' || key.has) return made
    // with the steel there, nobody needs it
    if (all[last - 1]!.has) made[last]!.classList.add('spare')
    return [...made.slice(0, last - 1), el('span', 'either', made[last - 1], el('span', 'or', 'or'), made[last])]
  }

  function pin(gear: GearId, aim: Aim | null): HTMLElement {
    const mine = aim?.goal === gear
    const made = button(`pin ${mine ? (aim.pinned ? 'pinned' : 'suggested') : ''}`, () => {
      goal.pin(gear)
      changed()
    })
    made.append(signOf('star'))
    made.dataset['pin'] = gear
    made.setAttribute('aria-pressed', String(mine && aim.pinned))
    return tipped(made, mine && aim.pinned ? 'Your goal' : `Make ${GEAR[gear].name} your goal`, () => [
      el('span', '', mine && !aim.pinned ? 'Suggested for your hero, until you pick one' : 'The next part for it is always beside your Gear'),
      mine && aim.pinned && doing('Click to let it go'),
    ])
  }

  function buy(shopper: Shopper, gear: GearId, next: boolean): HTMLElement {
    const why = whyNotGear(shopper, gear)
    const { price, steps } = dealFor(shopper.held, gear, shopper.opened)
    const label = next ? el('span', 'which', GEAR[gear].name) : null
    label?.prepend(gearPicture(gear))
    const full = whyEnough(shopper.held, gear)
    // what's there needs no telling: the slots do
    const cost = costRow(price, shopper)
    for (const part of [...cost.children].slice(1)) if (!part.classList.contains('short')) part.remove()
    const made = button(`buy ${why ? '' : 'can'}`, once({ type: 'buyGear', gear }), next ? 'Next' : full ? 'Owned' : 'Buy', label, !full && cost)
    made.dataset['buy'] = next ? 'next' : 'this'
    return tipped(made, `${next ? 'Next' : 'Buy'}: ${GEAR[gear].name}`, () => [
      !full && steps.length > 1 && el('span', '', `With what's missing: ${steps.slice(0, -1).map((part) => GEAR[part].name).join(', ')}`), problem(why), !why && doing('Click to buy it')])
  }

  function chosen(known: Known, shopper: Shopper, gear: GearId, next: GearId | null, look: Look, aim: Aim | null): HTMLElement {
    const { name, tier } = GEAR[gear]
    const into = goesInto(gear)
    const from = feeds(shopper, gear)
    const face = el('span', 'face')
    face.append(gearPicture(gear))
    const it = el('div', 'it', el('b', 'called', name, countHeld(shopper.held, gear) > 0 && tick(countHeld(shopper.held, gear))), face)
    const needs = goodsOnly(dealFor(shopper.held, gear, shopper.opened).price)
    const purpose: Purpose = { type: 'gear', gear }
    const forge = rulesFor(gear).forge && !shopper.forge && !whyEnough(shopper.held, gear)
    const made = el('div', `chosen ${tier}`,
      into.length > 0 && el('div', 'line into', ...into.map((up) => piece(shopper, up, countHeld(shopper.held, up) ? 'got' : '', null))),
      el('div', 'about', it, gainRow(gear), el('div', 'sayings', ...gearSayings(gear))),
      from.length > 0 && el('div', 'line from', ...from),
      forge && el('span', 'forge short', picture(buildingPicture('forge', look)), 'Needs a Forge, an Engineer building'),
      !isFound(gear) && el('div', 'acts',
        el('span', 'askable', buy(shopper, gear, false), !whyEnough(shopper.held, gear) && askButton(known, needs, purpose, { ask: () => asks.askForAll(needs, purpose), cancel: asks.unask })),
        next && buy(shopper, next, true)),
      tier === 'top' && !countHeld(shopper.held, gear) && pin(gear, aim))
    const wires = svg('svg', { class: 'wires', 'aria-hidden': 'true' })
    made.append(wires)
    joins.disconnect()
    joins.observe(made)
    return made
  }

  /** Lines from the piece to what it goes into and what goes into it. They're measured, so that nothing has to know how wide a name is. */
  function join(made: Element): void {
    const [wires, it, about] = [made.querySelector('.wires'), made.querySelector('.it'), made.querySelector('.about')]
    if (!wires || !it || !about) return
    const home = wires.getBoundingClientRect()
    const at = (on: Element) => {
      const { left, width, top, bottom } = on.getBoundingClientRect()
      return { x: left + width / 2 - home.left, top: top - home.top, bottom: bottom - home.top }
    }
    const line = (x1: number, y1: number, x2: number, y2: number, has: boolean) =>
      svg('path', { class: has ? 'has' : '', d: `M${x1} ${y1}V${(y1 + y2) / 2}H${x2}V${y2}` })
    const [me, all] = [at(it), at(about)]
    const lines = [
      ...[...made.querySelectorAll('.into .piece')].map((up) => ({ has: false, to: at(up) })).map(({ to }) => line(to.x, to.bottom + 2, me.x, me.top - 1, false)),
      ...[...made.querySelectorAll('.feed')].map((part) => ({ has: part.classList.contains('got'), to: at(part) }))
        // green over gray, where they share a stretch
        .sort((a, b) => Number(a.has) - Number(b.has)).map(({ has, to }) => line(all.x, all.bottom + 2, to.x, to.top - 2, has)),
    ]
    wires.replaceChildren(...lines)
  }
  const joins = new ResizeObserver((entries) => { for (const { target } of entries) join(target) })

  /** The four places: a click on the picture shows it, and the button under it sells it. */
  const yours = (shopper: Shopper): HTMLElement[] => Array.from({ length: SHOP.holds }, (_, i) => {
    const held = shopper.held[i]
    if (i >= SHOP.holds - shopper.relics) {
      return carriedTile((picture) => {
        const face = el('span', 'face')
        face.append(picture)
        return el('span', 'mine relic', face)
      })
    }
    if (!held) return tipped(el('span', 'mine', el('span', 'face')), 'An empty place')
    const { gear } = held
    const why = whyNotSell(shopper)
    const face = button('face', () => {
      goal.pick(gear)
      changed()
    })
    face.append(gearPicture(gear))
    face.dataset['mine'] = gear
    const sell = button(`sell ${why ? '' : 'can'}`, once({ type: 'sellGear', gear }), el('span', 'word', 'Sell'), gold(worthOf(held)))
    sell.dataset['sell'] = gear
    return el('span', 'mine',
      tipped(face, GEAR[gear].name, () => gearLines(gear)),
      tipped(sell, `Sell ${GEAR[gear].name}`, () => [problem(why), !why && doing(`Click to sell it for ${worthOf(held)} gold`)]))
  })

  function draw(known: Known): void {
    const { view, me } = known
    const shopper = shopperFrom(known)
    const { near, forge, held, relics, opened } = shopper
    const look = ownerLook(view, view.you.team, me.id)
    const aim = goal.aim(known)
    const shown = goal.picked(aim)
    const next = nextFor(shopper, shown)
    const focused = box.contains(document.activeElement) ? { ...(document.activeElement as HTMLElement).dataset } : null
    // gold changes all the time, so only what it changes counts
    const short = SHOP_GEAR.map((gear) => {
      const { price } = dealFor(held, gear, opened)
      return [shopper.gold < price.gold, ...GOODS.map((good) => shopper.goods[good] < price[good])].map(Number).join('')
    })
    const stock = GOODS.filter((good) => GEAR[shown].goods?.[good] || openedBy(shown)[good]).map((good) => shopper.goods[good])
    show([near, forge, held, relics, opened, short, stock, shown, next, aim && [aim.goal, aim.pinned], look, isSimple(),
      askState(known, goodsOnly(dealFor(held, shown, opened).price), { type: 'gear', gear: shown })], () => {
      const shut = button('close', close, '✕')
      tipped(shut, 'Close (0)')
      const place = el('span', `place ${near ? 'near' : 'away'}`, picture(buildingPicture('core', look)))
      tipped(place, near ? 'Beside your Core' : 'Too far away', () => [!near && problem('Buy and sell beside your Core')])
      return [
        el('div', 'over', place, el('b', 'words', 'Item shop'), coreRelic(opened), !near && el('span', 'short', 'Too far from your Core'), shut),
        el('div', 'counter',
          el('div', 'stock',
            ...shelves().map((shelf) => el('div', 'shelf', ...shelf.map((gear) => onShelf(shopper, gear, shown, next)))),
            el('div', 'yours', el('span', 'word', 'Yours'), ...yours(shopper))),
          chosen(known, shopper, shown, next, look, aim)),
      ]
    })
    // someone using the keyboard stays where they were
    for (const [name, value] of Object.entries(focused ?? {})) if (value && !box.contains(document.activeElement)) box.querySelector<HTMLElement>(`[data-${name}="${value}"]`)?.focus()
  }

  return {
    show(known: Known | null, open: boolean): void {
      box.hidden = !open || !known
      if (open && known) draw(known)
    },
  }
}

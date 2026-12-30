// The Shop at the Core: all the Gear as a tree, from parts on the left to the best on the right, and what you hold beside it.
// It can be looked at from anywhere. Only pictures and numbers: the words are in the tooltips.

import { GEAR, SHOP, SHOP_GEAR, type GearId } from '../sim/content/gear.ts'
import { GOODS } from '../sim/content/items.ts'
import type { Order } from '../sim/orders.ts'
import type { Known } from '../sim/shared/known.ts'
import { countHeld, dealFor, rulesFor, shopperFrom, whyNotGear, whyNotSell, worthOf, type Shopper } from '../sim/shared/shop.ts'
import { button, createPanel, el, type Child } from './dom.ts'
import { gainSigns, gearLines, gearPicture } from './gear-pictures.ts'
import type { Aim, Goal } from './goal.ts'
import { ownerLook, type Look } from './look.ts'
import { costRow, picture } from './pieces.ts'
import { carriedTile, coreRelic } from './relic-marks.ts'
import { isSimple } from './stamps.ts'
import { buildingPicture, signOf, svg } from './talent-icons.ts'
import { doing, problem, tipped } from './tips.ts'

/** Whether anything could be bought right now, where they stand. */
export const canShop = (known: Known): boolean => {
  const shopper = shopperFrom(known)
  return shopper.near && SHOP_GEAR.some((gear) => !whyNotGear(shopper, gear))
}

/** Where everything goes, in widths of a tile. A tier with more than fit in a column goes on in another. */
const ROWS = 4
const DOWN = 1.55
const ACROSS = { basic: 2.2, middle: 2.6, top: 3.4 }
const UNDER = 0.42
export function treePlaces(): { places: ReadonlyMap<GearId, { x: number; y: number }>; width: number; height: number } {
  const places = new Map<GearId, { x: number; y: number }>()
  let x = 0.7
  let end = 0
  for (const tier of Object.keys(ACROSS) as (keyof typeof ACROSS)[]) {
    const those = SHOP_GEAR.filter((gear) => GEAR[gear].tier === tier)
    for (let from = 0; from < those.length; from += ROWS) {
      const column = those.slice(from, from + ROWS)
      column.forEach((gear, i) => places.set(gear, { x, y: 0.5 + (i + (ROWS - column.length) / 2) * DOWN }))
      end = x
      x += ACROSS[tier]
    }
  }
  return { places, width: end + ACROSS.top / 2, height: 1 + (ROWS - 1) * DOWN + UNDER }
}

/** All it's made of, and all it goes into. */
export function kinOf(gear: GearId): { parts: ReadonlySet<GearId>; into: ReadonlySet<GearId> } {
  const parts = new Set<GearId>()
  const into = new Set<GearId>()
  const down = (id: GearId): void => { for (const part of GEAR[id].from) if (parts.add(part)) down(part) }
  const up = (id: GearId): void => { for (const it of SHOP_GEAR) if (GEAR[it].from.includes(id) && into.add(it)) up(it) }
  down(gear)
  up(gear)
  return { parts, into }
}

export function createShop(box: HTMLElement, goal: Goal, send: (order: Order) => void, close: () => void, changed: () => void) {
  const show = createPanel(box)
  let pointed: GearId | null = null

  /** Lights up what's pointed at with its parts and what it goes into. With nothing pointed at, the way to the goal. */
  function light(): void {
    const tree = box.querySelector<HTMLElement>('.build')
    if (!tree) return
    const from = pointed ?? (tree.dataset['goal'] as GearId | undefined) ?? null
    const { parts, into } = from ? kinOf(from) : { parts: new Set<GearId>(), into: new Set<GearId>() }
    const above = pointed ? into : new Set<GearId>()
    tree.classList.toggle('pointing', pointed !== null)
    for (const it of tree.querySelectorAll<HTMLElement>('[data-ware]')) {
      const id = it.dataset['ware'] as GearId
      it.classList.toggle('lit', id === from || parts.has(id) || above.has(id))
    }
    for (const line of tree.querySelectorAll<SVGElement>('path')) {
      const [a, b] = [line.dataset['from'] as GearId, line.dataset['to'] as GearId]
      line.classList.toggle('lit', (parts.has(a) && (b === from || parts.has(b))) || (above.has(b) && (a === from || above.has(a))))
    }
  }
  const point = (target: EventTarget | null): void => {
    const now = (target instanceof Element ? target.closest<HTMLElement>('[data-ware]')?.dataset['ware'] : undefined) as GearId | undefined
    if ((now ?? null) === pointed) return
    pointed = now ?? null
    light()
  }
  box.addEventListener('mouseover', (event) => point(event.target))
  box.addEventListener('mouseleave', () => point(null))
  box.addEventListener('focusin', (event) => { if (event.target instanceof Element && event.target.matches(':focus-visible')) point(event.target) })

  /** A double click isn't for two of them. */
  const once = (order: Order) => ({ detail }: MouseEvent): void => { if (detail < 2) send(order) }

  /** What it's made of, with a tick on what's held. */
  function partsRow(shopper: Shopper, gear: GearId): HTMLElement | null {
    const { from } = GEAR[gear]
    if (!from.length) return null
    return el('span', 'parts', ...from.map((part, i) => {
      const has = countHeld(shopper.held, part) > from.slice(0, i).filter((it) => it === part).length
      const made = el('span', has ? 'has' : '', GEAR[part].name)
      made.prepend(gearPicture(part))
      return made
    }))
  }

  function ware(shopper: Shopper, gear: GearId, look: Look, aim: Aim | null): HTMLElement {
    const { name } = GEAR[gear]
    const held = countHeld(shopper.held, gear)
    const why = whyNotGear(shopper, gear)
    const full = held >= rulesFor(gear).most
    const { price, uses } = dealFor(shopper.held, gear, shopper.opened)
    const next = aim?.next === gear
    const signs = el('span', 'label')
    signs.append(...gainSigns(gear).map(signOf))
    const face = el('span', 'face', signs, held > 0 && el('i', 'has', '✓'.repeat(held)), next && el('i', 'more', '+'))
    face.prepend(gearPicture(gear))
    const cost = full ? el('span', 'cost') : costRow(price, shopper)
    const noForge = rulesFor(gear).forge && !shopper.forge
    if (!full && noForge) cost.append(el('span', 'short forge', picture(buildingPicture('forge', look))))
    const made = button(`ware ${full ? 'got' : why ? 'far' : 'can'} ${held ? 'held' : ''} ${next ? 'next' : ''}`, once({ type: 'buyGear', gear }), face, cost)
    made.dataset['ware'] = gear
    return tipped(made, name, (): Child[] => [
      ...gearLines(gear),
      partsRow(shopper, gear),
      !full && costRow(price, shopper),
      problem(why),
      !why && doing(uses.length || !GEAR[gear].from.length ? 'Click to buy' : 'Click to buy it with all its parts'),
      next && doing(`Next on the way to ${GEAR[aim!.goal].name}`),
    ])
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
      el('span', '', mine && !aim.pinned ? 'Suggested for your hero, until you pick one' : 'The next part to buy for it is always marked'),
      mine && aim.pinned && doing('Click to let it go'),
    ])
  }

  function build(shopper: Shopper, look: Look, aim: Aim | null): HTMLElement {
    const { places, width, height } = treePlaces()
    const lines: SVGElement[] = []
    for (const gear of SHOP_GEAR) {
      const to = places.get(gear)!
      const { from } = GEAR[gear]
      from.forEach((part, i) => {
        const at = places.get(part)!
        // two of the same are two lines
        const twins = from.filter((it) => it === part).length
        const aside = twins > 1 ? (from.slice(0, i).filter((it) => it === part).length - (twins - 1) / 2) * 0.16 : 0
        const [x1, y1, x2, y2] = [at.x + 0.5, at.y + aside, to.x - 0.5, to.y + aside + (twins > 1 ? 0 : (i - (from.length - 1) / 2) * 0.2)]
        const middle = (x1 + x2) / 2
        const line = svg('path', { d: `M${x1} ${y1}C${middle} ${y1} ${middle} ${y2} ${x2} ${y2}` })
        line.dataset['from'] = part
        line.dataset['to'] = gear
        lines.push(line)
      })
    }
    const made = el('div', 'build')
    if (aim) made.dataset['goal'] = aim.goal
    made.style.width = `calc(var(--ware) * ${width})`
    made.style.height = `calc(var(--ware) * ${height})`
    made.append(svg('svg', { viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true' }, ...lines))
    for (const gear of SHOP_GEAR) {
      const { x, y } = places.get(gear)!
      const spot = el('div', 'spot', ware(shopper, gear, look, aim), GEAR[gear].tier === 'top' && countHeld(shopper.held, gear) === 0 && pin(gear, aim))
      spot.style.left = `calc(var(--ware) * ${x})`
      spot.style.top = `calc(var(--ware) * ${y - 0.5})`
      made.append(spot)
    }
    return made
  }

  const yours = (shopper: Shopper): HTMLElement[] => Array.from({ length: SHOP.holds }, (_, i) => {
    const held = shopper.held[i]
    if (i >= SHOP.holds - shopper.relics) {
      return carriedTile((picture) => {
        const face = el('span', 'face')
        face.append(picture)
        return el('span', 'ware none relic', face)
      })
    }
    if (!held) return tipped(el('span', 'ware none', el('span', 'face')), 'An empty place')
    const { name } = GEAR[held.gear]
    const why = whyNotSell(shopper)
    const face = el('span', 'face')
    face.append(gearPicture(held.gear))
    const made = button(`ware mine ${why ? 'far' : ''}`, once({ type: 'sellGear', gear: held.gear }), face, el('span', 'cost', el('span', '', '+', el('i', 'coin'), String(worthOf(held)))))
    made.dataset['held'] = held.gear
    return tipped(made, name, () => [...gearLines(held.gear), problem(why), !why && doing(`Click to sell it for ${worthOf(held)} gold`)])
  })

  function draw(known: Known): void {
    const { view, me } = known
    const shopper = shopperFrom(known)
    const { near, forge, held, relics, opened } = shopper
    const look = ownerLook(view, view.you.team, me.id)
    const aim = goal.aim(known)
    const focused = box.contains(document.activeElement) ? { ...(document.activeElement as HTMLElement).dataset } : null
    // gold changes all the time, so only what it changes counts
    const short = SHOP_GEAR.map((gear) => {
      const { price } = dealFor(held, gear, opened)
      return [shopper.gold < price.gold, ...GOODS.map((good) => shopper.goods[good] < price[good])].map(Number).join('')
    })
    show([near, forge, held, relics, opened, short, aim && [aim.goal, aim.pinned, aim.next], look, isSimple()], () => {
      const shut = button('close', close, '✕')
      tipped(shut, 'Close (0)')
      const place = el('span', `place ${near ? 'near' : 'away'}`, picture(buildingPicture('core', look)))
      tipped(place, near ? 'Beside your Core' : 'Too far away', () => [!near && problem('Buy and sell beside your Core')])
      return [place, coreRelic(opened), shut, el('div', 'counter', build(shopper, look, aim), el('div', 'yours', ...yours(shopper)))]
    })
    light()
    // someone using the keyboard stays where they were
    for (const [name, value] of Object.entries(focused ?? {})) if (value && !box.contains(document.activeElement)) box.querySelector<HTMLElement>(`[data-${name}="${value}"]`)?.focus()
  }

  return {
    show(known: Known | null, open: boolean): void {
      box.hidden = !open || !known
      if (box.hidden) pointed = null
      if (open && known) draw(known)
    },
  }
}

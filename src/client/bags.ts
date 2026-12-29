// What you carry and what's in the building you opened, as grids of slots to drag between.
//
//   drag           moves all of it: between the two, or onto any building on the map. A Wall onto the ground sets one down
//   right-drag     half of it
//   shift-click    sends it to the open building
//   click          from your inventory, takes it in hand. From a building, takes it out
//
// The panels are rebuilt as Views come, so a press is remembered here and not by the slot it began on.

import { countOf, FUELS, GOODS, ITEMS, ITEM_NAMES, type Item } from '../sim/content/items.ts'
import { buildingOf, CARRIED, mayTakeFrom, placedBy, type BuildingKind } from '../sim/content/kinds.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { Order } from '../sim/orders.ts'
import type { Known } from '../sim/shared/known.ts'
import { addPrice, priced, priceOf, whyShort } from '../sim/shared/prices.ts'
import type { Seen } from '../sim/view.ts'
import { mayHandIn, priceText, usedBy, WALL_KEY } from './commands.ts'
import type { Controls } from './controls.ts'
import { button, createPanel, el, find, type Child } from './dom.ts'
import { itemPicture } from './item-shapes.ts'

/** Where a slot is: what you carry, or the building that's open. */
type Side = 'bag' | 'building'
type Held = { item: Item; count: number; from: Side; half: boolean; shift: boolean; x: number; y: number; moved: boolean }

/** A press becomes a drag once it moves this far. */
const DRAG_AFTER = 5
/** One for each kind of thing there is. */
const SLOTS = ITEMS.length
const capital = (text: string): string => text[0]!.toUpperCase() + text.slice(1)

export type Contents = { title: string; slots: { item: Item; count: number; most: number }[] }[]

/** What a building of your Team's holds, and has a place for. Empty if it holds nothing. */
export function contentsOf(entity: Seen, view: Known['view']): Contents {
  const { inside } = entity
  if (!inside || (entity.built ?? 1) < 1) return []
  const kind = entity.kind as BuildingKind
  if (kind === 'core' || kind === 'storage')
    return [{ title: "Your Team's store", slots: GOODS.map((item) => ({ item, count: view.base[item], most: view.base.room })) }]
  const { takes, makes } = buildingOf(kind)
  const place = (item: Item) => ({ item, count: inside.stock[item] ?? 0, most: takes!.each })
  const parts: Contents = []
  // what's only burned has a place of its own. Coal that's an ingredient as well burns from there
  const burnt = makes?.burns ? FUELS.map(({ item }) => item).filter((item) => !makes.from[item]) : []
  const used = takes?.items.filter((item) => !burnt.includes(item as (typeof burnt)[number])) ?? []
  if (used.length) parts.push({ title: 'In', slots: used.map(place) })
  if (burnt.length) parts.push({ title: 'Fuel', slots: burnt.map(place) })
  if (makes) parts.push({ title: 'Out', slots: [{ item: makes.item, count: inside.ready, most: makes.holds }] })
  return parts
}

type Uses = { controls: Controls; send(order: Order): void; changed(): void }

export function createBags({ controls, send, changed }: Uses) {
  const bag = find('bag')
  const building = find('selected')
  const showBag = createPanel(bag)
  const cursor = el('div')
  cursor.id = 'held'
  cursor.hidden = true
  document.body.append(cursor)
  let held: Held | null = null
  /** How many more would fit in your inventory. */
  let space = 0

  const dragging = (): Held | null => (held?.moved ? held : null)

  function trade(item: Item, count: number, into: boolean): void {
    const open = controls.opened()
    if (open && count > 0) send({ type: 'trade', target: open.id, item, count: Math.min(count, TUNING.inventory.holds), into })
  }

  function slot(side: Side, item: Item | null, count: number, about: string, most?: number): HTMLElement {
    const made = el('button', 'slot')
    made.type = 'button'
    if (!item) {
      made.classList.add('none')
      made.tabIndex = -1
      return made
    }
    const picture = el('img')
    picture.src = itemPicture(item)
    picture.alt = ITEM_NAMES[item]
    picture.draggable = false
    made.append(picture, el('b', '', String(count)))
    if (count === 0) made.classList.add('empty')
    if (most !== undefined && count >= most) made.classList.add('full')
    made.dataset['item'] = item
    made.dataset['side'] = side
    made.dataset['count'] = String(count)
    made.title = about
    return made
  }

  function press(event: MouseEvent): void {
    const target = event.target instanceof Element ? event.target : null
    const side: Side = target && building.contains(target) ? 'building' : 'bag'
    const mode = controls.mode()
    // something's in hand already: this is where it goes
    if (mode?.aim === 'put' && side === 'building' && event.button === 0) {
      event.preventDefault()
      const open = controls.opened()
      if (open) trade(mode.item, TUNING.inventory.holds, true)
      if (!event.shiftKey) controls.cancel()
      changed()
      return
    }
    const from = target?.closest<HTMLElement>('.slot[data-item]')
    if (!from || (event.button !== 0 && event.button !== 2)) return
    event.preventDefault() // so the game keeps the keys
    window.focus()
    const count = Number(from.dataset['count'])
    if (count > 0) held = { item: from.dataset['item'] as Item, count, from: side, half: event.button === 2, shift: event.shiftKey, x: event.clientX, y: event.clientY, moved: false }
  }

  const amount = ({ count, half, from }: Held): number => {
    const wanted = half ? Math.ceil(count / 2) : count
    return from === 'building' ? Math.min(wanted, Math.max(1, space)) : wanted
  }

  function drop(it: Held, event: MouseEvent): void {
    const over = document.elementFromPoint(event.clientX, event.clientY)
    if (!over) return
    if (it.from === 'building') {
      if (bag.contains(over)) trade(it.item, amount(it), false)
      return
    }
    if (building.contains(over)) trade(it.item, amount(it), true)
    else if (over.id === 'map') controls.dropAt(it.item, amount(it), { x: event.clientX, y: event.clientY })
  }

  function click(it: Held): void {
    if (it.from === 'building') trade(it.item, amount(it), false)
    else if (it.shift || it.half) trade(it.item, amount(it), true)
    else controls.takeInHand(it.item)
  }

  for (const box of [bag, building]) {
    box.addEventListener('mousedown', press)
    box.addEventListener('contextmenu', (event) => event.preventDefault())
    // and from the keyboard, which presses without a mouse
    box.addEventListener('click', (event) => {
      const from = event.detail === 0 && event.target instanceof Element ? event.target.closest<HTMLElement>('.slot[data-item]') : null
      const count = Number(from?.dataset['count'])
      if (!from || !count) return
      click({ item: from.dataset['item'] as Item, count, from: building.contains(from) ? 'building' : 'bag', half: false, shift: event.shiftKey, x: 0, y: 0, moved: false })
      changed()
    })
  }
  addEventListener('mousemove', (event) => {
    if (!held) return
    if (!held.moved) {
      if (Math.hypot(event.clientX - held.x, event.clientY - held.y) <= DRAG_AFTER) return
      held.moved = true
      const picture = el('img')
      picture.src = itemPicture(held.item)
      picture.alt = ''
      cursor.replaceChildren(picture, el('b', '', String(amount(held))))
      changed()
    }
    cursor.hidden = false
    cursor.style.transform = `translate(${event.clientX - 18}px, ${event.clientY - 18}px)`
  })
  const letGo = (): Held | null => {
    const was = held
    held = null
    cursor.hidden = true
    return was
  }
  addEventListener('mouseup', (event) => {
    const was = letGo()
    if (!was) return
    if (was.moved) drop(was, event)
    else click(was)
    changed()
  })
  addEventListener('blur', () => { if (letGo()) changed() })

  return {
    /** What's being dragged, so that whatever takes it can say so. */
    dragging: (): { item: Item; from: Side } | null => {
      const it = dragging()
      return it && { item: it.item, from: it.from }
    },
    /** For the panel of the building that's open. */
    contents(entity: Seen, { view }: Known): Child[] {
      const parts = contentsOf(entity, view)
      if (parts.length === 0) return []
      const takes = mayTakeFrom(entity, view.you.player)
      const it = dragging()
      const rows = parts.map(({ title, slots }) =>
        el('div', 'part', el('span', '', title), el('div', 'slots', ...slots.map(({ item, count, most }) => {
          const made = slot('building', item, count, `${capital(ITEM_NAMES[item])}: ${count} of ${most}${count && !takes ? '. Only its owner takes things out' : ''}`, most)
          if (it?.from === 'bag' && it.item === item && mayHandIn(entity.kind as BuildingKind, item) && title !== 'Out') made.classList.add('here')
          return made
        }))))
      const burns = buildingOf(entity.kind as BuildingKind).makes?.burns
      if (burns) {
        const fill = el('i')
        fill.style.width = `${Math.min(1, (entity.inside?.fuel ?? 0) / burns) * 100}%`
        const fire = el('div', 'fire', fill)
        fire.title = `The fire lasts ${entity.inside?.fuel ?? 0} more`
        rows.push(fire)
      }
      return [el('div', 'contents', ...rows)]
    },
    bag(now: Known | null): void {
      const open = now && controls.opened()
      bag.hidden = !now || (controls.menu() !== 'items' && !(open && controls.menu() === null)) || now.view.result !== null
      if (!now || bag.hidden) return
      const { view, me } = now
      const { inventory, gold } = view.you
      const carried = countOf(inventory)
      space = TUNING.inventory.holds - carried
      const it = dragging()
      // lit only if letting go here would do something
      const takes = it?.from === 'building' && !!open && space > 0 && mayTakeFrom(open, view.you.player)
      const mode = controls.mode()
      const shorts = CARRIED.map((kind) => whyShort(gold, view.base, priceOf(me.picks, kind)))
      showBag([inventory, shorts, it?.item, takes, mode?.aim === 'put' && mode.item, open?.id], () => {
        const kinds = ITEMS.filter((item) => inventory[item])
        const slots = Array.from({ length: SLOTS }, (_, i) => {
          const item = kinds[i]
          if (!item) return slot('bag', null, 0, '')
          const kind = placedBy(item)
          const made = slot('bag', item, inventory[item]!, kind
            ? `${buildingOf(kind).name}s: click, then drag on the map near your Champion to set them down (${WALL_KEY.toUpperCase()})`
            : `${capital(ITEM_NAMES[item])}, for: ${usedBy(item).join(', ') || 'your store'}`)
          if (mode?.aim === 'put' && mode.item === item) made.classList.add('held')
          return made
        })
        const grid = el('div', `slots grid${takes ? ' here' : ''}`, ...slots)
        const makers = CARRIED.flatMap((kind, i) => [1, 10].map((count) => {
          const { name, about } = buildingOf(kind)
          const all = priced({ gold: 0 })
          addPrice(all, priceOf(me.picks, kind), count)
          const made = button(`make${shorts[i] ? ' off' : ''}`, () => controls.make(kind, count), `+${count} ${name}${count > 1 ? 's' : ''} `, el('small', '', priceText(all)))
          made.title = `${about}${shorts[i] ? ` ${shorts[i]}.` : ''}`
          return made
        }))
        return [
          el('h4', '', 'Inventory ', el('small', carried >= TUNING.inventory.holds ? 'warn' : '', `${carried}/${TUNING.inventory.holds}`)),
          grid,
          el('div', 'makers', ...makers),
          el('small', 'hint', open ? 'Drag between them. Right-drag: half. Shift-click: send' : 'Drag onto a building that uses it'),
        ]
      })
    },
  }
}

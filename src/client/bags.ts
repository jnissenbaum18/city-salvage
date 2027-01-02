// What you carry and what's in the building you opened, as grids of slots to drag between.
//
//   drag           moves all of it: between the two, or onto any building on the map. A Wall onto the ground sets one down
//   right-drag     half of it
//   shift-click    sends it to the open building
//   click          from your Backpack, takes it in hand. From a building, takes it out
//
// The panels are rebuilt as Views come, so a press is remembered here and not by the slot it began on.

import { countOf, FUELS, GOODS, ITEMS, ITEM_NAMES, type Item } from '../sim/content/items.ts'
import { buildingOf, CARRIED, placedBy, type BuildingKind, inputsOf, recipeOf } from '../sim/content/kinds.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { Order } from '../sim/orders.ts'
import type { Known } from '../sim/shared/known.ts'
import { inWordsOf, mayDo } from '../sim/shared/roles.ts'
import { addPrice, priced, priceOf, whyShort } from '../sim/shared/prices.ts'
import type { Seen } from '../sim/view.ts'
import { mayHandIn, usedBy, WALL_KEY, setupOf } from './commands.ts'
import type { Controls } from './controls.ts'
import { button, createPanel, el, find, type Child } from './dom.ts'
import { itemPicture } from './item-shapes.ts'
import { capital, costRow, itemIcon, sign } from './pieces.ts'
import type { Stopped } from './stopped.ts'
import { doing, problem, tipped } from './tips.ts'

/** Where a slot is: what you carry, or the building that's open. */
type Side = 'bag' | 'building'
type Held = { item: Item; count: number; from: Side; half: boolean; shift: boolean; x: number; y: number; moved: boolean }

/** A press becomes a drag once it moves this far. */
const DRAG_AFTER = 5
/** One for each kind of thing there is. */
const SLOTS = ITEMS.length

export type Contents = { title: string; slots: { item: Item; count: number; most: number }[] }[]

/** What a building of your Team's holds, and has a place for. Empty if it holds nothing. */
export function contentsOf(entity: Seen, view: Known['view']): Contents {
  const { inside } = entity
  if (!inside || (entity.built ?? 1) < 1) return []
  const kind = entity.kind as BuildingKind
  if (kind === 'core' || kind === 'miniCore')
    return [{ title: 'Team storage', slots: GOODS.map((item) => ({ item, count: view.base[item], most: view.base.room })) }]
  const it = setupOf(entity)
  const [takes, makes] = [inputsOf(it), recipeOf(it)]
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
  const building = find('picked')
  const showBag = createPanel(bag)
  const cursor = el('div')
  cursor.id = 'held'
  cursor.hidden = true
  document.body.append(cursor)
  let held: Held | null = null
  /** How many more would fit in your Backpack. */
  let space = 0

  const dragging = (): Held | null => (held?.moved ? held : null)

  function trade(item: Item, count: number, into: boolean): void {
    const open = controls.opened()
    if (open && count > 0) send({ type: 'trade', target: open.id, item, count: Math.min(count, TUNING.inventory.holds), into })
  }

  function slot(side: Side, item: Item | null, count: number, name: string, more: () => Child[], most?: number): HTMLElement {
    const made = el('button', 'slot')
    made.type = 'button'
    if (!item) {
      made.classList.add('none')
      made.tabIndex = -1
      return made
    }
    made.append(itemIcon(item), el('b', '', String(count)))
    if (count === 0) made.classList.add('empty')
    if (most !== undefined && count >= most) made.classList.add('full')
    made.dataset['item'] = item
    made.dataset['side'] = side
    made.dataset['count'] = String(count)
    return tipped(made, name, more)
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
    if (count > 0 && controls.may('trade')) held = { item: from.dataset['item'] as Item, count, from: side, half: event.button === 2, shift: event.shiftKey, x: event.clientX, y: event.clientY, moved: false }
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
      if (!from || !count || !controls.may('trade')) return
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
    /** For the panel of the building that's open: what goes in, its fire, an arrow, and what comes out. What it's waiting for is red. */
    contents(entity: Seen, { view, me }: Known, wrong: Stopped | null): Child {
      const parts = contentsOf(entity, view)
      if (parts.length === 0) return null
      const it = dragging()
      const makes = recipeOf(setupOf(entity))
      const made: Child[] = parts.map(({ title, slots }) => {
        const places = slots.map(({ item, count, most }) => {
          const place = slot('building', item, count, capital(ITEM_NAMES[item]), () => [
            el('span', '', `${title === 'Team storage' ? 'Team storage: ' : ''}${count} of ${most}`),
            title === 'Fuel' ? el('span', '', 'Coal or logs, to burn') : null,
            count > 0 && mayDo(me.role, 'trade') && doing('Click or drag to take it. Right-drag: half'),
          ], most)
          if (it?.from === 'bag' && it.item === item && mayHandIn(me.role, setupOf(entity), item) && title !== 'Out') place.classList.add('here')
          if (title === 'In' && wrong?.missing.includes(item) || title === 'Fuel' && wrong?.fire || title === 'Out' && wrong?.out) place.classList.add('wrong')
          return place
        })
        return el('div', 'part', title === 'Out' ? sign('reach') : null, el('div', 'slots', ...places))
      })
      if (makes?.burns) {
        const fill = el('i')
        fill.style.width = `${Math.min(1, (entity.inside?.fuel ?? 0) / makes.burns) * 100}%`
        const left = entity.inside?.fuel ?? 0
        made.push(tipped(el('div', 'fire', fill), 'Fire', () => [el('span', '', `Lasts ${left} more. It burns coal or logs`)]))
      }
      return el('div', 'contents', ...made)
    },
    bag(now: Known | null): void {
      const open = now && controls.opened()
      bag.hidden = !now || !mayDo(now.me.role, 'trade') || (controls.menu() !== 'items' && !(open && controls.menu() === null)) || now.view.result !== null
      if (!now || bag.hidden) return
      const { view, me } = now
      const { inventory, gold } = view.you
      const carried = countOf(inventory)
      space = TUNING.inventory.holds - carried
      const it = dragging()
      // lit only if letting go here would do something
      const takes = it?.from === 'building' && space > 0
      const mode = controls.mode()
      const shorts = CARRIED.map((kind) => whyShort(gold, view.base, priceOf(me.picks, kind)))
      showBag([inventory, shorts, it?.item, takes, mode?.aim === 'put' && mode.item, open?.id], () => {
        const kinds = ITEMS.filter((item) => inventory[item])
        const slots = Array.from({ length: SLOTS }, (_, i) => {
          const item = kinds[i]
          if (!item) return slot('bag', null, 0, '', () => [])
          const kind = placedBy(item)
          const made = slot('bag', item, inventory[item]!, capital(ITEM_NAMES[item]), () => [
            el('span', '', kind ? inWordsOf(me.role, 'Click, then drag on the map near your Champion to set them down') : `For: ${usedBy(item).join(', ') || 'Team storage'}`),
            doing(kind ? WALL_KEY.toUpperCase() : open ? 'Drag it over, or Shift-click. Right-drag: half' : 'Drag it onto a building that uses it'),
          ])
          if (mode?.aim === 'put' && mode.item === item) made.classList.add('held')
          return made
        })
        const grid = el('div', `slots grid${takes ? ' here' : ''}`, ...slots)
        const makers = CARRIED.flatMap((kind, i) => [1, 10].map((count) => {
          const { name, about } = buildingOf(kind)
          const all = priced({ gold: 0 })
          addPrice(all, priceOf(me.picks, kind), count)
          const made = button(`make${shorts[i] ? ' lacks' : ''}`, () => controls.make(kind, count), itemIcon(buildingOf(kind).item!), `+${count}`)
          return tipped(made, `Make ${count} ${name}${count > 1 ? 's' : ''}`, () => [
            problem(shorts[i]), costRow(all, { gold, goods: view.base }), el('span', '', inWordsOf(me.role, about ?? '')),
          ])
        }))
        const most = TUNING.inventory.holds
        return [
          el('div', 'head', sign('bag'), el('b', carried >= most ? 'warn' : '', `${carried}/${most}`), ...makers),
          grid,
        ]
      })
    },
  }
}

export type Bags = ReturnType<typeof createBags>

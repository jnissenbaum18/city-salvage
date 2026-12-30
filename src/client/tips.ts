// One tooltip for the whole match screen. The panels show pictures and numbers only, so every name, price and why is in here.
// What it says is made when it's shown, and again with each View, so it's never out of date and never flickers.

import { el, type Child } from './dom.ts'

type Says = () => Child[]
const says = new WeakMap<Element, Says>()

/** Gives something a tooltip: a name, and more under it. The name is what a screen reader says too. */
export function tipped<T extends HTMLElement>(on: T, name: string, more: Says = () => []): T {
  on.setAttribute('aria-label', name)
  on.dataset['tip'] = ''
  says.set(on, () => [el('b', '', name), ...more()])
  return on
}

/** What's missing, or in the way. */
export const problem = (text: string | null | undefined): Child => (text ? el('em', 'warn', text) : null)
/** What you can do about it. */
export const doing = (text: string): Child => el('em', '', text)

const GAP = 9

export function createTips(box: HTMLElement) {
  let on: Element | null = null
  let mouse: { x: number; y: number } | null = null

  const under = (target: EventTarget | null): Element | null => (target instanceof Element ? target.closest('[data-tip]') : null)

  /** Clear of the whole panel it belongs to, on the side with the map. `data-tips` on a panel says which. In a wide one it's beside what's pointed at. */
  function place(from: Element): void {
    const panel = from.closest<HTMLElement>('[data-tips]')
    const side = panel?.dataset['tips']
    const at = from.getBoundingClientRect()
    const all = (panel ?? from).getBoundingClientRect()
    const { width, height } = box.getBoundingClientRect()
    let x = at.left + at.width / 2 - width / 2
    let y = Math.min(all.top, ...[...(panel?.querySelectorAll('.plate') ?? [])].map((part) => part.getBoundingClientRect().top || all.top)) - GAP - height
    if (side === 'below') y = all.bottom + GAP
    if (side === 'right') {
      x = all.right + GAP
      y = at.top
    }
    if (side === 'beside') {
      x = at.right + GAP + width > innerWidth - 4 ? at.left - GAP - width : at.right + GAP
      y = at.top
    }
    if (side === 'left') {
      x = all.left - GAP - width
      y = at.bottom - height
    }
    if (side === 'right') {
      x = all.right + GAP
      y = at.top
    }
    const inside = (value: number, size: number, room: number): number => Math.round(Math.max(4, Math.min(value, room - size - 4)))
    box.style.transform = `translate(${inside(x, width, innerWidth)}px, ${inside(y, height, innerHeight)}px)`
  }

  function show(next: Element | null): void {
    on = next
    const now = next && next.getClientRects().length ? says.get(next) : undefined
    if (!next || !now) {
      box.hidden = true
      return
    }
    const made = el('div', '', ...now())
    if (!box.firstChild?.isEqualNode(made)) box.replaceChildren(made)
    box.hidden = false
    place(next)
  }

  addEventListener('mouseover', (event) => {
    const next = under(event.target)
    if (next !== on) show(next)
  })
  addEventListener('mousemove', (event) => { mouse = { x: event.clientX, y: event.clientY } })
  document.documentElement.addEventListener('mouseleave', () => {
    mouse = null
    show(null)
  })
  // and for the keyboard
  addEventListener('focusin', (event) => { if (event.target instanceof Element && event.target.matches(':focus-visible')) show(under(event.target)) })
  addEventListener('focusout', () => show(null))

  return {
    /** After the panels change. One that was built again under the mouse keeps its tooltip. */
    refresh(): void {
      if (!on) return
      show(on.isConnected ? on : mouse && under(document.elementFromPoint(mouse.x, mouse.y)))
    },
  }
}

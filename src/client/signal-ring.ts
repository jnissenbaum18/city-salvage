// Holding Alt and dragging: a small ring with three pictures, and letting go on one signals teammates. Without the drag it's an Alt-click.

import type { Point } from '../sim/basics.ts'
import { SIGNALS, type SignalKind } from '../sim/content/signals.ts'
import { el } from './dom.ts'
import { sign } from './pieces.ts'
import type { Sign } from './talent-icons.ts'

/** Told apart by their shape, on the ring and on the map. */
export const SIGNAL_LOOK: Readonly<Record<SignalKind, { sign: Sign; name: string }>> = {
  attack: { sign: 'duel', name: 'Attack here' },
  coming: { sign: 'boot', name: 'On my way' },
  careful: { sign: 'careful', name: 'Careful' },
}

/** In pixels from the press: it's a drag from here, and this far out it's on a picture. */
const OPENS = 10
const PICKS = 24
/** How far from a side of the window the ring keeps, to be seen whole. */
const KEEPS = 80

/** Up, right or left of the press, however far. Down is none of them. */
export function pickedBy(from: Point, to: Point): SignalKind | null {
  const x = to.x - from.x
  const y = to.y - from.y
  if (Math.hypot(x, y) < PICKS) return null
  if (Math.abs(x) > Math.abs(y)) return x > 0 ? 'coming' : 'careful'
  return y < 0 ? 'attack' : null
}

type Press = { from: Point; to: Point; click(): void; open: boolean; picked: SignalKind | null }

export type SignalDrag = ReturnType<typeof createSignalDrag>
export function createSignalDrag({ signal, show }: { signal(kind: SignalKind, to: Point): void; show(at: Point | null, picked: SignalKind | null): void }) {
  let press: Press | null = null
  const stop = (): Press | null => {
    const was = press
    press = null
    if (was?.open) show(null, null)
    return was
  }
  return {
    active: (): boolean => press !== null,
    /** `to` is the place on the map, which stays the one that was pressed. `click` is what it is if it's no drag. */
    press(from: Point, to: Point, click: () => void): void {
      stop()
      press = { from, to, click, open: false, picked: null }
    },
    move(at: Point): void {
      if (!press) return
      const picked = pickedBy(press.from, at)
      const opens = !press.open && Math.hypot(at.x - press.from.x, at.y - press.from.y) > OPENS
      if (!opens && (!press.open || picked === press.picked)) return
      press.open = true
      press.picked = picked
      show(press.from, picked)
    },
    release(at: Point): void {
      this.move(at)
      const was = stop()
      if (!was) return
      if (!was.open) was.click()
      else if (was.picked) signal(was.picked, was.to)
    },
    /** False if there was nothing to cancel. */
    cancel: (): boolean => stop() !== null,
  }
}

/** What's seen of it. */
export function createSignalRing(box: HTMLElement) {
  const word = el('b')
  const pictures = SIGNALS.map((kind) => {
    const made = sign(SIGNAL_LOOK[kind].sign)
    made.classList.add(kind)
    return { kind, made }
  })
  box.replaceChildren(...pictures.map(({ made }) => made), word)
  return (at: Point | null, picked: SignalKind | null): void => {
    box.hidden = at === null
    if (!at) return
    const inside = (value: number, room: number): number => Math.max(KEEPS, Math.min(room - KEEPS, value))
    box.style.translate = `${inside(at.x, innerWidth)}px ${inside(at.y, innerHeight)}px`
    for (const { kind, made } of pictures) made.classList.toggle('on', kind === picked)
    word.textContent = picked ? SIGNAL_LOOK[picked].name : ''
  }
}

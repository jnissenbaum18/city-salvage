// What clicks and keys mean, given what's selected and what's being aimed.

import type { Point } from '../sim/basics.ts'
import { ABILITIES, type Slot } from '../sim/content/abilities.ts'
import type { Order } from '../sim/orders.ts'
import type { View } from '../sim/view.ts'
import { insideMap, toWorld, type Camera } from './camera.ts'
import type { Motion } from './motion.ts'
import { thingAt, type Selection } from './selection.ts'

export type Mode = { aim: 'attackMove' } | { aim: 'cast'; slot: Slot } | null
export type Mark = { at: Point; since: number; attack: boolean }

type Uses = {
  view(): View | null
  tile(): number
  camera: Camera
  motion: Motion
  selection: Selection
  send(order: Order): void
  say(text: string): void
}

const DOUBLE_CLICK_MS = 350

export function createControls({ view, tile, camera, motion, selection, send, say }: Uses) {
  let mode: Mode = null
  let mark: Mark | null = null
  let lastClick = { kind: '', at: 0 }

  const playing = (): View | null => {
    const now = view()
    return now && !now.result ? now : null
  }
  /** With nothing selected, an Order is for the Champion. */
  const units = () => (selection.ids().length ? { units: selection.ids() } : {})
  const showMark = (at: Point, attack: boolean): void => { mark = { at, since: performance.now(), attack } }
  const under = (v: View, pointer: Point) => thingAt(v, camera, motion, tile(), pointer, performance.now())
  const place = (pointer: Point): Point => insideMap(camera, toWorld(camera, pointer))

  function attackMove(to: Point): void {
    send({ type: 'attackMove', to, ...units() })
    showMark(to, true)
    mode = null
  }

  function cast(slot: Slot, to: Point): void {
    const v = playing()
    if (!v) return
    mode = null
    const ability = v.you.abilities[slot]
    if (!ability) return say(`${slot.toUpperCase()} is a talent, from phase 3. The Combat test in the lobby gives it`)
    if (!v.entities.some((e) => e.id === v.you.champion)) return say('Your Champion is down')
    const wait = v.you.ready[slot] - v.tick
    if (wait > 0) return say(`${ABILITIES[ability].name} is ready in ${Math.ceil(wait / 30)}s`)
    send({ type: 'cast', slot, to })
  }

  return {
    mode: (): Mode => mode,
    mark: (): Mark | null => mark,
    cancel(): void {
      mode = null
    },
    rightClick(pointer: Point): void {
      const v = playing()
      if (!v) return
      if (mode) {
        mode = null
        return
      }
      const target = under(v, pointer)
      const to = place(pointer)
      if (target?.enemy) send({ type: 'attack', target: target.id, ...units() })
      else send({ type: 'move', to, ...units() })
      showMark(to, target?.enemy === true)
    },
    minimapRightClick(to: Point): void {
      if (!playing()) return
      send({ type: 'move', to, ...units() })
      showMark(to, false)
    },
    /** True if the click was for aiming, and so isn't for looking round the map. */
    minimapClick(to: Point): boolean {
      if (!playing() || mode?.aim !== 'attackMove') return false
      attackMove(to)
      return true
    },
    /** True if the click was used up by aiming, and so doesn't start a selection. */
    aimClick(pointer: Point): boolean {
      const v = playing()
      if (!v || !mode) return false
      if (mode.aim === 'cast') {
        cast(mode.slot, place(pointer))
        return true
      }
      const target = under(v, pointer)
      if (target?.enemy) {
        send({ type: 'attack', target: target.id, ...units() })
        showMark(place(pointer), true)
        mode = null
      } else {
        attackMove(place(pointer))
      }
      return true
    },
    selectAt(pointer: Point, add: boolean): void {
      const v = playing()
      if (!v) return
      const thing = under(v, pointer)
      if (!thing?.mine) {
        if (!add) selection.set([])
        return
      }
      const now = performance.now()
      if (lastClick.kind === thing.kind && now - lastClick.at < DOUBLE_CLICK_MS) selection.sameKind(v, thing.kind, camera)
      else if (add) selection.toggle(thing.id)
      else selection.set([thing.id])
      lastClick = { kind: thing.kind, at: now }
    },
    selectBox(from: Point, to: Point, add: boolean): void {
      const v = playing()
      if (v) selection.box(v, camera, from, to, add)
    },
    selectChampion(): void {
      const v = playing()
      if (v) selection.champion(v)
    },
    selectArmy(): void {
      const v = playing()
      if (v) selection.army(v)
    },
    startAttackMove(): void {
      const v = playing()
      if (!v) return
      if (selection.ids().length === 0) selection.army(v)
      if (selection.ids().length) mode = { aim: 'attackMove' }
      else say('You have no Units')
    },
    stop(): void {
      if (playing()) send({ type: 'stop', ...units() })
      mode = null
    },
    /** From a key: at the pointer, at once. */
    castAt(slot: Slot, pointer: Point | null): void {
      const v = playing()
      if (!v) return
      const ability = v.you.abilities[slot]
      // with the pointer off the map, ask where
      if (ability && ABILITIES[ability].aimed && !pointer) mode = { aim: 'cast', slot }
      else cast(slot, pointer ? place(pointer) : { x: 0, y: 0 })
    },
    /** From its button: those that go somewhere ask where first. */
    castButton(slot: Slot): void {
      const v = playing()
      if (!v) return
      const ability = v.you.abilities[slot]
      if (ability && ABILITIES[ability].aimed) mode = { aim: 'cast', slot }
      else cast(slot, { x: 0, y: 0 })
    },
  }
}

export type Controls = ReturnType<typeof createControls>

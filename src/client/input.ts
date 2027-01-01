// Mouse and keys, turned into controls and camera moves.

import type { Point } from '../sim/basics.ts'
import type { Slot } from '../sim/content/abilities.ts'
import { insideMap, lookAt, zoomAt, type Camera } from './camera.ts'
import type { Controls } from './controls.ts'
import { edgePush, EDGE_WAIT_MS } from './edges.ts'
import { SLANT } from './look.ts'
import type { SignalDrag } from './signal-ring.ts'

type Hands = {
  controls: Controls
  /** Alt with the left button: a click, or a drag to a picture of the ring. */
  signals: SignalDrag
  centre(): void
  follow(): void
  playing(): boolean
  mayEdgeScroll(): boolean
  toggleHelp(): void
  /** Esc, with nothing on the map to cancel. */
  escape(): void
  togglePause(): void
  /** A number with the tree open. */
  buy(choice: number): void
  changed(): void
}

/** A left press becomes a box once it moves this far. */
const BOX_AFTER = 6
const CAST_KEYS: Record<string, Slot> = { KeyQ: 'q', KeyW: 'w', KeyE: 'e' }

export type SelectionBox = { from: Point; to: Point }

export function listen(canvas: HTMLCanvasElement, minimap: HTMLCanvasElement, camera: Camera, hands: Hands) {
  const { controls, signals } = hands
  const held = new Set<string>()
  let pan: Point | null = null
  let press: { from: Point; to: Point; boxing: boolean } | null = null
  let scrubbing = false
  /** The press that's placing or removing. */
  let using = false
  /** The right button is down, which can be drawing a line. */
  let sending = false
  // where the pointer rests, unless it's outside the window or on something to click
  let pointer: Point | null = null
  // where it is over the map, which is where keys aim
  let aim: Point | null = null
  let atEdgeSince: number | null = null

  const onMinimap = (event: MouseEvent): Point => {
    const box = minimap.getBoundingClientRect()
    return insideMap(camera, {
      x: ((event.clientX - box.left) / box.width) * camera.world.width,
      y: ((event.clientY - box.top) / box.height) * camera.world.height,
    })
  }
  const look = (at: Point): void => {
    camera.follow = false
    lookAt(camera, at)
  }
  const takeKeys = (): void => {
    window.focus() // keys go to whichever Team's window was last clicked
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }

  for (const surface of [canvas, minimap]) surface.addEventListener('contextmenu', (event) => event.preventDefault())

  canvas.addEventListener('mousedown', (event) => {
    event.preventDefault()
    signals.cancel()
    takeKeys()
    const at = { x: event.clientX, y: event.clientY }
    // Ctrl-click is a Mac's right-click
    if (event.button === 2 || (event.button === 0 && event.ctrlKey)) {
      controls.rightClick(at)
      sending = true
    }
    else if (event.button === 1) pan = at
    else if (event.button === 0 && event.altKey) signals.press(at, controls.placeAt(at), controls.helpAt(at))
    else if (event.button === 0) {
      if (controls.press(at, event.shiftKey)) using = true
      else press = { from: at, to: at, boxing: false }
    }
    hands.changed()
  })
  minimap.addEventListener('mousedown', (event) => {
    event.preventDefault()
    signals.cancel()
    takeKeys()
    const at = onMinimap(event)
    if (event.button === 2 || (event.button === 0 && event.ctrlKey)) controls.minimapRightClick(at)
    else if (event.button === 0 && event.altKey) signals.press({ x: event.clientX, y: event.clientY }, at, controls.minimapHelpAt(at))
    else if (event.button === 0 && !controls.minimapClick(at)) {
      scrubbing = true
      look(at)
    }
  })
  addEventListener('mousemove', (event) => {
    const over = event.target instanceof Element ? event.target : null
    const at = { x: event.clientX, y: event.clientY }
    pointer = over?.closest('button, #menu, #minimap, .panel') ? null : at
    aim = event.target === canvas ? at : null
    if (scrubbing) look(onMinimap(event))
    signals.move(at)
    if (using || sending) controls.drag(at)
    if (press) {
      press.to = at
      press.boxing ||= Math.hypot(at.x - press.from.x, at.y - press.from.y) > BOX_AFTER
    }
    if (!pan) return
    const dx = at.x - pan.x
    const dy = at.y - pan.y
    if (Math.hypot(dx, dy) < 2) return
    look({ x: camera.x - dx / camera.zoom, y: camera.y - dy / (camera.zoom * SLANT) })
    pan = at
  })
  addEventListener('mouseup', (event) => {
    if (event.button === 0) signals.release({ x: event.clientX, y: event.clientY })
    if (using && event.button === 0) {
      using = false
      controls.release()
    }
    if (sending && event.button !== 1) {
      sending = false
      controls.release()
    }
    if (press && event.button === 0) {
      if (press.boxing) controls.selectBox(press.from, { x: event.clientX, y: event.clientY }, event.shiftKey)
      else controls.selectAt(press.from, event.shiftKey)
      press = null
    }
    pan = null
    scrubbing = false
    hands.changed()
  })
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault()
    if (!event.deltaY) return // sideways scrolling
    zoomAt(camera, { x: event.offsetX, y: event.offsetY }, event.deltaY > 0 ? 0.89 : 1.12)
  }, { passive: false })

  addEventListener('keydown', (event) => {
    // by itself it would go to the browser's own menu, and take the keys with it
    if (event.key === 'Alt' && hands.playing()) event.preventDefault()
    if (!hands.playing() || event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return
    const key = event.key.toLowerCase()
    // with Alt still down
    if (key === 'escape' && signals.cancel()) {
      event.preventDefault()
      return
    }
    if (key === 'tab' || key === 'f1') event.preventDefault()
    if (key.startsWith('arrow')) {
      held.add(key)
      event.preventDefault()
      return
    }
    if (key === ' ') {
      hands.centre()
      event.preventDefault()
      return
    }
    if (event.repeat || event.altKey) return
    const digit = /^Digit([1-9])$/.exec(event.code)
    if (event.shiftKey && !event.ctrlKey && !event.metaKey && /^Digit\d$/.test(event.code) && controls.upgradeDigit(Number(event.code.slice(5)))) event.preventDefault()
    else if (digit) {
      event.preventDefault()
      pressDigit(Number(digit[1]), event.ctrlKey || event.metaKey)
    } else {
      if (event.ctrlKey || event.metaKey) return
      if (!pressKey(event.code, key, event.shiftKey)) return
      event.preventDefault()
    }
    hands.changed()
  })

  function pressDigit(digit: number, save: boolean): void {
    if (!save && controls.treeOpen()) hands.buy(digit)
    else if (!save && controls.armyDigit(digit)) return
    else if (digit >= 4) controls.savedGroup(digit, save)
    else if (save) return
    else if (digit === 1) controls.selectFirst()
    else if (digit === 2) controls.selectArmy()
    else controls.selectBuilders()
  }

  /** False if it isn't one of the game's. An open menu's letters come first. */
  function pressKey(code: string, key: string, shift: boolean): boolean {
    if (key === 'tab') controls.toggleTree()
    else if (key === 'f1') hands.toggleHelp()
    else if (key === 'escape') {
      if (!controls.cancel()) hands.escape()
    } else if (code === 'Digit0') controls.armyDigit(0) || controls.toggleShop()
    else if (shift && Object.hasOwn(CAST_KEYS, code) && controls.gearLetter(CAST_KEYS[code]!, aim)) return true
    else if (code === 'KeyR') controls.pressR(aim)
    else if (Object.hasOwn(CAST_KEYS, code)) controls.castAt(CAST_KEYS[code]!, aim)
    else if (code === 'KeyH' && controls.holdKey()) return true
    else if (!shift && /^Key[A-Z]$/.test(code) && controls.formationKey(code.slice(3).toLowerCase())) return true
    else if (/^Key[A-Z]$/.test(code) && controls.letter(code.slice(3).toLowerCase(), shift)) return true
    else if (code === 'KeyF') hands.follow()
    else if (code === 'KeyS') controls.stop()
    else if (code === 'KeyA') controls.startAttackMove()
    else if (code === 'KeyY') controls.startRally()
    else if (code === 'KeyX') controls.startRemove()
    else if (code === 'KeyP') hands.togglePause()
    else return false
    return true
  }

  addEventListener('keyup', (event) => {
    if (event.key === 'Alt' && hands.playing()) event.preventDefault()
    held.delete(event.key.toLowerCase())
  })
  document.documentElement.addEventListener('mouseleave', () => {
    pointer = null
    aim = null
  })
  document.addEventListener('visibilitychange', () => { if (document.hidden) pointer = null })
  addEventListener('blur', () => {
    held.clear()
    pan = null
    press = null
    using = false
    sending = false
    signals.cancel()
    controls.dropLine()
    controls.release()
    scrubbing = false
  })

  return {
    box: (): SelectionBox | null => (press?.boxing ? press : null),
    aiming: (): Point | null => aim,
    /** Where the right button is being held down. */
    holding: (): Point | null => (sending ? aim : null),
    /** Called every frame. */
    scroll(seconds: number, now: number): void {
      let x = Number(held.has('arrowright')) - Number(held.has('arrowleft'))
      let y = Number(held.has('arrowdown')) - Number(held.has('arrowup'))
      const push = pointer && !pan && !press && !using && !sending && !scrubbing && !signals.active() && hands.mayEdgeScroll() ? edgePush(pointer, camera.width, camera.height) : null
      if (push && (push.x || push.y)) {
        atEdgeSince ??= now
        if (now - atEdgeSince >= EDGE_WAIT_MS) {
          x = Math.sign(x + push.x)
          y = Math.sign(y + push.y)
        }
      } else {
        atEdgeSince = null
      }
      const speed = (1050 * seconds) / camera.zoom
      if (x || y) look({ x: camera.x + x * speed, y: camera.y + (y * speed) / SLANT })
    },
  }
}

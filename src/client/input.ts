// Mouse and keys, turned into controls and camera moves.

import type { Point } from '../sim/basics.ts'
import type { Slot } from '../sim/content/abilities.ts'
import { insideMap, lookAt, zoomAt, type Camera } from './camera.ts'
import type { Controls } from './controls.ts'
import { edgePush, EDGE_WAIT_MS } from './edges.ts'
import { SLANT } from './look.ts'

type Hands = {
  controls: Controls
  centre(): void
  playing(): boolean
  mayEdgeScroll(): boolean
}

/** A left press becomes a box once it moves this far. */
const BOX_AFTER = 6
const CAST_KEYS: Record<string, Slot> = { KeyQ: 'q', KeyW: 'w', KeyE: 'e', KeyR: 'r' }

export type SelectionBox = { from: Point; to: Point }

export function listen(canvas: HTMLCanvasElement, minimap: HTMLCanvasElement, camera: Camera, hands: Hands) {
  const { controls } = hands
  const held = new Set<string>()
  let pan: Point | null = null
  let press: { from: Point; to: Point; boxing: boolean } | null = null
  let scrubbing = false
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
    takeKeys()
    const at = { x: event.clientX, y: event.clientY }
    // Ctrl-click is a Mac's right-click
    if (event.button === 2 || (event.button === 0 && event.ctrlKey)) controls.rightClick(at)
    else if (event.button === 1) pan = at
    else if (event.button === 0 && !controls.aimClick(at)) press = { from: at, to: at, boxing: false }
  })
  minimap.addEventListener('mousedown', (event) => {
    event.preventDefault()
    takeKeys()
    const at = onMinimap(event)
    if (event.button === 2 || (event.button === 0 && event.ctrlKey)) controls.minimapRightClick(at)
    else if (event.button === 0 && !controls.minimapClick(at)) {
      scrubbing = true
      look(at)
    }
  })
  addEventListener('mousemove', (event) => {
    const over = event.target instanceof Element ? event.target : null
    const at = { x: event.clientX, y: event.clientY }
    pointer = over?.closest('button, #menu, #minimap') ? null : at
    aim = event.target === canvas ? at : null
    if (scrubbing) look(onMinimap(event))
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
    if (press && event.button === 0) {
      if (press.boxing) controls.selectBox(press.from, { x: event.clientX, y: event.clientY }, event.shiftKey)
      else controls.selectAt(press.from, event.shiftKey)
      press = null
    }
    pan = null
    scrubbing = false
  })
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault()
    if (!event.deltaY) return // sideways scrolling
    zoomAt(camera, { x: event.offsetX, y: event.offsetY }, event.deltaY > 0 ? 0.89 : 1.12)
  }, { passive: false })

  addEventListener('keydown', (event) => {
    if (!hands.playing() || event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return
    const key = event.key.toLowerCase()
    if (key.startsWith('arrow')) held.add(key)
    else if (key === ' ') hands.centre()
    else if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
    else if (key === 'escape') controls.cancel()
    else if (event.code === 'KeyF') camera.follow = !camera.follow
    else if (event.code === 'KeyS') controls.stop()
    else if (event.code === 'KeyA') controls.startAttackMove()
    else if (event.code === 'Digit1') controls.selectChampion()
    else if (event.code === 'Digit2') controls.selectArmy()
    else if (Object.hasOwn(CAST_KEYS, event.code)) controls.castAt(CAST_KEYS[event.code]!, aim)
    else return
    event.preventDefault()
  })
  addEventListener('keyup', (event) => held.delete(event.key.toLowerCase()))
  document.documentElement.addEventListener('mouseleave', () => {
    pointer = null
    aim = null
  })
  document.addEventListener('visibilitychange', () => { if (document.hidden) pointer = null })
  addEventListener('blur', () => {
    held.clear()
    pan = null
    press = null
    scrubbing = false
  })

  return {
    box: (): SelectionBox | null => (press?.boxing ? press : null),
    aiming: (): Point | null => aim,
    /** Called every frame. */
    scroll(seconds: number, now: number): void {
      let x = Number(held.has('arrowright')) - Number(held.has('arrowleft'))
      let y = Number(held.has('arrowdown')) - Number(held.has('arrowup'))
      const push = pointer && !pan && !press && !scrubbing && hands.mayEdgeScroll() ? edgePush(pointer, camera.width, camera.height) : null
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

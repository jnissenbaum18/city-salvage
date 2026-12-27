// Mouse and keys, turned into Orders and camera moves.

import type { Point } from '../sim/basics.ts'
import { WORLD } from '../sim/content/map.ts'
import type { Order } from '../sim/orders.ts'
import { lookAt, toWorld, zoomAt, type Camera } from './camera.ts'
import { edgePush, EDGE_WAIT_MS } from './edges.ts'
import { SLANT } from './look.ts'

type Hands = {
  order(order: Order): void
  clicked(at: Point): void
  centre(): void
  playing(): boolean
  mayEdgeScroll(): boolean
}

const insideMap = ({ x, y }: Point): Point => ({
  x: Math.max(0, Math.min(WORLD.width, x)),
  y: Math.max(0, Math.min(WORLD.height, y)),
})

export function listen(canvas: HTMLCanvasElement, minimap: HTMLCanvasElement, camera: Camera, hands: Hands) {
  const held = new Set<string>()
  let pan: Point | null = null
  let scrubbing = false
  // where the pointer rests, unless it's outside the window or on something to click
  let pointer: Point | null = null
  let atEdgeSince: number | null = null

  const move = (to: Point) => {
    const at = insideMap(to)
    hands.order({ type: 'move', to: at })
    hands.clicked(at)
  }
  const onMinimap = (event: MouseEvent): Point => {
    const box = minimap.getBoundingClientRect()
    return insideMap({ x: ((event.clientX - box.left) / box.width) * WORLD.width, y: ((event.clientY - box.top) / box.height) * WORLD.height })
  }
  const look = (at: Point) => {
    camera.follow = false
    lookAt(camera, at)
  }

  for (const surface of [canvas, minimap]) surface.addEventListener('contextmenu', (event) => event.preventDefault())

  canvas.addEventListener('mousedown', (event) => {
    event.preventDefault()
    window.focus() // keys go to whichever Team's window was last clicked
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    // Ctrl-click is a Mac's right-click
    if (event.button === 2 || (event.button === 0 && event.ctrlKey)) move(toWorld(camera, { x: event.offsetX, y: event.offsetY }))
    else pan = { x: event.clientX, y: event.clientY }
  })
  minimap.addEventListener('mousedown', (event) => {
    event.preventDefault()
    window.focus()
    const at = onMinimap(event)
    if (event.button === 2) {
      move(at)
    } else {
      scrubbing = true
      look(at)
    }
  })
  addEventListener('mousemove', (event) => {
    const onControl = event.target instanceof Element && event.target.closest('button, #menu, #minimap')
    pointer = onControl ? null : { x: event.clientX, y: event.clientY }
    if (scrubbing) look(onMinimap(event))
    if (!pan) return
    const dx = event.clientX - pan.x
    const dy = event.clientY - pan.y
    if (Math.hypot(dx, dy) < 2) return
    look({ x: camera.x - dx / camera.zoom, y: camera.y - dy / (camera.zoom * SLANT) })
    pan = { x: event.clientX, y: event.clientY }
  })
  addEventListener('mouseup', () => {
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
    else if (event.repeat || event.ctrlKey || event.metaKey) return
    else if (event.code === 'KeyF') camera.follow = !camera.follow
    else if (event.code === 'KeyS') hands.order({ type: 'stop' })
    else return
    event.preventDefault()
  })
  addEventListener('keyup', (event) => held.delete(event.key.toLowerCase()))
  document.documentElement.addEventListener('mouseleave', () => { pointer = null })
  document.addEventListener('visibilitychange', () => { if (document.hidden) pointer = null })
  addEventListener('blur', () => {
    held.clear()
    pan = null
    scrubbing = false
  })

  /** Called every frame. */
  return (seconds: number, now: number): void => {
    let x = Number(held.has('arrowright')) - Number(held.has('arrowleft'))
    let y = Number(held.has('arrowdown')) - Number(held.has('arrowup'))
    const push = pointer && !pan && !scrubbing && hands.mayEdgeScroll() ? edgePush(pointer, camera.width, camera.height) : null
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
  }
}

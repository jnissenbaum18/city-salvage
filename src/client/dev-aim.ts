// Putting things where you point, for the dev panel: what's in hand, a picture of it under the mouse, and the clicks that place it.
// It hears the mouse and keys before the game does, so while something's in hand the game never sees them.

import type { Point } from '../sim/basics.ts'
import { buildingOf, kindOf, type Kind } from '../sim/content/kinds.ts'
import type { GameMap } from '../sim/map/types.ts'
import { areaOf, clockwise, type Dir } from '../sim/shared/tiles.ts'
import { toScreen, toWorld, type Camera } from './camera.ts'
import { el } from './dom.ts'
import { SLANT } from './look.ts'

export type InHand = { kind: Kind | null; place: (to: Point, dir: Dir) => void; name: string; picture: string | null }

export function createAim(canvas: HTMLCanvasElement, camera: Camera, map: () => GameMap | null, changed: () => void) {
  let held: InHand | null = null
  let dir: Dir = 0
  let mouse: Point | null = null
  const ghost = el('div', 'dev-ghost')
  ghost.hidden = true
  document.body.append(ghost)

  const over = (event: MouseEvent): boolean => event.target === canvas
  const worldAt = (at: Point): Point => {
    const to = toWorld(camera, at)
    return { x: Math.max(0, to.x), y: Math.max(0, to.y) }
  }

  function draw(): void {
    const grid = map()
    ghost.hidden = !held || !mouse || !grid
    if (!held || !mouse || !grid) return
    const building = held.kind !== null && kindOf(held.kind).shape === 'building'
    let at = mouse
    let wide = 34
    let tall = 34 * SLANT
    if (building) {
      const { x, y, w, h } = areaOf(grid, held.kind as Parameters<typeof buildingOf>[0], worldAt(mouse))
      const from = toScreen(camera, { x: x * grid.tile, y: y * grid.tile })
      const to = toScreen(camera, { x: (x + w) * grid.tile, y: (y + h) * grid.tile })
      at = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
      wide = to.x - from.x
      tall = to.y - from.y
    }
    ghost.classList.toggle('round', !building)
    ghost.style.width = `${wide}px`
    ghost.style.height = `${tall}px`
    ghost.style.transform = `translate(${at.x - wide / 2}px, ${at.y - tall / 2}px)`
    ghost.dataset['dir'] = building ? '→↓←↑'[dir]! : ''
  }

  function drop(): void {
    if (!held) return
    held = null
    draw()
    changed()
  }

  const stop = (event: Event): void => {
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  addEventListener('mousemove', (event) => {
    mouse = over(event) ? { x: event.clientX, y: event.clientY } : null
    draw()
  }, true)
  addEventListener('mousedown', (event) => {
    if (!held || !over(event) || event.button === 1) return
    stop(event)
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    if (event.button === 0) held.place(worldAt({ x: event.clientX, y: event.clientY }), dir)
    else drop()
  }, true)
  addEventListener('keydown', (event) => {
    if (!held || event.target instanceof HTMLInputElement) return
    if (event.key === 'Escape') drop()
    else if (event.key.toLowerCase() === 'r' && !event.ctrlKey) {
      dir = clockwise(dir)
      draw()
    } else return
    stop(event)
  }, true)

  return {
    take(next: InHand): void {
      held = held?.name === next.name ? null : next
      ghost.replaceChildren()
      if (held?.picture) {
        const picture = el('img')
        picture.src = held.picture
        ghost.append(picture)
      }
      draw()
      changed()
    },
    drop,
    holds: (name: string): boolean => held?.name === name,
    draw,
  }
}

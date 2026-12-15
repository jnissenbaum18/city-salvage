// Scanner Mode: the Operator's view of the city from above, for selecting Units and ordering them and the Truck.
// Engine-free: draw.ts draws it, hud.ts shows the selection and the command bar. The server checks every order.
//
// One click does everything, so it works on a one-button trackpad:
//   click a Unit             select it (Shift adds or removes it)
//   drag a box               select every Unit inside
//   click, with Units chosen Wreckage: gather it; Salvage or a Rocket Part on the ground: fetch it;
//                            an enemy: attack it; anywhere else: move there
//   Esc                      clear the selection, or stop placing the Truck's destination or patrol

import { distance, type EntityId, type Vec3 } from '../sim/basics.ts'
import type { Command } from '../sim/commands.ts'
import type { View } from '../sim/view.ts'
import type { Entity, Unit, UnitOrder } from '../sim/world.ts'

/** Where the Scanner looks from: the point on the ground in the middle of the view, and how far above it. */
export type ScannerCamera = { x: number; z: number; distance: number }

/** What the next click on the city does, besides selecting Units. */
export type ScannerMode = { placing: 'orders' } | { placing: 'truck' } | { placing: 'patrol'; points: Vec3[] }

/** A marker that shows for a moment where an order was given. */
export type Flash = { at: Vec3; until: number; what: string }

export type Screen2D = { x: number; y: number }
export type Picker = {
  /** Where a point in the city is on the page, or null if it's off the view. */
  project(at: Vec3): Screen2D | null
  /** The point in the city under this spot on the page: the ground, a roof or a wall. */
  cityAt(x: number, y: number): Vec3 | null
}

const CLOSE = { least: 15, most: 260 } // how near and far the camera can zoom, in metres above the ground
const PANNING = 1.2 // metres the view moves for each pixel two fingers slide, at a distance of 100 m
const KEY_PANNING = 0.8 // the share of the distance the view moves each second while WASD is held
const NEAR_ENOUGH = 22 // pixels: a click this close to something counts as on it
const DRAGGING = 6 // pixels: a press that moves further than this is a box, not a click
const FLASH_MS = 900
const PATROL_POINTS = 8 // as many as the server takes

export function createScanner(send: (command: Command) => void, picker: Picker) {
  const camera: ScannerCamera = { x: 0, z: 0, distance: 90 }
  const selected = new Set<EntityId>()
  let mode: ScannerMode = { placing: 'orders' }
  let press: { from: Screen2D; to: Screen2D; shift: boolean } | null = null
  const flashes: Flash[] = []

  return {
    camera,
    selected,
    get mode() { return mode },
    /** The box being dragged, while it's bigger than a click. */
    get box() { return press && far(press.from, press.to) ? press : null },
    flashes,

    /** Opening the Scanner looks at the Truck. */
    open(view: View) {
      camera.x = view.truck.position.x
      camera.z = view.truck.position.z
      mode = { placing: 'orders' }
    },

    /** Units that are gone, or no longer the team's to see, can't stay selected. */
    tidy(view: View) {
      for (const id of selected) if (!teamUnits(view).some((u) => u.id === id)) selected.delete(id)
      const now = performance.now()
      while (flashes.length > 0 && flashes[0]!.until < now) flashes.shift()
    },

    /** Two fingers slide the map along with them, as if dragging it. */
    slide(dx: number, dy: number) {
      const metres = (PANNING * camera.distance) / 100
      camera.x += dx * metres
      camera.z -= dy * metres
    },
    /** A pinch, or Ctrl and the scroll wheel. */
    zoom(by: number) {
      camera.distance = Math.max(CLOSE.least, Math.min(CLOSE.most, camera.distance * Math.exp(by * 0.01)))
    },
    /** WASD, once a tick: north, west, south and east, as the map is drawn north up. */
    pan(east: number, north: number, seconds: number) {
      camera.x += east * camera.distance * KEY_PANNING * seconds
      camera.z += north * camera.distance * KEY_PANNING * seconds
    },

    down(at: Screen2D, shift: boolean) { press = { from: at, to: at, shift } },
    move(at: Screen2D) { if (press) press.to = at },
    up(at: Screen2D, view: View) {
      if (!press) return
      press.to = at
      const { from, shift } = press
      press = null
      if (far(from, at)) return boxSelect(view, from, at, shift)
      click(view, at, shift)
    },

    escape() {
      if (mode.placing !== 'orders') mode = { placing: 'orders' }
      else selected.clear()
    },

    // ---------- The command bar's buttons ----------

    orderSelected(order: UnitOrder) {
      if (selected.size > 0) send({ type: 'orderUnits', units: [...selected], order })
    },
    selectAll(view: View) {
      for (const u of teamUnits(view)) selected.add(u.id)
    },
    placeTruck() { mode = { placing: 'truck' } },
    stopTruck() { send({ type: 'orderTruck', to: null }) },
    hold() { send({ type: 'setStandingOrder', order: { do: 'hold' } }) },
    gather() { send({ type: 'setStandingOrder', order: { do: 'gather' } }) },
    placePatrol() { mode = { placing: 'patrol', points: [] } },
    startPatrol() {
      if (mode.placing !== 'patrol' || mode.points.length < 2) return
      send({ type: 'setStandingOrder', order: { do: 'patrol', points: mode.points } })
      mode = { placing: 'orders' }
    },
  }

  function click(view: View, at: Screen2D, shift: boolean): void {
    const thing = nearest(view, at)
    const spot = picker.cityAt(at.x, at.y)

    if (mode.placing === 'truck') {
      if (!spot) return
      send({ type: 'orderTruck', to: spot })
      flash(spot, 'Truck')
      mode = { placing: 'orders' }
      return
    }
    if (mode.placing === 'patrol') {
      if (!spot) return
      mode.points.push(spot)
      flash(spot, `Patrol ${mode.points.length}`)
      if (mode.points.length >= PATROL_POINTS) {
        send({ type: 'setStandingOrder', order: { do: 'patrol', points: mode.points } })
        mode = { placing: 'orders' }
      }
      return
    }

    // A click on one of the team's Units selects it.
    if (thing?.kind === 'unit' && thing.crew === null) {
      if (!shift) selected.clear()
      if (shift && selected.has(thing.id)) selected.delete(thing.id)
      else selected.add(thing.id)
      return
    }
    if (selected.size === 0) return

    // Anything else is an order for the Units chosen: depending on what was clicked.
    const order = orderFor(thing, spot)
    if (!order) return
    send({ type: 'orderUnits', units: [...selected], order: order.order })
    flash(thing?.position ?? spot!, order.label)
  }

  function boxSelect(view: View, a: Screen2D, b: Screen2D, shift: boolean): void {
    const [left, right, top, bottom] = [Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.y, b.y), Math.max(a.y, b.y)]
    if (!shift) selected.clear()
    for (const u of teamUnits(view)) {
      const p = picker.project(u.position)
      if (p && p.x >= left && p.x <= right && p.y >= top && p.y <= bottom) selected.add(u.id)
    }
  }

  /** The thing drawn closest to where you clicked, if it's close enough. */
  function nearest(view: View, at: Screen2D): Entity | null {
    let best: Entity | null = null
    let bestPixels = NEAR_ENOUGH
    for (const e of view.entities) {
      if (e.kind === 'projectile' || e.kind === 'falling') continue
      const p = picker.project(e.position)
      const pixels = p ? Math.hypot(p.x - at.x, p.y - at.y) : Infinity
      if (pixels < bestPixels) [best, bestPixels] = [e, pixels]
    }
    return best
  }

  function flash(at: Vec3, what: string): void {
    flashes.push({ at, what, until: performance.now() + FLASH_MS })
  }
}

/** What clicking this tells the chosen Units to do. */
function orderFor(thing: Entity | null, spot: Vec3 | null): { order: UnitOrder; label: string } | null {
  if (thing?.kind === 'wreckage') return { order: { do: 'gather', wreckage: thing.id }, label: 'Gather' }
  if (thing?.kind === 'item') return { order: { do: 'fetch', item: thing.id }, label: 'Fetch' }
  if (thing && (thing.kind === 'stranded' || thing.kind === 'sentry' || thing.kind === 'barricade' || (thing.kind === 'unit' && thing.crew !== null)))
    return { order: { do: 'attack', target: thing.id }, label: 'Attack' }
  return spot ? { order: { do: 'move', to: spot }, label: 'Move' } : null
}

export const teamUnits = (view: View): Unit[] => view.entities.filter((e): e is Unit => e.kind === 'unit' && e.crew === null)

const far = (a: Screen2D, b: Screen2D) => Math.hypot(a.x - b.x, a.y - b.y) > DRAGGING

/** For the selection list: how far a Unit is from the Truck. */
export const fromTruck = (view: View, unit: Unit) => Math.round(distance(unit.position, view.truck.position))

// What Scanner Mode shows over the blue city: a marker on everything the team knows about, rings round the
// selected Units, the box being dragged, and the command bar along the bottom. hud.ts puts it on the page.
//
// Markers, by colour:
//   green    the team's Units (a ring when selected)       white   the Truck and teammates
//   red      enemies: the Stranded, their machines,         orange  Wreckage, and Wreckage still falling
//            Sentries and Barricades                        yellow  Salvage on the ground; Rocket Parts are bigger

import { vec, type Vec3 } from '../sim/basics.ts'
import { isRocketPart, UNITS, type UnitKind } from '../sim/content/index.ts'
import type { View } from '../sim/view.ts'
import type { Entity, Unit } from '../sim/world.ts'
import { teamUnits, type createScanner, type Screen2D } from './scanner.ts'

export type Scanner = ReturnType<typeof createScanner>
type Project = (at: Vec3) => Screen2D | null

/** Everything drawn over the city: markers, rings, flashes, the Truck's route, patrol points and the drag box. */
export function scannerMarks(view: View, scanner: Scanner, project: Project): string {
  const html: string[] = []
  const at = (where: Vec3, lift = 0) => project(vec(where.x, where.y + lift, where.z))
  const place = (p: Screen2D) => `left:${p.x.toFixed(0)}px;top:${p.y.toFixed(0)}px`

  // The Truck's route, as dots, then the Truck itself.
  for (const point of view.truck.route ?? []) {
    const p = at(point)
    if (p) html.push(`<div class="scan-dot route" style="${place(p)}"></div>`)
  }
  const truck = at(view.truck.position, 2)
  if (truck) html.push(`<div class="scan-mark truck" style="${place(truck)}">Truck</div>`)

  for (const mate of view.team) {
    const p = mate.position && at(mate.position, 2)
    if (p) html.push(`<div class="scan-mark mate" style="${place(p)}">${escape(mate.name)}</div>`)
  }

  for (const e of view.entities) {
    const look = markerFor(e)
    const p = look && at(e.position)
    if (!look || !p) continue
    const ring = e.kind === 'unit' && scanner.selected.has(e.id) ? ' selected' : ''
    html.push(`<div class="scan-dot ${look.kind}${ring}" style="${place(p)}" title="${escape(look.name)}"></div>`)
  }

  const mode = scanner.mode
  if (mode.placing === 'patrol') mode.points.forEach((point, i) => {
    const p = at(point)
    if (p) html.push(`<div class="scan-mark patrol" style="${place(p)}">${i + 1}</div>`)
  })
  for (const flash of scanner.flashes) {
    const p = at(flash.at, 1)
    if (p) html.push(`<div class="scan-mark flash" style="${place(p)}">${escape(flash.what)}</div>`)
  }

  const box = scanner.box
  if (box) {
    const [left, top] = [Math.min(box.from.x, box.to.x), Math.min(box.from.y, box.to.y)]
    const [width, height] = [Math.abs(box.from.x - box.to.x), Math.abs(box.from.y - box.to.y)]
    html.push(`<div class="scan-box" style="left:${left}px;top:${top}px;width:${width}px;height:${height}px"></div>`)
  }
  return html.join('')
}

/** The bar along the bottom: what's selected, orders for it, and orders for the Truck. */
export function commandBar(view: View, scanner: Scanner): string {
  const chosen = teamUnits(view).filter((u) => scanner.selected.has(u.id))
  const can = (order: string) => chosen.some((u) => (UNITS[u.unit].can as readonly string[]).includes(order))
  const mode = scanner.mode

  const units = chosen.length === 0
    ? `<span class="what">No Units selected</span>${button('selectAll', 'Select all')}`
    : `<span class="what">${summary(chosen)}</span>` +
      button('stop', 'Stop') +
      (can('drop') ? button('drop', 'Drop') : '') +
      (can('repairTruck') ? button('repairTruck', 'Repair the Truck') : '') +
      button('selectAll', 'Select all')

  const standing = view.truck.standing.do
  const truck = mode.placing === 'truck'
    ? `<span class="what">Click where the Truck should go</span>${button('escape', 'Cancel')}`
    : mode.placing === 'patrol'
      ? `<span class="what">Click patrol points: ${mode.points.length} so far</span>` +
        (mode.points.length >= 2 ? button('startPatrol', 'Start patrol') : '') + button('escape', 'Cancel')
      : `<span class="what">Truck${view.truck.route ? ': driving' : ''}</span>` +
        button('placeTruck', 'Move the Truck') +
        (view.truck.route ? button('stopTruck', 'Stop the Truck') : '') +
        `<span class="what">When the Cab is empty:</span>` +
        button('hold', 'Hold', standing === 'hold') +
        button('gather', 'Gather', standing === 'gather') +
        button('placePatrol', 'Patrol', standing === 'patrol')

  return `<div class="group">${units}</div><div class="group">${truck}</div>`
}

/** What the command bar's buttons do. */
export function pressButton(name: string, view: View, scanner: Scanner): void {
  switch (name) {
    case 'selectAll': return scanner.selectAll(view)
    case 'stop': return scanner.orderSelected({ do: 'idle' })
    case 'drop': return scanner.orderSelected({ do: 'drop' })
    case 'repairTruck': return scanner.orderSelected({ do: 'repairTruck' })
    case 'placeTruck': return scanner.placeTruck()
    case 'stopTruck': return scanner.stopTruck()
    case 'hold': return scanner.hold()
    case 'gather': return scanner.gather()
    case 'placePatrol': return scanner.placePatrol()
    case 'startPatrol': return scanner.startPatrol()
    case 'escape': return scanner.escape()
  }
}

export const SCANNER_HINT =
  'Click a Unit to select · drag a box · Shift adds · click to order · two fingers or WASD pan · pinch zoom · Esc clear · Tab drive · E get out'

// ---------- Pieces ----------

/** How each thing shows on the Scanner, or null for things it doesn't show. */
function markerFor(e: Entity): { kind: string; name: string } | null {
  switch (e.kind) {
    case 'unit': return e.crew === null ? { kind: 'unit', name: UNITS[e.unit].name } : { kind: 'enemy', name: UNITS[e.unit].name }
    case 'stranded': return { kind: e.downed ? 'enemy downed' : 'enemy', name: 'Stranded' }
    case 'sentry': return { kind: 'enemy', name: 'Sentry' }
    case 'barricade': return { kind: 'enemy small', name: 'Barricade' }
    case 'wreckage': return { kind: 'wreckage', name: 'Wreckage' }
    case 'falling': return { kind: 'wreckage falling', name: 'Falling Wreckage' }
    case 'item': return e.contents.some((i) => isRocketPart(i.item)) ? { kind: 'part', name: 'Rocket Part' } : { kind: 'salvage', name: 'Salvage' }
    case 'corpse': return { kind: 'corpse', name: 'Body' }
    default: return null
  }
}

/** "2 Robots, 1 Scout Drone". */
function summary(units: Unit[]): string {
  const counts = new Map<UnitKind, number>()
  for (const u of units) counts.set(u.unit, (counts.get(u.unit) ?? 0) + 1)
  return [...counts].map(([kind, n]) => `${n} ${UNITS[kind].name}${n > 1 ? 's' : ''}`).join(', ')
}

const button = (name: string, label: string, on = false) => `<button data-scan="${name}"${on ? ' class="on"' : ''}>${label}</button>`

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

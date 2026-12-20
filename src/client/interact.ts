// What E does right now, and what G Pings. The browser works this out from what it knows; the server still checks
// every command, so a wrong guess here only means a refused command.

import { distance, vec, type Vec3 } from '../sim/basics.ts'
import { BALANCE, SHAPES } from '../sim/content/index.ts'
import type { Command } from '../sim/commands.ts'
import { directionOf, EYE } from '../sim/systems/aim.ts'
import type { View } from '../sim/view.ts'
import { truckShape, type Body, type PingMeaning, type World } from '../sim/world.ts'

/** Something E can do: the words for the prompt, where to show them, and what it sends. */
export type Action = { label: string; at: Vec3 | null } & ({ command: Command } | { open: 'inventory' })

/** Within this many degrees of where you're looking counts as looking at it. */
const POINTING = 25

/** In order: get out of the Cab; revive a Downed teammate you're looking at; search a pile; get into the Cab. */
export function actionFor(view: View, body: Body | null, look: { yaw: number; pitch: number }): Action | null {
  const { place } = view.you
  if (place.at === 'cab') return { label: 'Get out', at: null, command: { type: 'leaveCab' } }
  if (place.at !== 'foot' || !body) return null
  const feet = body.position
  const eye = vec(feet.x, feet.y + EYE, feet.z)
  const near = (at: Vec3, lift: number) => distance(feet, at) <= BALANCE.reach && pointingAt(eye, look, vec(at.x, at.y + lift, at.z))

  for (const mate of view.team)
    if (mate.place.at === 'downed' && mate.position && near(mate.position, 0.3))
      return { label: `Revive ${mate.name}`, at: mate.position, command: { type: 'revive', player: mate.id } }

  for (const e of view.entities)
    if ((e.kind === 'item' || e.kind === 'corpse') && e.contents.length > 0 && near(e.position, 0.3))
      return { label: e.kind === 'corpse' ? 'Search the body' : 'Pick up', at: e.position, open: 'inventory' }

  if (nearTruck(view, feet)) {
    const taken = (seat: string) => view.team.some((t) => t.place.at === 'cab' && t.place.seat === seat)
    const seat = !taken('driver') ? 'driver' : !taken('passenger') ? 'passenger' : null
    if (seat) return { label: seat === 'driver' ? 'Drive the Truck' : 'Ride in the Cab', at: cabOf(view), command: { type: 'enterCab', seat } }
  }
  return null
}

/** As the server decides it (systems/truck.ts). */
export function nearTruck(view: View, feet: Vec3): boolean {
  return distance(feet, view.truck.position) <= truckShape({ truck: view.truck } as World).radius + BALANCE.reach
}

/** Piles within reach, for the inventory screen. */
export function pilesNear(view: View, feet: Vec3) {
  return view.entities.filter((e) => (e.kind === 'item' || e.kind === 'corpse') && e.contents.length > 0 && distance(feet, e.position) <= BALANCE.reach)
}

/** What G means, from what's under the crosshair: an enemy, loot, or just "go here". */
export function pingMeaning(view: View, eye: Vec3, look: { yaw: number; pitch: number }): PingMeaning {
  for (const e of view.entities) {
    const tall = e.kind === 'stranded' ? SHAPES.stranded.height : 1
    if (!pointingAt(eye, look, vec(e.position.x, e.position.y + tall / 2, e.position.z), 4)) continue
    if (e.kind === 'stranded' || e.kind === 'sentry' || (e.kind === 'unit' && e.crew !== null)) return 'enemy'
    if (e.kind === 'item' || e.kind === 'corpse' || e.kind === 'wreckage') return 'loot'
  }
  return 'go'
}

function pointingAt(eye: Vec3, look: { yaw: number; pitch: number }, at: Vec3, degrees = POINTING): boolean {
  const d = directionOf(look.yaw, look.pitch)
  const length = distance(eye, at) || 1
  const cos = (d.x * (at.x - eye.x) + d.y * (at.y - eye.y) + d.z * (at.z - eye.z)) / length
  return cos >= Math.cos((degrees * Math.PI) / 180)
}

/** Roughly where the Cab is, for the prompt: the front of the Truck. */
function cabOf(view: View): Vec3 {
  const { position: p, heading } = view.truck
  const ahead = truckShape({ truck: view.truck } as World).radius * 0.8
  return vec(p.x + Math.sin(heading) * ahead, p.y + 2, p.z + Math.cos(heading) * ahead)
}

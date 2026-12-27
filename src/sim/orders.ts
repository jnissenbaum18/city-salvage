// Everything a Player can ask for. People and AI send the same Orders.
// `units` are the sender's own. Without them, an Order is for their Champion.

import type { EntityId, PlayerId, Point, TeamId } from './basics.ts'
import type { Slot } from './content/abilities.ts'
import { bodyOf } from './content/kinds.ts'
import { TUNING } from './content/tuning.ts'
import { standingSpot } from './map/paths.ts'
import { cast } from './systems/abilities.ts'
import { snap } from './systems/geometry.ts'
import { halt, setOff, type Trip } from './systems/movement.ts'
import { canSee } from './systems/vision.ts'
import { championOf, type Body, type World } from './world.ts'

export type Order =
  | { type: 'move'; to: Point; units?: EntityId[] }
  | { type: 'attackMove'; to: Point; units?: EntityId[] }
  | { type: 'attack'; target: EntityId; units?: EntityId[] }
  | { type: 'stop'; units?: EntityId[] }
  | { type: 'cast'; slot: Slot; to: Point }

/** Orders with the same key replace each other within a tick. */
export function orderKey(order: Order): string {
  if (order.type === 'cast') return `cast ${order.slot}`
  return order.units ? [...order.units].sort((a, b) => a - b).join() : 'champion'
}

export function applyOrder(world: World, from: PlayerId, order: Order): void {
  const player = world.players.get(from)
  if (!player) return
  if (order.type === 'cast') {
    cast(world, player, order.slot, order.to)
    return
  }
  const bodies = whoFor(world, from, order.units)
  if (bodies.length === 0) return

  switch (order.type) {
    case 'move':
    case 'attackMove':
      march(world, player.team, bodies, order.to, order.type)
      return
    case 'attack': {
      const team = world.teams[player.team]
      const target = world.entities.get(order.target)
      const seen = target !== undefined && target.team !== player.team && canSee(world.map, team, target)
      // nothing can be attacked by guessing ids: only what's seen, and buildings that are remembered
      if (!seen && !team.remembered.has(order.target)) return
      for (const body of bodies) {
        tell(body, { do: 'attack', target: order.target })
        body.searchAt = 0
      }
      return
    }
    case 'stop':
      for (const body of bodies) {
        tell(body, { do: 'idle' })
        body.post = { x: body.x, y: body.y }
      }
  }
}

/** Only ever the sender's own: an Order can't move someone else's. */
function whoFor(world: World, from: PlayerId, units: EntityId[] | undefined): Body[] {
  if (!units) {
    const champion = championOf(world, from)
    return champion ? [champion] : []
  }
  const found: Body[] = []
  for (const id of new Set(units)) {
    const entity = world.entities.get(id)
    if (entity?.shape === 'body' && entity.owner === from) found.push(entity)
  }
  return found
}

function tell(body: Body, task: Body['task']): void {
  halt(body)
  body.task = task
  body.target = null
  body.chasing = null
  body.lookAt = 0
}

/** A group lands in rows round the place, facing its Team's way, so both Teams' groups stand the same. */
function march(world: World, team: TeamId, bodies: Body[], to: Point, how: 'move' | 'attackMove'): void {
  const { forward, ground } = world.teams[team]
  const sorted = [...bodies].sort((a, b) => bodyOf(a.kind).radius - bodyOf(b.kind).radius)
  const across = Math.ceil(Math.sqrt(sorted.length))
  const gap = TUNING.formation * forward
  const trips = sorted.map((body, i): Trip => {
    const wanted = {
      x: sorted.length > 1 ? to.x + ((i % across) - (across - 1) / 2) * gap : to.x,
      y: sorted.length > 1 ? to.y + (Math.floor(i / across) - (across - 1) / 2) * gap : to.y,
    }
    snap(world.map, wanted)
    const spot = standingSpot(ground, wanted, bodyOf(body.kind).radius, body)
    tell(body, { do: how, to: spot })
    return { body, to: spot, errand: 'task', shared: 'order' }
  })
  setOff(world, trips)
}

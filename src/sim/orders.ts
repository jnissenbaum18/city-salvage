// Everything a Player can ask for. People and AI send the same Orders.

import type { PlayerId, Point } from './basics.ts'
import { moveTo, stop } from './systems/movement.ts'
import { championOf, type World } from './world.ts'

export type Order =
  | { type: 'move'; to: Point }
  | { type: 'stop' }

export function applyOrder(world: World, from: PlayerId, order: Order): void {
  // only ever the sender's own Champion: an Order can't name someone else's
  const champion = championOf(world, from)
  if (!champion) return
  switch (order.type) {
    case 'move': moveTo(world, [champion], order.to); return
    case 'stop': stop(champion)
  }
}

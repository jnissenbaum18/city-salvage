// The Cab's two seats. Who is Operator and who is Driver both follow from who sits where,
// so there is nothing to keep in sync:
//
//   driver's seat only      -> that player drives, and is the Operator in Drive Mode
//   passenger seat only     -> that player is the Operator in Scanner Mode
//   both                    -> the passenger is the Operator, the other is the Driver

import type { HandlersFor } from '../commands.ts'
import { besideTruck, type Player, type Seat, type World } from '../world.ts'
import { putOnFoot } from './players.ts'
import { isNearTruck } from './truck.ts'

export function inSeat(world: World, seat: Seat): Player | null {
  for (const p of world.players.values()) if (p.place.at === 'cab' && p.place.seat === seat) return p
  return null
}

export const operator = (world: World): Player | null => inSeat(world, 'passenger') ?? inSeat(world, 'driver')
export const isOperator = (world: World, player: Player): boolean => operator(world) === player

export function leaveCab(world: World, player: Player): void {
  if (isOperator(world, player)) world.truck.route = null
  putOnFoot(player, besideTruck(world))
}

function sit(world: World, player: Player, seat: Seat): void {
  // Taking over from the Standing Order: the Truck stops where it is, rather than finishing the autopilot's route.
  if (!inSeat(world, 'driver') && !inSeat(world, 'passenger')) world.truck.route = null
  player.place = { at: 'cab', seat }
  if (seat === 'driver') world.truck.route = null // hands on the wheel override any order
}

export const cabCommands: HandlersFor<'enterCab' | 'switchSeat' | 'leaveCab'> = {
  enterCab(world, player, { seat }) {
    if (!isNearTruck(world, player)) return 'Too far from the Truck'
    if (inSeat(world, seat)) return 'That seat is taken' // nobody can be forced out
    sit(world, player, seat)
    return null
  },
  switchSeat(world, player) {
    if (player.place.at !== 'cab') return 'You have to be in the Cab'
    const other: Seat = player.place.seat === 'driver' ? 'passenger' : 'driver'
    if (inSeat(world, other)) return 'That seat is taken'
    sit(world, player, other)
    return null
  },
  leaveCab(world, player) {
    leaveCab(world, player)
    return null
  },
}

// Damage to the Truck and its Modules, and fixing it. Modules have their own health, separate from the Truck's.

import type { ModuleId } from '../basics.ts'
import { truckMaxHealth } from '../boosts.ts'
import type { HandlersFor } from '../commands.ts'
import { BALANCE, MODULES } from '../content/index.ts'
import { besideTruck, findModule, type World } from '../world.ts'
import { countIn, dropOnGround, takeStack } from './items.ts'
import { removeModule } from './queues.ts'
import { isNearTruck } from './truck.ts'

/** At zero, match-flow ends the match. */
export function damageTruck(world: World, amount: number): void {
  world.truck.hp = Math.max(0, world.truck.hp - amount)
}

/**
 * A destroyed Module is gone with everything it cost, finished or not. What was in a Cargo Hold spills on the ground
 * beside the Truck, where anyone (the Stranded too) can pick it up.
 */
export function damageModule(world: World, id: ModuleId, amount: number): void {
  const module = findModule(world, id)
  if (!module || module.state === 'planned') return
  // Once Deployed, the Launch Pad is the Truck. Losing it separately would leave the Rocket with nothing to stand on.
  if (module.kind === 'launchPad' && world.rocket) return damageTruck(world, amount)
  module.hp -= amount
  if (module.hp > 0) return
  dropOnGround(world, module.contents, besideTruck(world))
  module.contents = []
  removeModule(world, module)
}

/** Also called by Repair Drones, which pay Salvage for it. */
export function repairTruck(world: World, amount: number): void {
  world.truck.hp = Math.min(truckMaxHealth(world), world.truck.hp + amount)
}

export const repairCommands: HandlersFor<'repair'> = {
  repair(world, player, { what }) {
    if (!isNearTruck(world, player)) return 'Too far from the Truck'
    if (countIn(player.inventory, 'repairKit') < 1) return 'You need a Repair Kit'
    if (what.the === 'truck') {
      if (world.truck.hp >= truckMaxHealth(world)) return "It isn't damaged"
      repairTruck(world, BALANCE.repairKitHeals.truck)
    } else {
      const module = findModule(world, what.id)
      if (!module || module.state === 'planned') return "It isn't built yet"
      const full = MODULES[module.kind].hp
      if (module.hp >= full) return "It isn't damaged"
      module.hp = Math.min(full, module.hp + BALANCE.repairKitHeals.module)
    }
    takeStack(player.inventory, 'repairKit', 1)
    return null
  },
}

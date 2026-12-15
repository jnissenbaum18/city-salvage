// Building the Rocket: Deploy -> Rocket Hull -> Rocket Parts -> Launch Countdown -> board.

import type { HandlersFor } from '../commands.ts'
import { BALANCE, ROCKET_PARTS, keysOf } from '../content/index.ts'
import { besideTruck, workingModules, type Rocket, type World } from '../world.ts'
import { payFromTruck } from './items.ts'
import { changePhase, startCountdown } from './match-flow.ts'
import { putOnFoot } from './players.ts'
import { expansionUnderWay } from './queues.ts'
import { isNearTruck } from './truck.ts'

const isComplete = (rocket: Rocket): boolean => keysOf(ROCKET_PARTS).every((part) => rocket.installed.includes(part))

export function tickRocket(world: World): void {
  const hull = world.rocket?.hull
  if (hull?.state === 'building' && world.tick >= hull.doneAt) world.rocket!.hull = { state: 'built' }
}

export const rocketCommands: HandlersFor<
  'deploy' | 'buildHull' | 'installPart' | 'restartCountdown' | 'boardRocket' | 'leaveRocket'
> = {
  deploy(world) {
    const pads = workingModules(world, 'launchPad')
    if (pads.length === 0) return 'Build a Launch Pad first'
    if (world.queues.construction.some((j) => j.what.do === 'deconstruct' && pads.some((p) => 'module' in j.what && p.id === j.what.module)))
      return 'The Launch Pad is about to be deconstructed'
    if (expansionUnderWay(world)) return 'Wait for the Truck Expansion to finish'
    if (Math.abs(world.truck.speed) > 0.1) return 'Stop the Truck first'
    // This can't be undone.
    world.truck.route = null
    world.rocket = { hull: { state: 'none' }, installed: [] }
    changePhase(world, { name: 'deployed' })
    return null
  },
  buildHull(world) {
    const rocket = world.rocket!
    if (rocket.hull.state !== 'none') return 'The Rocket Hull is already under way'
    if (!payFromTruck(world, BALANCE.hullCost)) return 'Not enough Salvage'
    rocket.hull = { state: 'building', doneAt: world.tick + BALANCE.hullBuildTime }
    return null
  },
  installPart(world, _player, { part }) {
    const rocket = world.rocket!
    if (rocket.hull.state !== 'built') return 'Finish the Rocket Hull first'
    if (rocket.installed.includes(part)) return 'Already installed'
    if (!payFromTruck(world, { [part]: 1 })) return "That part isn't in the Truck"
    rocket.installed.push(part)
    if (isComplete(rocket)) startCountdown(world)
    return null
  },
  restartCountdown(world) {
    if (!isComplete(world.rocket!)) return 'Install every Rocket Part first'
    startCountdown(world)
    return null
  },
  boardRocket(world, player) {
    if (!isNearTruck(world, player)) return 'Too far from the Rocket'
    player.place = { at: 'rocket' }
    return null
  },
  leaveRocket(world, player) {
    putOnFoot(player, besideTruck(world))
    return null
  },
}

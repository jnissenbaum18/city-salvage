// The life of a match:
//
//   field -> deployed -> countdown -> ended (Extraction)
//               ^            |
//               +-- nobody --+
//                   aboard
//   Any of the first three -> ended (Defeat) when the Truck is destroyed.

import { BALANCE } from '../content/index.ts'
import { emit } from '../events.ts'
import { addUnit, besideTruck, type Phase, type World } from '../world.ts'
import { scheduleFall } from './falling-wreckage.ts'
import { spawnLoot } from './items.ts'
import { spawnStranded } from './stranded.ts'

export const isPlaying = (world: World): boolean => world.phase.name !== 'ended'

export function changePhase(world: World, phase: Phase): void {
  world.phase = phase
  emit(world, { type: 'phaseChanged', phase })
}

export function startMatch(world: World): void {
  for (let i = 0; i < BALANCE.startingRobots; i++) addUnit(world, 'robot', besideTruck(world, i * 3))
  spawnLoot(world)
  scheduleFall(world)
  spawnStranded(world)
}

export function startCountdown(world: World): void {
  changePhase(world, { name: 'countdown', endsAt: world.tick + BALANCE.launchCountdown })
}

export function advancePhase(world: World): void {
  // Checked first: if the Truck dies on the very tick the Rocket would launch, the team loses.
  if (world.truck.hp <= 0) return changePhase(world, { name: 'ended', outcome: { result: 'defeat' } })

  if (world.phase.name !== 'countdown' || world.tick < world.phase.endsAt) return
  const survivors = [...world.players.values()].filter((p) => p.place.at === 'rocket').map((p) => p.id)
  if (survivors.length > 0) return changePhase(world, { name: 'ended', outcome: { result: 'extraction', survivors } })

  // OPEN 3: back to 'deployed' with every part still installed. The Operator restarts a full countdown.
  emit(world, { type: 'countdownAborted' })
  changePhase(world, { name: 'deployed' })
}

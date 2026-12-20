// One step of the whole game. The order of these lines is a design decision:
//   decide -> move -> fight -> tidy up the dead -> economy -> see -> win or lose

import { applyCommands } from './rules.ts'
import type { Queued } from './commands.ts'
import type { World } from './world.ts'
import { tickAutopilot } from './systems/autopilot.ts'
import { tickCombat } from './systems/combat.ts'
import { tickStranded } from './systems/stranded.ts'
import { tickFallingWreckage } from './systems/falling-wreckage.ts'
import { tickItems } from './systems/items.ts'
import { advancePhase, isPlaying } from './systems/match-flow.ts'
import { tickPlayers, tickRespawns } from './systems/players.ts'
import { tickQueues } from './systems/queues.ts'
import { tickRocket } from './systems/rocket.ts'
import { tickTeam } from './systems/team.ts'
import { tickTruck } from './systems/truck.ts'
import { tickUnits } from './systems/units.ts'
import { tickVision } from './systems/vision.ts'

export function tick(world: World, commands: Queued[]): void {
  world.tick++
  world.events = []

  applyCommands(world, commands)
  if (!isPlaying(world)) return

  tickAutopilot(world) // the Truck's Standing Order, if nobody is in the Cab
  tickTruck(world) // first to move, so players riding in it move with it
  tickPlayers(world)
  tickUnits(world)
  tickStranded(world) // the Stranded decide and act, like players, on what they can see now

  tickCombat(world)
  tickRespawns(world)

  tickQueues(world) // Fabrication, construction and Research
  tickRocket(world)
  tickItems(world)
  tickFallingWreckage(world)

  tickVision(world) // after everything has moved, so snapshots are current
  tickTeam(world)
  advancePhase(world) // last, so it judges the finished tick
}

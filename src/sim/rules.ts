// Who may do what, and when. Checked once, here, before any system sees a command.
// The compiler rejects this file if a command has no rule or no handler.

import { autopilotCommands } from './systems/autopilot.ts'
import { cabCommands } from './systems/cab.ts'
import { gearCommands } from './systems/gear.ts'
import { itemCommands } from './systems/items.ts'
import { queueCommands } from './systems/queues.ts'
import { repairCommands } from './systems/repair.ts'
import { playerCommands } from './systems/players.ts'
import { rocketCommands } from './systems/rocket.ts'
import { teamCommands } from './systems/team.ts'
import { unitCommands } from './systems/units.ts'
import { isOperator } from './systems/cab.ts'
import { emit } from './events.ts'
import type { Command, CommandType, HandlersFor, Queued, Rejection } from './commands.ts'
import type { Phase, Player, World } from './world.ts'

type Who = 'anyone' | 'alive' | 'onFoot' | 'onFootOrTurret' | 'inCab' | 'onTurret' | 'inRocket' | 'operator' | 'operatorInScannerMode'
type When = Phase['name'][]
type Rule = { who: Who; when: When }

const PLAYING: When = ['field', 'deployed', 'countdown']

const RULES: Record<CommandType, Rule> = {
  chat: { who: 'anyone', when: [...PLAYING, 'ended'] },
  pingMap: { who: 'anyone', when: PLAYING },
  pingAim: { who: 'onFootOrTurret', when: PLAYING },
  requestBuild: { who: 'anyone', when: PLAYING },
  lockJob: { who: 'anyone', when: PLAYING }, // queues.ts checks it's your own job

  enterCab: { who: 'onFoot', when: PLAYING },
  switchSeat: { who: 'inCab', when: PLAYING },
  leaveCab: { who: 'inCab', when: PLAYING },

  moveStack: { who: 'alive', when: PLAYING }, // items.ts checks reach; the Operator reaches the whole Truck Inventory
  moveGear: { who: 'alive', when: PLAYING },
  equip: { who: 'alive', when: PLAYING },
  fitUpgrade: { who: 'alive', when: PLAYING },
  removeUpgrade: { who: 'alive', when: PLAYING },
  fitSuitUpgrade: { who: 'alive', when: PLAYING },
  removeSuitUpgrade: { who: 'alive', when: PLAYING },

  reload: { who: 'onFoot', when: PLAYING },
  useResupplyPack: { who: 'onFoot', when: PLAYING },
  repair: { who: 'onFoot', when: PLAYING },
  mountTurret: { who: 'onFoot', when: PLAYING },
  leaveTurret: { who: 'onTurret', when: PLAYING },
  revive: { who: 'onFoot', when: PLAYING },

  orderUnits: { who: 'operatorInScannerMode', when: PLAYING },
  orderTruck: { who: 'operatorInScannerMode', when: ['field'] },
  setStandingOrder: { who: 'operatorInScannerMode', when: ['field'] },

  fabricate: { who: 'operator', when: PLAYING },
  buildModule: { who: 'operator', when: PLAYING },
  deconstructModule: { who: 'operator', when: PLAYING },
  expandTruck: { who: 'operator', when: ['field'] },
  research: { who: 'operator', when: PLAYING },
  cancelJob: { who: 'operator', when: PLAYING }, // queues.ts checks locks
  dismissRequest: { who: 'operator', when: PLAYING },

  deploy: { who: 'operator', when: ['field'] },
  buildHull: { who: 'operator', when: ['deployed'] },
  installPart: { who: 'operator', when: ['deployed'] },
  restartCountdown: { who: 'operator', when: ['deployed'] },
  boardRocket: { who: 'onFoot', when: ['countdown'] },
  leaveRocket: { who: 'inRocket', when: ['countdown'] },
}

const HANDLERS: HandlersFor<CommandType> = {
  ...teamCommands, ...cabCommands, ...playerCommands, ...itemCommands, ...gearCommands,
  ...unitCommands, ...autopilotCommands, ...queueCommands, ...repairCommands, ...rocketCommands,
}

export function applyCommands(world: World, commands: Queued[]): void {
  for (const { from, command } of commands) {
    const player = world.players.get(from)
    if (!player?.connected) continue
    const reason = whyNotAllowed(world, player, RULES[command.type]) ?? handle(world, player, command)
    if (reason !== null) emit(world, { type: 'commandRejected', to: from, command: command.type, reason })
  }
}

function handle<T extends CommandType>(world: World, player: Player, command: Extract<Command, { type: T }>): Rejection {
  const handler = HANDLERS[command.type as T]
  return handler(world, player, command)
}

function whyNotAllowed(world: World, player: Player, rule: Rule): Rejection {
  if (!rule.when.includes(world.phase.name)) return "You can't do that now"
  const { place } = player
  switch (rule.who) {
    case 'anyone': return null
    case 'alive': return place.at === 'dead' ? "You're dead" : place.at === 'downed' ? "You're Downed" : null
    case 'onFootOrTurret': return place.at === 'foot' || place.at === 'turret' ? null : 'You have to be on foot or at a turret'
    case 'onFoot': return place.at === 'foot' ? null : 'You have to be on foot'
    case 'inCab': return place.at === 'cab' ? null : 'You have to be in the Cab'
    case 'onTurret': return place.at === 'turret' ? null : "You aren't at a turret"
    case 'inRocket': return place.at === 'rocket' ? null : "You aren't in the Rocket"
    case 'operator': return isOperator(world, player) ? null : 'Only the Operator can do that'
    case 'operatorInScannerMode':
      return place.at === 'cab' && place.seat === 'passenger' ? null : 'Only the Operator in Scanner Mode can do that'
  }
}

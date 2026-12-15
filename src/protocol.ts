// Every message between a browser and the server. All JSON over one WebSocket, which arrives in order.

import { bool, command, input, object, text, type Check } from './checks.ts'
import type { Command, Input } from './sim/commands.ts'
import type { View } from './sim/view.ts'
import type { Party } from './server/lobby.ts'

export type ToServer =
  | { type: 'join'; party: string; token: string; name: string } // the browser keeps the token, for reconnecting
  | { type: 'ready'; ready: boolean }
  | { type: 'fill'; fill: boolean } // may strangers fill the empty places?
  | { type: 'input'; input: Input }
  | { type: 'command'; command: Command }

export type ToClient =
  | { type: 'joined'; you: string }
  | { type: 'refused'; reason: string }
  | { type: 'party'; party: Party } // whenever anything about the party changes
  | { type: 'view'; view: View } // PASS 6: send only what changed since the last one

const MESSAGES: { [T in ToServer['type']]: Check<Omit<Extract<ToServer, { type: T }>, 'type'>> } = {
  join: object({ party: text(64), token: text(64), name: text(24) }),
  ready: object({ ready: bool }),
  fill: object({ fill: bool }),
  input: object({ input }),
  command: object({ command }),
}

/** Null for anything malformed. */
export function parseToServer(json: string): ToServer | null {
  try {
    const message = JSON.parse(json)
    if (!Object.hasOwn(MESSAGES, message.type)) return null
    const type = message.type as ToServer['type']
    return { type, ...MESSAGES[type](message) } as ToServer
  } catch {
    return null
  }
}

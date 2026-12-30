// What the browser knows: exactly what the server sent. No DOM, so scenarios use it too.

import { applyChanges } from '../changes.ts'
import type { DevState } from '../dev-messages.ts'
import type { ToClient } from '../protocol.ts'
import type { LobbyState } from '../lobby-state.ts'
import type { Sharing } from '../sharing-state.ts'
import type { GameMap } from '../sim/map/types.ts'
import type { View } from '../sim/view.ts'

export type State = {
  you: number | null
  lobby: LobbyState | null
  map: GameMap | null
  view: View | null
  notice: string | null
  refused: string | null
  /** Null until somebody in this match uses dev mode. */
  dev: DevState | null
  /** Only known at the computer running the game. */
  sharing: Sharing | null
}

export const createState = (): State => ({ you: null, lobby: null, map: null, view: null, notice: null, refused: null, sharing: null, dev: null })

export function receive(state: State, message: ToClient): void {
  switch (message.type) {
    case 'joined':
      state.you = message.you
      state.map = null
      state.view = null
      state.dev = null
      state.sharing = null
      return
    case 'sharing':
      state.notice = null
      state.sharing = message.sharing
      return
    case 'lobby':
      state.notice = null // whatever was wrong has been changed
      state.lobby = message.lobby
      if (!message.lobby.playing) {
        state.map = null
        state.view = null
        state.dev = null
      }
      return
    case 'match':
      state.notice = null
      state.map = message.map
      state.view = null
      state.dev = null
      return
    case 'dev':
      state.dev = message.dev
      return
    case 'view':
      state.view = message.view
      return
    case 'changes':
      if (state.view) state.view = applyChanges(state.view, message.changes)
      return
    case 'notice':
      state.notice = message.text
      return
    case 'refused':
      state.refused = message.reason
  }
}

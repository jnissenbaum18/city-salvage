// The browser's side: keeps the latest state, picks the screen, and sends what the player does.
// The engine is behind Renderer, so moving off Babylon.js means writing another one.

import type { SurfaceId } from '../sim/basics.ts'
import type { View } from '../sim/view.ts'
import type { Party } from '../server/lobby.ts'
import type { ToClient, ToServer } from '../protocol.ts'

export type Screen = 'connecting' | 'refused' | 'lobby' | 'matchQueue' | 'firstPerson' | 'drive' | 'scanner' | 'turret' | 'aboard' | 'downed' | 'dead' | 'end'

/** Everything a Renderer needs. It already has the city itself, built from the same map file. */
export type State = {
  you: string | null
  refused: string | null
  party: Party | null
  /** Null outside a match. After one ends, it stays until the player closes the end screen. */
  view: View | null
  /** Everything Mapped so far. The Scanner and Field Map draw it dark, and view.observedSurfaces bright. */
  mapped: Set<SurfaceId>
}

export type Renderer = { draw(screen: Screen, state: State): void }

export type Client = {
  receive(text: string): void
  send(message: ToServer): void
  closeEndScreen(): void
  /** Called every animation frame. */
  frame(): void
}

/** Entering the Truck changes what game you're playing. This is where that happens. */
export function screenFor({ refused, party, view }: State): Screen {
  if (refused !== null) return 'refused'
  if (!view) return !party ? 'connecting' : party.state.in === 'lobby' ? 'lobby' : 'matchQueue'
  if (view.phase.name === 'ended') return 'end'
  const { place } = view.you
  switch (place.at) {
    case 'foot': return 'firstPerson'
    case 'cab': return place.seat === 'driver' ? 'drive' : 'scanner'
    case 'turret': return 'turret'
    case 'rocket': return 'aboard'
    case 'downed': return 'downed'
    case 'dead': return 'dead'
  }
}

export function createClient(sendText: (text: string) => void, renderer: Renderer): Client {
  const state: State = { you: null, refused: null, party: null, view: null, mapped: new Set() }
  return {
    receive(text) {
      const message = JSON.parse(text) as ToClient
      switch (message.type) {
        case 'joined':
          state.you = message.you
          state.mapped.clear() // the server sends the whole map again after a reconnect
          return
        case 'refused':
          state.refused = message.reason
          return
        case 'party':
          if (message.party.state.in === 'match' && state.party?.state.in !== 'match') {
            state.view = null
            state.mapped.clear()
          }
          state.party = message.party
          return
        case 'view':
          state.view = message.view
          for (const surface of message.view.newlyMapped) state.mapped.add(surface)
          // PASS 6: play view.events; replay inputs newer than view.you.input.seq on top of the server's position
      }
    },
    // PASS 6: on input, also move yourself at once with city's moveBody, the same function the server uses
    send: (message) => sendText(JSON.stringify(message)),
    closeEndScreen() {
      if (state.view?.phase.name === 'ended') state.view = null
    },
    frame() {
      // PASS 6: draw everyone else slightly in the past, blending between the last two views
      renderer.draw(screenFor(state), state)
    },
  }
}

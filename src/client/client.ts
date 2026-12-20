// The browser's side: keeps the latest state, picks the screen, and sends what the player does.
// The engine is behind Renderer, so moving off Babylon.js means writing another one.

import type { SurfaceId } from '../sim/basics.ts'
import type { City } from '../sim/city/index.ts'
import type { Input } from '../sim/commands.ts'
import { suitStats, walkingPace } from '../sim/systems/gear.ts'
import { walk } from '../sim/systems/players.ts'
import type { View } from '../sim/view.ts'
import type { Body, World } from '../sim/world.ts'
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
  /**
   * Where you are on foot by your own reckoning: the server's last word, plus the moves it hasn't answered yet,
   * worked out with the same walking rules. Null when you aren't on foot.
   */
  predicted: Body | null
}

export type Renderer = { draw(screen: Screen, state: State): void }

export type Client = {
  receive(text: string): void
  send(message: ToServer): void
  /** Called once a tick with the keys held: sends them, and moves you at once by your own reckoning. */
  hold(input: Omit<Input, 'seq'>): void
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

/** How many unanswered moves to keep. More than a second behind, something's wrong, and the server's word stands. */
const REMEMBERED = 60

/** With `city`, it predicts your own movement; without (as in scenarios), it just shows what the server says. */
export function createClient(sendText: (text: string) => void, renderer: Renderer, city: City | null = null): Client {
  const state: State = { you: null, refused: null, party: null, view: null, mapped: new Set(), predicted: null }
  let seq = 0
  const unanswered: Input[] = []

  /** One tick of walking, with the server's rules and only what the client knows. */
  function step(body: Body, input: Input): void {
    const { view } = state
    if (!city || !view) return
    const known = { city, truck: view.truck, tick: view.tick, players: new Map(), entities: new Map() } as unknown as World
    walk(known, body, input, suitStats(view.you).speedTimes * walkingPace({ ...view.you, input }))
  }

  /** Start from where the server says you are, then replay every move it hasn't answered yet. */
  function reconcile(): void {
    const { view } = state
    const place = view?.you.place
    if (!view || place?.at !== 'foot' || !city) {
      state.predicted = null
      unanswered.length = 0
      return
    }
    while (unanswered.length > 0 && unanswered[0]!.seq <= view.you.input.seq) unanswered.shift()
    const body: Body = { ...place.body, position: { ...place.body.position } }
    if (place.body.aboard) body.aboard = { ...place.body.aboard }
    for (const input of unanswered) step(body, input)
    state.predicted = body
  }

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
          reconcile()
      }
    },
    send: (message) => sendText(JSON.stringify(message)),
    hold(keys) {
      const input: Input = { ...keys, seq: ++seq }
      sendText(JSON.stringify({ type: 'input', input } satisfies ToServer))
      if (!state.predicted) return
      unanswered.push(input)
      if (unanswered.length > REMEMBERED) unanswered.shift()
      step(state.predicted, input)
    },
    closeEndScreen() {
      if (state.view?.phase.name === 'ended') state.view = null
    },
    frame() {
      renderer.draw(screenFor(state), state)
    },
  }
}

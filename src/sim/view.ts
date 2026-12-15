// What one player is allowed to know. The only place that decides it (ADR 0002).
//
// The team shares all its knowledge, so everyone gets the same city. Only "you" differs.
// How it's shown (Silhouettes, Scanner, Field Map) is up to the client.

import { distance, type PlayerId, type SurfaceId, type Vec3 } from './basics.ts'
import type { GameEvent } from './events.ts'
import type { BuildRequest, Entity, Phase, Ping, Place, Player, Queues, Rocket, Truck, World } from './world.ts'
import { BALANCE, type TechKind } from './content/index.ts'
import { positionOf } from './world.ts'
import { operator } from './systems/cab.ts'

export type View = {
  tick: number
  phase: Phase
  you: Player // includes input.seq, which the client uses to correct its predicted movement
  team: Teammate[]
  operator: PlayerId | null
  truck: Truck
  rocket: Rocket | null
  entities: Entity[]
  newlyMapped: SurfaceId[]
  observedSurfaces: SurfaceId[]
  queues: Queues
  researched: TechKind[]
  buildRequests: BuildRequest[]
  pings: Ping[]
  events: GameEvent[]
}

export type Teammate = {
  id: PlayerId; name: string; connected: boolean; hp: number
  place: Place; position: Vec3 | null
  /** Seen by another friendly entity, so drawn as a green Silhouette through walls. */
  silhouette: boolean
}

export function viewFor(world: World, id: PlayerId, mappedSoFar: number): View {
  const you = world.players.get(id)
  if (!you) throw new Error(`No player ${id} in this match`)
  const { knowledge } = world
  return {
    tick: world.tick,
    phase: world.phase,
    you,
    team: [...world.players.values()].filter((p) => p !== you).map((p) => ({
      id: p.id, name: p.name, connected: p.connected, hp: p.hp, place: p.place,
      position: positionOf(world, p), silhouette: knowledge.observedPlayers.has(p.id),
    })),
    operator: operator(world)?.id ?? null,
    truck: world.truck,
    rocket: world.rocket,
    // The team's own Units, and anyone can see something falling out of the sky. The rest has to be Observed.
    entities: [...world.entities.values()].filter((e) => (e.kind === 'unit' && e.crew === null) || e.kind === 'falling' || knowledge.observedEntities.has(e.id)),
    newlyMapped: [...knowledge.mapped].slice(mappedSoFar),
    observedSurfaces: [...knowledge.observedSurfaces],
    queues: world.queues,
    researched: world.researched,
    buildRequests: world.buildRequests,
    pings: world.pings,
    events: world.events.filter((e) => mayKnow(world, e, you)),
  }
}

function mayKnow(world: World, event: GameEvent, you: Player): boolean {
  if (event.type === 'commandRejected') return event.to === you.id
  // Only if you're close enough to hear it, so sound can't reveal the whole city.
  if (event.type === 'shot') {
    const ears = positionOf(world, you)
    return ears !== null && Math.min(distance(ears, event.from), distance(ears, event.to)) <= BALANCE.hearing
  }
  if (event.type === 'noise' || event.type === 'shout') {
    const ears = positionOf(world, you)
    return ears !== null && distance(ears, event.at) <= BALANCE.hearing * (event.type === 'noise' ? event.loudness : 0.5)
  }
  return true
}

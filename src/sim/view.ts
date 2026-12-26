// What a Player may know, and the only place that decides it (ADR 0002). Whatever isn't put in here never leaves the server.

import type { EntityId, PlayerId, Point, TeamId } from './basics.ts'
import { canSee } from './systems/vision.ts'
import { championOf, type Entity, type World } from './world.ts'

/** An entity as seen. No destination, path or anything else its owner alone should know. */
export type Seen = {
  id: EntityId
  kind: Entity['kind']
  team: TeamId
  owner: PlayerId | null
  x: number
  y: number
  facing: number
}

/** What both Teams are told about every Player. */
export type PublicPlayer = { id: PlayerId; name: string; team: TeamId; ai: boolean; connected: boolean }

export type View = {
  tick: number
  you: { player: PlayerId; team: TeamId; champion: EntityId; destination: Point | null }
  players: PublicPlayer[]
  /** Your Team's own, and whatever else it can see right now. In id order. */
  entities: Seen[]
  /** Tiles, in order. */
  visible: number[]
  explored: number[]
}

export function viewFor(world: World, id: PlayerId): View {
  const player = world.players.get(id)
  if (!player) throw new Error(`No Player ${id} in this match`)
  const team = world.teams[player.team]

  const entities: Seen[] = []
  for (const entity of world.entities.values())
    if (entity.team === team.id || canSee(world.map, team, entity)) entities.push(asSeen(entity))
  entities.sort((a, b) => a.id - b.id)

  const to = championOf(world, id)?.destination
  return {
    tick: world.tick,
    you: { player: id, team: team.id, champion: player.champion, destination: to ? { x: Math.round(to.x), y: Math.round(to.y) } : null },
    players: [...world.players.values()].map((p) => ({ id: p.id, name: p.name, team: p.team, ai: p.ai, connected: p.connected })),
    entities,
    visible: tilesSet(team.visible),
    explored: tilesSet(team.explored),
  }
}

function asSeen(entity: Entity): Seen {
  const { id, kind, team, owner } = entity
  return {
    id, kind, team, owner,
    x: Math.round(entity.x),
    y: Math.round(entity.y),
    facing: entity.shape === 'body' ? Math.round(entity.facing * 100) / 100 : 0,
  }
}

function tilesSet(flags: Uint8Array): number[] {
  const tiles: number[] = []
  for (let i = 0; i < flags.length; i++) if (flags[i]) tiles.push(i)
  return tiles
}

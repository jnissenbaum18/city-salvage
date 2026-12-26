// All the state of one match, as plain data. Anything a Team owns lives on that Team.

import { TEAMS, type EntityId, type PlayerId, type Point, type TeamId } from './basics.ts'
import { TUNING } from './content/tuning.ts'
import { generateMap } from './map/generate.ts'
import { areaCentre, createTerrain, TILES, type Terrain } from './map/terrain.ts'
import type { GameMap } from './map/types.ts'
import { createRandom } from './random.ts'

type OnMap = { id: EntityId; team: TeamId; x: number; y: number }

export type Champion = OnMap & {
  kind: 'champion'
  owner: PlayerId
  /** Radians: the way it faces. */
  facing: number
  /** Where it was told to go. Only its owner is ever told. */
  destination: Point | null
  path: Point[]
  heldUp: number
}

/** No Player owns a Core. */
export type Core = OnMap & { kind: 'core'; owner: null }

export type Entity = Champion | Core

export type Player = {
  id: PlayerId
  name: string
  team: TeamId
  ai: boolean
  connected: boolean
  champion: EntityId
}

export type Team = {
  id: TeamId
  core: EntityId
  /** By tile: 1 where the Team can see now. */
  visible: Uint8Array
  /** By tile: 1 where it has ever seen. */
  explored: Uint8Array
}

export type World = {
  tick: number
  map: GameMap
  terrain: Terrain
  teams: Record<TeamId, Team>
  players: Map<PlayerId, Player>
  entities: Map<EntityId, Entity>
  /** For ids. The server's comes from a source nobody can predict, unrelated to the seed. */
  secret: Secret
}

/** A random whole number nobody can predict. */
export type Secret = () => number

export type PlayerSetup = { name: string; team: TeamId; ai: boolean }

export function createWorld(seed: number, setup: readonly PlayerSetup[], secret: Secret = repeatable(seed)): World {
  const map = generateMap(createRandom(seed))
  const terrain = createTerrain(map)
  const entities = new Map<EntityId, Entity>()
  const players = new Map<PlayerId, Player>()

  const teams = {} as Record<TeamId, Team>
  for (const team of TEAMS) {
    const area = map.cores.find((c) => c.team === team)
    if (!area) throw new Error(`No Core for team ${team}`)
    const core: Core = { kind: 'core', id: newId(secret, entities), team, owner: null, ...areaCentre(area) }
    entities.set(core.id, core)
    teams[team] = { id: team, core: core.id, visible: new Uint8Array(TILES), explored: new Uint8Array(TILES) }
  }

  const places: Record<TeamId, number> = { 0: 0, 1: 0 }
  setup.forEach(({ name, team, ai }, index) => {
    const place = places[team]++
    if (place >= TUNING.maxTeamSize) throw new Error(`Team ${team} is too big`)
    const id = index as PlayerId
    const core = entities.get(teams[team].core)!
    // each Team sets out toward the other
    const forward = core.x < (map.width * map.tile) / 2 ? 1 : -1
    const champion: Champion = {
      kind: 'champion',
      id: newId(secret, entities),
      team,
      owner: id,
      x: core.x + forward * TUNING.spawnAhead,
      y: core.y + forward * TUNING.spawnAside[place]!,
      facing: forward > 0 ? 0 : Math.PI,
      destination: null,
      path: [],
      heldUp: 0,
    }
    entities.set(champion.id, champion)
    players.set(id, { id, name, team, ai, connected: !ai, champion: champion.id })
  })

  return { tick: 0, map, terrain, teams, players, entities, secret }
}

/** For scenarios, which have to play the same way every time. */
function repeatable(seed: number): Secret {
  const random = createRandom(seed ^ 0x5f3759df)
  return () => random.whole(1, 2_000_000_000)
}

/** Ids are scattered, so that they don't tell the other Team how many things have been made. */
function newId(secret: Secret, entities: Map<EntityId, Entity>): EntityId {
  for (;;) {
    const id = secret() as EntityId
    if (!entities.has(id)) return id
  }
}

export function championOf(world: World, player: PlayerId): Champion | null {
  const found = world.players.get(player)
  const entity = found && world.entities.get(found.champion)
  return entity?.kind === 'champion' ? entity : null
}

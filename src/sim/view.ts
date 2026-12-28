// What a Player may know, and the only place that decides it (ADR 0002). Whatever isn't put in here never leaves the server.

import { TEAMS, type EntityId, type PlayerId, type Point, type Side, type TeamId } from './basics.ts'
import type { Loadout, Slot } from './content/abilities.ts'
import type { CombatTest } from './content/combat-test.ts'
import type { BuildingKind, Kind } from './content/kinds.ts'
import { teamLevelOf, toNextLevel } from './systems/rewards.ts'
import { canSee, canSeePoint } from './systems/vision.ts'
import { championOf, type Entity, type Happening, type Team, type Witnessed, type World } from './world.ts'

/** An entity as seen. No task, path, target or cooldown: nothing its owner alone should know. */
export type Seen = {
  id: EntityId
  kind: Kind
  team: Side
  owner: PlayerId | null
  x: number
  y: number
  facing: number
  health: number
  maxHealth: number
  slowed: boolean
  hasted: boolean
}

/** What both Teams are told about every Player. Champion deaths are announced, without saying where. */
export type PublicPlayer = {
  id: PlayerId
  name: string
  team: TeamId
  ai: boolean
  connected: boolean
  level: number
  respawnAt: number | null
}

/** An enemy building out of sight, as last seen: no health. */
export type KnownBuilding = { id: EntityId; kind: BuildingKind; team: TeamId; x: number; y: number }

/** Only told once it's over, when nothing is left to hide. */
export type Result = {
  winner: TeamId | 'draw'
  players: { id: PlayerId; kills: number; deaths: number; lost: number }[]
}

export type View = {
  tick: number
  test: CombatTest
  you: {
    player: PlayerId
    team: TeamId
    champion: EntityId
    /** Whole numbers, and only ever your own. */
    xp: number
    nextLevel: number | null
    destination: Point | null
    abilities: Loadout
    ready: Record<Slot, number>
  }
  players: PublicPlayer[]
  /** Both Teams' levels are public. Their XP isn't. */
  teamLevels: Record<TeamId, number>
  /** Your Team's own, and whatever else it can see right now. In id order. */
  entities: Seen[]
  remembered: KnownBuilding[]
  bolts: { x: number; y: number; dx: number; dy: number; team: TeamId }[]
  meteors: { x: number; y: number; landsAt: number; team: TeamId }[]
  /** What your Team witnessed since the last update. */
  events: Witnessed[]
  result: Result | null
  /** Tiles, in order. */
  visible: number[]
  explored: number[]
}

const rounded = ({ x, y }: Point): Point => ({ x: Math.round(x), y: Math.round(y) })

export function viewFor(world: World, id: PlayerId): View {
  const player = world.players.get(id)
  if (!player) throw new Error(`No Player ${id} in this match`)
  const team = world.teams[player.team]
  const { map } = world

  const entities: Seen[] = []
  for (const entity of world.entities.values())
    if (entity.team === team.id || canSee(map, team, entity)) entities.push(asSeen(world, entity))
  entities.sort((a, b) => a.id - b.id)

  const remembered: KnownBuilding[] = []
  for (const seen of team.remembered.values())
    if (!canSee(map, team, seen)) remembered.push({ id: seen.id, kind: seen.kind, team: seen.team, ...rounded(seen) })
  remembered.sort((a, b) => a.id - b.id)

  const champion = championOf(world, id)
  const task = champion?.task
  const going = task?.do === 'move' || task?.do === 'attackMove' ? task.to : null

  return {
    tick: world.tick,
    test: world.test,
    you: {
      player: id,
      team: team.id,
      champion: player.champion,
      xp: Math.floor(player.xp),
      nextLevel: toNextLevel(player.level),
      destination: going ? rounded(going) : null,
      abilities: { ...player.abilities },
      ready: { ...player.ready },
    },
    players: [...world.players.values()].map((p) => ({
      id: p.id, name: p.name, team: p.team, ai: p.ai, connected: p.connected, level: p.level, respawnAt: p.respawnAt,
    })),
    teamLevels: { 0: teamLevelOf(world.teams[0]), 1: teamLevelOf(world.teams[1]) },
    entities,
    remembered,
    bolts: world.bolts
      .filter((bolt) => bolt.team === team.id || canSeePoint(map, team, bolt))
      .map((bolt) => ({ ...rounded(bolt), dx: Math.round(bolt.dx), dy: Math.round(bolt.dy), team: bolt.team })),
    meteors: world.meteors
      .filter((meteor) => meteor.team === team.id || canSeePoint(map, team, meteor))
      .map((meteor) => ({ ...rounded(meteor), landsAt: meteor.landsAt, team: meteor.team })),
    events: [...team.events],
    result: world.winner === null ? null : {
      winner: world.winner,
      players: [...world.players.values()].map((p) => ({ id: p.id, ...p.stats })),
    },
    visible: tilesSet(team.visible),
    explored: tilesSet(team.explored),
  }
}

function asSeen(world: World, entity: Entity): Seen {
  const { id, kind, team, owner } = entity
  const body = entity.shape === 'body' ? entity : null
  return {
    id, kind, team, owner,
    ...rounded(entity),
    facing: body ? Math.round(body.facing * 10) / 10 : 0,
    health: Math.ceil(entity.health),
    maxHealth: Math.round(entity.maxHealth),
    slowed: body !== null && body.slowUntil > world.tick,
    hasted: body !== null && (body.cryUntil > world.tick || body.rageUntil > world.tick),
  }
}

/** Most events kept for one update. A fight bigger than this only loses effects. */
const MOST_EVENTS = 300

/** Hands each Team what it saw of this tick. Called once vision is up to date. */
export function witness(world: World): void {
  for (const id of TEAMS) {
    const team = world.teams[id]
    for (const happening of world.happened) {
      if (team.events.length >= MOST_EVENTS) break
      const seen = witnessed(world, team, happening)
      if (seen) team.events.push(seen)
    }
  }
  world.happened = []
}

function witnessed(world: World, team: Team, happening: Happening): Witnessed | null {
  const sees = (at: Point, whose: Side): boolean => whose === team.id || canSeePoint(world.map, team, at)
  switch (happening.type) {
    case 'alarm':
      return happening.team === team.id ? { ...happening, at: rounded(happening.at) } : null
    case 'shot': {
      const from = sees(happening.from, happening.team)
      const to = sees(happening.to, happening.victimTeam)
      if (!from && !to) return null
      // a shot out of the fog shows where it lands, and not who fired it or from where
      return {
        type: 'shot',
        from: from ? rounded(happening.from) : null,
        to: to ? rounded(happening.to) : null,
        by: from ? happening.by : null,
        team: from ? happening.team : null,
      }
    }
    default:
      return sees(happening.at, happening.team) ? { ...happening, at: rounded(happening.at) } : null
  }
}

function tilesSet(flags: Uint8Array): number[] {
  const tiles: number[] = []
  for (let i = 0; i < flags.length; i++) if (flags[i]) tiles.push(i)
  return tiles
}

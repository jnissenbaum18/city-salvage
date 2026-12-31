// What a computer player remembers between looks, and what a Team's computer players share.

import { TICK, distance, ticks, type EntityId, type PlayerId, type Point } from '../sim/basics.ts'
import { isHero } from '../sim/content/heroes.ts'
import { kindOf, bodyOf, type BodyKind } from '../sim/content/kinds.ts'
import { type Branch } from '../sim/content/talents.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { Order } from '../sim/orders.ts'
import type { Random } from '../sim/random.ts'
import type { Known } from '../sim/shared/known.ts'
import type { Price } from '../sim/shared/prices.ts'
import type { Seen } from '../sim/view.ts'
import type { Atlas } from './atlas.ts'
import type { KnownGate, Reach } from './gates.ts'
import { AI } from './tuning.ts'
import { raidersNear, raiderSize } from './waves.ts'

/** All of it is what the Team could tell each other. */
export type TeamMind = {
  war: { id: number; until: number; at: Point } | null
  wars: number
  /** Enemy Army Units as last seen. */
  lastSeen: Map<EntityId, { population: number; at: number }>
  /** By a Camp's middle tile: when it's worth going to again. */
  camps: Map<number, number>
  /** Where each Player's Champion last went to look (explore.ts), and the squares it couldn't get a look at. */
  looks: Map<PlayerId, { square: number; at: Point; since: number }>
  hopeless: Set<number>
  /** Kept for lines, and how many Nodes were known when it was worked out. */
  keptClear: Set<number> | null
  clearFor: number
  /** By Relic: when it's worth trying for again. */
  relicsLeft: Map<EntityId, number>
  /** And by find. */
  findsLeft: Map<EntityId, number>
  /** And by the tile of a flag. */
  flagsLeft: Map<number, number>
  /** The crossings its Team has seen shut, and where it can walk to (gates.ts). */
  gates: KnownGate[]
  reach: Reach | null
  /** Who's doing the factory. */
  lead: PlayerId | null
}

export const createTeamMind = (): TeamMind => ({ war: null, wars: 0, lastSeen: new Map(), camps: new Map(), looks: new Map(), hopeless: new Set(), keptClear: null, clearFor: -1, relicsLeft: new Map(), findsLeft: new Map(), flagsLeft: new Map(), gates: [], reach: null, lead: null })

export type Mind = {
  id: PlayerId
  random: Random
  lean: Branch
  /** Attacks come this many times as slowly. */
  pace: number
  /** It plays a teammate's role, by its lean. */
  roles: boolean
  team: TeamMind
  /** The Steps still to buy. */
  steps: Branch[]
  planAt: number
  /** By factory job: when it's worth searching for again. */
  retryAt: Map<string, number>
  /** By machine: where along its lines it looks for a way to feed it next. */
  tapped: Map<string, number>
  /** The rest of what it's building, still to be ordered. */
  pending: Order[]
  /** When it gives up on those it can't get in sight of. */
  pendingUntil: number
  /** What it's saving for, since it last looked. */
  saving: Price | null
  /** A place to go so that it can build there. */
  visit: Point | null
  /** With Roles, the Engineer's Builder that's out to see something, and where. */
  walks: { id: EntityId; to: Point } | null
  /** There's something it could buy, and it isn't beside its Core. */
  shops: boolean
  out: Set<EntityId>
  /** Out for the big monster. */
  monster: boolean
  /** Out to open a crossing: its army, and its Champion alone. */
  opening: boolean
  opensAlone: boolean
  /** When its army last turned on the other Team's. */
  chasedAt: number
  /** Since when its army holds the middle, and whether it's on the far side of the big monster. */
  heldFrom: number | null
  crosses: boolean
  /** Its Unit that's out looking, when it may send the next, and how many Camps and shut crossings were known when it last set its way. */
  scout: EntityId | null
  scoutFrom: number
  scoutFound: number
  /** How many Camps and shut crossings its Team had found when its army last set its way. */
  found: number
  /** How much more army it wants before trying again, after a hunt that failed. */
  wary: number
  sent: number
  waves: number
  nextAttack: number
  joined: number
  /** When it may next change its army's formation. */
  formAt: number
  healing: boolean
  /** Where each of its bodies was, last look. */
  stood: Map<EntityId, Point>
  scoutAt: number
  /** The Relic it's after, and since when. */
  relic: { id: EntityId; since: number; opens: boolean } | null
  find: { id: EntityId; since: number } | null
  /** The flags its Champion and its army are after. */
  flags: Record<'champion' | 'army', { tile: number; since: number } | null>
  /** The place a teammate asked to have defended or attacked that it's on, and whether its army has been sent. */
  helping: { id: number; at: Point; since: number; set: boolean; /** Then all of the army goes, and siege engines if there's something for them. */ attack: 'units' | 'all' | null } | null
}

export function createMind(id: PlayerId, random: Random, lean: Branch, pace: number, roles: boolean, team: TeamMind): Mind {
  return {
    id, random, lean, pace, roles, team,
    steps: [],
    planAt: 0,
    retryAt: new Map(),
    tapped: new Map(),
    pending: [],
    pendingUntil: 0,
    saving: null,
    visit: null,
    walks: null,
    shops: false,
    out: new Set(),
    monster: false,
    opening: false,
    opensAlone: false,
    scout: null,
    chasedAt: 0,
    heldFrom: null,
    crosses: false,
    scoutFrom: 0,
    scoutFound: 0,
    found: 0,
    wary: 0,
    sent: 0,
    waves: 0,
    nextAttack: AI.army.firstAttack * pace,
    joined: 0,
    formAt: 0,
    healing: false,
    stood: new Map(),
    scoutAt: AI.champion.scoutEvery,
    relic: null,
    find: null,
    flags: { champion: null, army: null },
    helping: null,
  }
}

/** One look: everything worked out from this View. */
export type Look = {
  mind: Mind
  known: Known
  atlas: Atlas
  seconds: number
  send(order: Order): void
  mine: Seen[]
  army: Seen[]
  enemies: Seen[]
  /** The nearest enemy, or wave's monster, to the Core among those close enough to be a threat. */
  threat: Seen | null
  threatSize: number
  /** Hasn't moved since last look, and has nothing to hit. */
  idle(body: Seen): boolean
}

/** Whether it's the one that stays home and builds. */
export function staysHome({ mind, known }: Pick<Look, 'mind' | 'known'>): boolean {
  if (!mind.roles || mind.lean !== 'engineer') return false
  const { you } = known.view
  // somebody else has to be there to go out
  return known.view.players.some((player) => player.team === you.team && player.id !== you.player)
}

export function isArmy(seen: Seen): boolean {
  const stats = kindOf(seen.kind)
  return stats.shape === 'body' && stats.role === 'army'
}

export const populationOf = (seen: Seen): number => (kindOf(seen.kind).shape === 'body' ? (bodyOf(seen.kind as BodyKind).population ?? 0) : 0)

export function lookAround(mind: Mind, known: Known, atlas: Atlas, send: (order: Order) => void): Look {
  const { view } = known
  const seconds = view.tick * TICK
  const mine: Seen[] = []
  const army: Seen[] = []
  const enemies: Seen[] = []
  for (const seen of view.entities) {
    const stats = kindOf(seen.kind)
    if (stats.shape !== 'body') continue
    if (seen.team !== null && seen.team !== view.you.team) enemies.push(seen)
    else if (seen.owner === view.you.player) {
      mine.push(seen)
      if (stats.role === 'army') army.push(seen)
    }
  }
  for (const seen of enemies) {
    const population = populationOf(seen)
    if (population) mind.team.lastSeen.set(seen.id, { population, at: view.tick })
  }
  for (const [id, { at }] of mind.team.lastSeen) if (view.tick - at > ticks(AI.army.forgetAfter)) mind.team.lastSeen.delete(id)

  const round = TUNING.building.aroundCore[view.teamLevels[view.you.team] - 1]! + AI.army.defendRound
  let threat: Seen | null = null
  let threatSize = 0
  for (const seen of [...enemies, ...raidersNear(known, atlas.core, round)]) {
    const away = distance(seen, atlas.core)
    if (away >= round) continue
    threatSize += seen.team === null ? raiderSize(seen) : isHero(seen.kind) ? AI.army.smallRaid : populationOf(seen)
    if (!threat) threat = seen
    else {
      const by = away - distance(threat, atlas.core)
      if (by < 0 || (by === 0 && atlas.before(seen, threat) < 0)) threat = seen
    }
  }
  const stood = mind.stood
  const now = new Map<EntityId, Point>()
  for (const body of mine) now.set(body.id, { x: body.x, y: body.y })
  mind.stood = now

  return {
    mind, known, atlas, seconds, send, mine, army, enemies, threat, threatSize,
    idle(body) {
      const was = stood.get(body.id)
      if (was && distance(was, body) > 3) return false
      const reach = (kindOf(body.kind).attack?.reach ?? 0) + 20
      return !enemies.some((enemy) => distance(enemy, body) < reach)
    },
  }
}

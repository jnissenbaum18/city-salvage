// What a Player may know, and the only place that decides it (ADR 0002). Whatever isn't put in here never leaves the server.
//
//   public        Levels, Team levels, talents, Champion deaths
//   once seen     the ground: Nodes, rocks and Camp places, by tile
//   by sight      whatever stands or moves, how built it is, what's on a Belt or the ground, and thorns, Relics, finds and whose flag stands where a Camp was, which stay as last seen
//   the Team's    its store of goods, what its Players ask each other for, what's inside its buildings, and its Players' Gear (which the other Team sees on a Champion in sight)
//   the Player's  gold, XP, inventory, population, Rally points, what removing a building gives back, where they're going,
//                 and their army's upgrades (which everyone sees on a Unit in sight)

import { distance, TEAMS, ticks, type EntityId, type PlayerId, type Point, type Side, type TeamId } from './basics.ts'
import { MADE, type AbilityKind, type Loadout, type Slot } from './content/abilities.ts'
import type { HeroKind } from './content/heroes.ts'
import type { CombatTest } from './content/combat-test.ts'
import type { FormationKind } from './content/formations.ts'
import { eachGood, GOODS, type Counts, type Good, type Item } from './content/items.ts'
import { bodyOf, buildingOf, kindOf, type BodyKind, type BuildingKind, type Cost, type Kind, type Product } from './content/kinds.ts'
import type { GearId, GearWait, Held } from './content/gear.ts'
import type { FindHolds } from './content/finds.ts'
import type { RelicKind } from './content/relics.ts'
import type { TalentId } from './content/talents.ts'
import { TUNING } from './content/tuning.ts'
import { worldSize, type Grid } from './map/shape.ts'
import type { Land } from './map/types.ts'
import type { Dir } from './shared/tiles.ts'
import type { Ask, Want } from './shared/requests.ts'
import { boughtOf, type Upgrades } from './shared/upgrades.ts'
import { givenBack } from './systems/building.ts'
import { bigNews } from './systems/finds.ts'
import { formedAmong, inFormation } from './systems/formations.ts'
import { asksOf, missingOf } from './systems/requests.ts'
import { toNextLevel } from './shared/levels.ts'
import { homeFor, respawnsAt } from './systems/champions.ts'
import { inTraining, isBuilt, lookOf, populationRoom, populationUsed, roomFor, speedOfJob, teamLevelOf, withRoles } from './systems/stats.ts'
import { canSee, canSeePoint } from './systems/vision.ts'
import type { Role } from './shared/roles.ts'
import { waveNews, type WaveNews } from './systems/waves.ts'
import { lordNews, type LordNews } from './systems/lord.ts'
import { championOf, type Body, type Building, type Entity, type Happening, type Player, type Signal, type Strike, type Team, type Told, type Witnessed, type World } from './world.ts'

const UNDER = ['rush', 'skyward', 'patchUp', 'standFast', 'breakthrough'] as const
export type UnderNow = (typeof UNDER)[number] | 'marked'

/** An entity as seen. No task, path, target or cooldown: nothing its owner alone should know. */
export type Seen = {
  id: EntityId
  kind: Kind
  team: Side
  owner: PlayerId | null
  x: number
  y: number
  facing: number
  /** Monsters' are out of 100, or they'd tell when their Camp was last cleared. */
  health: number
  maxHealth: number
  slowed: boolean
  hasted: boolean
  /** Damage its barrier still takes. */
  barrier: number
  /** How it looks: shared/looks.ts. */
  tier: number
  marks: number
  /** Buildings that can be set to something only: what they make or collect. */
  set?: Product | null
  /** Your own Units only: told to Hold. */
  holding?: boolean
  /** Your own bodies only: the way the rows it was last sent in face. */
  ahead?: Point | null
  /** Your own army Units only: their formation, and whether they march Together. */
  formation?: FormationKind
  together?: boolean
  /** The formation that counts for it now. The other Team's, only with enough of them in sight to tell. Army Units only. */
  formed?: FormationKind | null
  /** Army Units only: how many upgrades it has. */
  upgrades?: number
  /** Bodies only, in a match with Roles: what the Army's abilities do to it now. A mark shows to whoever made it, and on what's yours. */
  under?: UnderNow[]
  /** A Camp's monster in a match with Roles, which is stronger than a wave's. */
  tough?: true
  /** One that stays cleared: times the damage and XP of its kind. Told by where it is. */
  times?: { damage: number; xp: number }
  /** Champions only. */
  gear?: GearId[]
  /** Champions only: strong Relics it carries. */
  relics?: number
  /** Champions only: since when it has been recalling, or null. */
  recalling?: number | null
  /** Buildings only. */
  dir?: Dir
  /** 0 to 1. */
  built?: number
  /** Buildings that carry: what, and the tick it arrived. */
  carrying?: { item: Item; since: number } | null
  /** An Underpass': what's crossing, and which way. */
  crossing?: { item: Item; since: number; dir: Dir }[]
  /** Your own Team's buildings only. */
  inside?: Inside
}

/** What's inside one of your Team's buildings. */
export type Inside = {
  stock: Counts
  ready: number
  /** Cycles left in the coal it's burning. */
  fuel: number
  busy: boolean
  /** It can't be removed until this tick, or 0. */
  lockedUntil: number
  /** What a Core or Mini-Core trains and what waits there, first come first. `left` is in seconds, once it has begun. */
  jobs: { id: number; kind: BodyKind; by: PlayerId; left: number; training: boolean }[]
  /** Only its owner is told. */
  rally: Point | null
  /** Only its owner is told, and only if it's something: what removing it gives back. */
  back?: Cost
}

/** What both Teams are told about every Player. Champion deaths are announced, without saying where. */
export type PublicPlayer = {
  id: PlayerId
  name: string
  team: TeamId
  ai: boolean
  hero: HeroKind
  role: Role | null
  connected: boolean
  level: number
  picks: TalentId[]
  /** The other Team is told when it could be back at its Core, and nothing after that, or it would tell who comes back at a Mini-Core. */
  respawnAt: number | null
  /** Your own Team's only, even while their Champions are down. */
  gear?: GearId[]
}

/** An enemy building out of sight, as last seen: no health. */
export type KnownBuilding = { id: EntityId; kind: BuildingKind; team: TeamId; x: number; y: number; dir: Dir; set?: Product | null; built: boolean; tier: number; marks: number }

/** Only told once it's over, when nothing is left to hide. */
export type Result = {
  winner: TeamId | 'draw'
  players: { id: PlayerId; kills: number; deaths: number; lost: number; trained: number; made: number; mined: number; fought: number }[]
}

/** Your Team's Wreckage, and any other in sight. */
export type SeenWreck = { id: EntityId; kind: BuildingKind; team: TeamId; x: number; y: number; dir: Dir; set?: Product | null }

/** What a teammate asks for, or you do. Only your own Team's. */
export type SeenRequest = {
  id: number
  /** Null for defense. */
  need: Want
  /** How many are still missing. */
  missing: number
  asks: Ask[]
  /** Where to defend or attack, and what stands there if it's a building of yours. */
  at: Point | null
  building: EntityId | null
  onIt: PlayerId[]
  cant: PlayerId[]
  /** The tick it goes away by itself. Null while someone is on it. */
  until: number | null
}

/** A Relic's chest on the map, as last seen. `opening` is of one in sight: which Team's Champion is opening it, and since when. */
export type SeenRelic = { id: EntityId; kind: RelicKind; x: number; y: number; guarded: boolean; inSight: boolean; opening: { team: TeamId; since: number } | null }

/** A find, as last seen, as with a Relic. `count` is of its goods, and 0 for a boost. */
export type SeenFind = { id: EntityId; holds: FindHolds; count: number; big: boolean; x: number; y: number; inSight: boolean; grab: { team: TeamId; since: number } | null }

/** Where a Camp was cleared for good, as last seen: whose it is, and how far a Team is with taking it, in ticks, if it's in sight. */
export type SeenFlag = { tile: number; x: number; y: number; big: boolean; owner: TeamId | null; inSight: boolean; taking: { team: TeamId; done: number } | null }

export type View = {
  tick: number
  test: CombatTest
  you: {
    player: PlayerId
    team: TeamId
    /** Null for whoever never has one: shared/roles.ts. */
    champion: EntityId | null
    /** Whole numbers, and only ever your own. */
    xp: number
    nextLevel: number | null
    gold: number
    points: number
    inventory: Counts
    /** Of the army they lead. With Roles, everyone on a Team is told of its Army player's: the Engineer builds the Houses. */
    population: number
    populationRoom: number
    rally: Point
    /** The Mini-Core your Champion comes back at, or null for the Core. */
    home: EntityId | null
    destination: Point | null
    /** With what was paid, which is nobody else's to know. */
    gear: Held[]
    gearReady: Partial<Record<GearWait, number>>
    recallReady: number
    /** The tile of the flag its Champion is recalling to, or null. */
    recallTo: number | null
    upgrades: Upgrades
    /** Strong Relics you carry. */
    relics: number
    abilities: Loadout
    ready: Record<Slot, number>
  }
  /** Your Team's own. */
  base: Record<Good, number> & { room: number; xp: number; nextTeamLevel: number | null; trophies: number; /** Strong Relics in its Core. */ relics: number; buffUntil: number; buffTimes: number; breakingUntil: number; breakingTimes: number }
  /** Public: when it's due or that it's here, and who killed the last. */
  bigMonster: { here: boolean; backAt: number; fallen: number; lastKilledBy: TeamId | null }
  /** The monster lord's match, or null in every other: public, all of it. */
  lord: LordNews | null
  /** When the next wave sets out is public. Where from is only said of your own Team's, around that time. */
  wave: WaveNews
  players: PublicPlayer[]
  /** Both Teams' levels are public. Their XP isn't. */
  teamLevels: Record<TeamId, number>
  /** Your Team's own, and whatever else it can see right now. In id order. */
  entities: Seen[]
  remembered: KnownBuilding[]
  /** What lies on ground in sight, by tile. */
  lying: { tile: number; item: Item; count: number }[]
  wrecks: SeenWreck[]
  relics: SeenRelic[]
  finds: SeenFind[]
  /** Null where Camps come back. */
  flags: SeenFlag[] | null
  /** Where the next big find lands, and the tick, for the last while before it does. Both Teams are told. */
  bigFind: { x: number; y: number; landsAt: number } | null
  /** The oldest first. */
  requests: SeenRequest[]
  /** What your Team signalled lately, your own too. */
  signals: Signal[]
  bolts: { x: number; y: number; dx: number; dy: number; width: number; ability: AbilityKind; team: TeamId }[]
  meteors: { x: number; y: number; landsAt: number; team: TeamId }[]
  /** Abilities on the ground: your Team's, and the other's in sight that don't hide. With `to`, it's a strip to there: of the other Team's, only as much as is in sight. */
  zones: { x: number; y: number; radius: number; ability: AbilityKind; from: number; until: number; team: TeamId; to?: Point }[]
  /** What your Team witnessed since the last update. */
  events: Witnessed[]
  /** Said to you alone since the last update. */
  told: Told[]
  result: Result | null
  /** Tiles, in order. */
  visible: number[]
  explored: number[]
  /** What lies on the ground it has explored, in the order of the tiles. The same list until there's more. */
  land: readonly Land[]
  /** The tiles, in order, where your Team last saw thorns. The same list until that changes: nobody is told that a crossing opened out of its sight. */
  thorns: readonly number[]
}

/** To whole pixels, halves away from the middle: a plain round goes one way, and would favor a Team by a pixel. */
function roundedOn(map: Grid): (at: Point) => Point {
  const { width, height } = worldSize(map)
  const x0 = width / 2
  const y0 = height / 2
  return ({ x, y }) => ({
    x: x0 + Math.sign(x - x0) * Math.round(Math.abs(x - x0)),
    y: y0 + Math.sign(y - y0) * Math.round(Math.abs(y - y0)),
  })
}

export function viewFor(world: World, id: PlayerId): View {
  const player = world.players.get(id)
  if (!player) throw new Error(`No Player ${id} in this match`)
  const team = world.teams[player.team]
  const { map } = world
  const rounded = roundedOn(world.map)
  const levels = { 0: teamLevelOf(world.teams[0]), 1: teamLevelOf(world.teams[1]) }

  const inSight = [...world.entities.values()].filter((entity) => entity.team === team.id || canSee(map, team, entity))
  const formed = formedAmong(world, inSight.filter((it): it is Body => it.shape === 'body' && it.team !== team.id))
  const entities = inSight.map((entity) => asSeen(world, entity, team, id, levels, formed))
  entities.sort((a, b) => a.id - b.id)

  const remembered: KnownBuilding[] = []
  for (const seen of team.remembered.values()) {
    if (canSee(map, team, seen)) continue
    const { kind, dir, set, built, tier, marks } = seen
    remembered.push({ id: seen.id, kind, team: seen.team, ...rounded(seen), dir, ...(buildingOf(kind).sets ? { set } : {}), built, tier, marks })
  }
  remembered.sort((a, b) => a.id - b.id)

  const lying: View['lying'] = []
  for (const [tile, pile] of world.lying) if (team.visible[tile]) lying.push({ tile, item: pile[0]!, count: pile.length })
  lying.sort((a, b) => a.tile - b.tile)

  const wrecks: SeenWreck[] = []
  for (const wreck of world.wrecks.values()) {
    if (wreck.team !== team.id && !canSee(map, team, { ...wreck, shape: 'building' })) continue
    wrecks.push({ id: wreck.id, kind: wreck.kind, team: wreck.team, ...rounded(wreck), dir: wreck.dir, ...(buildingOf(wreck.kind).sets ? { set: wreck.set } : {}) })
  }
  wrecks.sort((a, b) => a.id - b.id)

  const relics: SeenRelic[] = []
  for (const [relic, { kind, x, y, guarded }] of team.knownRelics) {
    const inSight = canSeePoint(map, team, { x, y })
    const opening = inSight ? world.relics.find((it) => it.id === relic)?.opening : null
    relics.push({ id: relic, kind, ...rounded({ x, y }), guarded, inSight, opening: opening ? { team: opening.team, since: opening.since } : null })
  }
  relics.sort((a, b) => a.id - b.id)

  const finds: SeenFind[] = []
  for (const [find, { holds, count, big, x, y }] of team.knownFinds) {
    const inSight = canSeePoint(map, team, { x, y })
    const grab = inSight ? world.finds.find((it) => it.id === find)?.grab : null
    finds.push({ id: find, holds, count, big, ...rounded({ x, y }), inSight, grab: grab ? { team: grab.team, since: grab.since } : null })
  }
  finds.sort((a, b) => a.id - b.id)
  const flags = world.ownCamps ? [...team.knownFlags].map(([tile, { x, y, big, owner }]): SeenFlag => {
    const inSight = canSeePoint(map, team, { x, y })
    const taking = inSight ? world.flags.find((it) => it.tile === tile)?.taking : null
    return { tile, ...rounded({ x, y }), big, owner, inSight, taking: taking ? { ...taking } : null }
  }).sort((a, b) => a.tile - b.tile) : null
  const next = bigNews(world)

  const champion = championOf(world, id)
  const task = champion?.task
  const going = task?.do === 'move' || task?.do === 'attackMove' || task?.do === 'pickUp' ? task.to : task?.do === 'open' ? (team.knownRelics.get(task.relic) ?? null) : null
  const nextTeam = TUNING.xp.teamLevels[levels[team.id] - 1]

  return {
    tick: world.tick,
    test: world.test,
    you: {
      player: id,
      team: team.id,
      champion: player.champion,
      xp: Math.floor(player.xp),
      nextLevel: toNextLevel(player.level, player.role),
      gold: Math.floor(player.gold),
      points: player.points,
      inventory: { ...player.inventory },
      population: populationUsed(world, player),
      populationRoom: populationRoom(world, player),
      rally: rounded(player.rally),
      home: homeFor(world, player),
      destination: going ? rounded(going) : null,
      gear: player.gear.map((held) => ({ ...held })),
      gearReady: { ...player.gearReady },
      recallReady: player.recallReady,
      recallTo: task?.do === 'recall' ? task.flag : null,
      upgrades: { ...player.upgrades },
      relics: player.relics,
      abilities: { ...player.abilities },
      ready: { ...player.ready },
    },
    base: {
      ...eachGood((good) => Math.floor(team.goods[good])),
      room: Math.floor(roomFor(world, team)),
      xp: Math.floor(team.xp),
      nextTeamLevel: nextTeam === undefined ? null : nextTeam * team.size,
      trophies: team.trophies,
      relics: team.relics,
      buffUntil: team.buffUntil > world.tick ? team.buffUntil : 0,
      buffTimes: team.buffTimes,
      breakingUntil: team.breakingUntil > world.tick ? team.breakingUntil : 0,
      breakingTimes: team.breakingTimes,
    },
    bigMonster: {
      here: world.bigMonster.id !== null,
      backAt: world.bigMonster.backAt,
      fallen: world.bigMonster.fallen,
      lastKilledBy: world.bigMonster.lastKilledBy,
    },
    lord: lordNews(world),
    wave: waveNews(world, team.id),
    players: [...world.players.values()].map((p) => ({
      id: p.id, name: p.name, team: p.team, ai: p.ai, hero: p.hero, role: p.role, connected: p.connected, level: p.level, picks: [...p.picks], respawnAt: backAt(world, p, team.id),
      ...(p.team === team.id ? carriedBy(p) : {}),
    })),
    teamLevels: levels,
    entities,
    remembered,
    lying,
    wrecks,
    relics,
    finds,
    flags,
    bigFind: next && { ...rounded(next), landsAt: next.landsAt },
    requests: team.requests.map((it) => ({
      id: it.id, need: it.need, missing: missingOf(world, team, it), asks: asksOf(world, it),
      at: it.at && rounded(it.at), building: it.building, onIt: [...it.onIt], cant: [...it.cant], until: it.onIt.length ? null : it.until,
    })),
    signals: team.signals.map((it) => ({ ...it, at: rounded(it.at) })),
    bolts: world.bolts
      .filter((bolt) => bolt.team === team.id || canSeePoint(map, team, bolt))
      .map((bolt) => ({ ...rounded(bolt), dx: Math.round(bolt.dx), dy: Math.round(bolt.dy), width: bolt.width, ability: bolt.ability, team: bolt.team })),
    meteors: world.meteors
      .filter((meteor) => meteor.team === team.id || canSeePoint(map, team, meteor))
      .map((meteor) => ({ ...rounded(meteor), landsAt: meteor.landsAt, team: meteor.team })),
    zones: [...world.zones
      .filter((zone) => zone.team === team.id || (!MADE[zone.ability].trigger && canSeePoint(map, team, zone)))
      .map((zone) => ({ ...rounded(zone), radius: zone.radius, ability: zone.ability, from: zone.nextAt, until: zone.endsAt, team: zone.team })), ...world.strikes.flatMap((strike) => strikeSeen(world, team, strike))],
    events: [...team.events],
    told: [...player.told],
    result: world.winner === null ? null : {
      winner: world.winner,
      players: [...world.players.values()].map(({ id: of, stats }) => ({
        id: of, ...stats, mined: Math.floor(stats.mined), fought: Math.floor(stats.fought),
      })),
    },
    visible: tilesSet(team.visible),
    explored: tilesSet(team.explored),
    land: team.land,
    thorns: team.thorns,
  }
}

/** A Volley in sight, or as much of a Breakthrough's strip as is. */
function strikeSeen(world: World, team: Team, { ability, x, y, to, radius, nextAt: from, endsAt: until, team: whose }: Strike): View['zones'] {
  const rounded = roundedOn(world.map)
  const ours = whose === team.id
  const inSight = (at: Point): boolean => ours || canSeePoint(world.map, team, at)
  if (ability === 'volley') return inSight({ x, y }) ? [{ ...rounded({ x, y }), radius, ability, from, until, team: whose }] : []
  const steps = Math.ceil(distance({ x, y }, to) / (world.map.tile / 4))
  const places = Array.from({ length: steps + 1 }, (_, i) => ({ x: x + ((to.x - x) * i) / steps, y: y + ((to.y - y) * i) / steps }))
  const strips: View['zones'] = []
  let start: Point | null = null
  places.forEach((place, i) => {
    if (inSight(place)) start ??= place
    const last = inSight(place) ? (i === steps ? place : null) : (places[i - 1] ?? null)
    if (!start || !last) return
    strips.push({ ...rounded(start), radius, ability, from, until, team: whose, to: rounded(last) })
    start = null
  })
  return strips
}

const backAt = (world: World, player: Player, to: TeamId): number | null =>
  player.team === to ? respawnsAt(world, player) : player.respawnAt !== null && player.respawnAt > world.tick ? player.respawnAt : null

const carriedBy = ({ gear }: Player): { gear: GearId[] } => ({ gear: gear.map((held) => held.gear) })

function asSeen(world: World, entity: Entity, to: Team, viewer: PlayerId, levels: Record<TeamId, number>, formed: ReadonlySet<EntityId>): Seen {
  const rounded = roundedOn(world.map)
  const { id, kind, team, owner } = entity
  const body = entity.shape === 'body' ? entity : null
  const monster = body !== null && bodyOf(body.kind).role === 'monster'
  const seen: Seen = {
    id, kind, team, owner,
    ...rounded(entity),
    facing: body ? Math.round(body.facing * 10) / 10 : 0,
    health: monster ? Math.ceil((entity.health / entity.maxHealth) * 100) : Math.ceil(entity.health),
    maxHealth: monster ? 100 : Math.ceil(entity.maxHealth),
    slowed: body !== null && (body.slowUntil > world.tick || body.stunUntil > world.tick),
    hasted: entity.shape === 'body' ? entity.cryUntil > world.tick || entity.rageUntil > world.tick || entity.boostUntil > world.tick : entity.overclockUntil > world.tick,
    barrier: body !== null && body.barrierUntil > world.tick ? Math.ceil(body.barrier) : 0,
    ...lookOf(world, entity, levels),
  }
  if (entity.shape === 'body') {
    if (entity.tough) seen.tough = true
    if (entity.times.damage !== 1 || entity.times.xp !== 1) seen.times = { ...entity.times }
    if (withRoles(world)) {
      const { under } = entity
      const marked = under.marked[to.id] > world.tick || (team === to.id && under.marked[(1 - to.id) as TeamId] > world.tick)
      seen.under = [...UNDER.filter((it) => under[it] > world.tick), ...(marked ? (['marked'] as const) : [])]
    }
    if (owner === viewer) {
      seen.holding = entity.task.do === 'hold'
      seen.ahead = entity.rows?.ahead ?? null
    }
    if (owner === viewer && bodyOf(entity.kind).role === 'army') {
      seen.formation = entity.formation
      seen.together = entity.together
    }
    if (bodyOf(entity.kind).role === 'army') seen.upgrades = boughtOf(world.players.get(owner!)?.upgrades ?? {}, entity.kind)
    if (bodyOf(entity.kind).role === 'army') seen.formed = (team === to.id ? inFormation(world, entity) : formed.has(id)) ? entity.formation : null
    const player = owner === null || bodyOf(entity.kind).role !== 'champion' ? null : world.players.get(owner)
    if (player) Object.assign(seen, carriedBy(player), { relics: player.relics, recalling: entity.task.do === 'recall' ? entity.task.since : null })
    return seen
  }
  seen.dir = entity.dir
  if (buildingOf(entity.kind).sets) seen.set = entity.set
  seen.built = Math.floor(entity.built * 20) / 20
  if (entity.kind === 'underpass') {
    seen.crossing = []
    for (const carried of entity.lanes) if (carried) seen.crossing.push({ item: carried.item, since: carried.since, dir: carried.dir })
  } else if (buildingOf(entity.kind).flat) {
    seen.carrying = entity.carried ? { item: entity.carried.item, since: entity.carried.since } : null
  }
  if (entity.team === to.id) seen.inside = insideOf(world, entity, viewer)
  return seen
}

function insideOf(world: World, building: Building, viewer: PlayerId): Inside {
  const rounded = roundedOn(world.map)
  const until = building.hitAt + ticks(TUNING.building.hitLock)
  const now = inTraining(world, building)
  return {
    stock: { ...building.stock },
    ready: building.ready,
    fuel: building.fuel,
    busy: building.work !== null && isBuilt(building),
    lockedUntil: until > world.tick ? until : 0,
    jobs: building.jobs.map((job) => ({
      id: job.id, kind: job.kind, by: job.by, left: Math.ceil(job.left / speedOfJob(world, building, job)), training: now.includes(job),
    })),
    rally: building.owner === viewer && building.rally ? rounded(building.rally) : null,
    ...(building.owner === viewer ? backFrom(world, building) : {}),
  }
}

function backFrom(world: World, building: Building): { back?: Cost } {
  const player = world.players.get(building.owner!)!
  const { to, price, share } = givenBack(player, building)
  const back: Cost = { gold: Math.floor(price.gold * share) }
  for (const good of GOODS) if (price[good] * share >= 1) back[good] = Math.floor(price[good] * share)
  return to === player.id && (back.gold > 0 || Object.keys(back).length > 1) ? { back } : {}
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
  const rounded = roundedOn(world.map)
  const sees = (at: Point, whose: Side): boolean => whose === team.id || canSeePoint(world.map, team, at)
  // a building is seen by any tile of it, and so are its shots
  const seesThing = (at: Point, kind: Kind, whose: Side): boolean =>
    whose === team.id || canSee(world.map, team, { ...at, kind, shape: kindOf(kind).shape })
  switch (happening.type) {
    case 'alarm':
      return happening.team === team.id ? { ...happening, at: rounded(happening.at) } : null
    case 'shot': {
      const from = seesThing(happening.from, happening.fromKind, happening.team)
      const to = seesThing(happening.to, happening.toKind, happening.victimTeam)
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

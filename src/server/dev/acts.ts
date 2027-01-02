// What the dev panel does to a match: straight to the World, between two ticks, with the rules' own parts wherever they have one.

import type { DevAct, Treatment } from '../../dev-messages.ts'
import { TEAMS, ticks, type EntityId, type PlayerId, type Point, type TeamId } from '../../sim/basics.ts'
import { ARMY_PAIRS } from '../../sim/content/army-abilities.ts'
import { abilitiesFor, HERO, type HeroKind } from '../../sim/content/heroes.ts'
import { GOODS } from '../../sim/content/items.ts'
import { bodyOf, buildingOf, kindOf, type BodyKind, type BuildingKind, type Kind } from '../../sim/content/kinds.ts'
import { BRANCHES, FREE_WITH_ROLES, stepsOf, talentOf, TALENT_IDS } from '../../sim/content/talents.ts'
import { LORD } from '../../sim/content/lord.ts'
import { TUNING } from '../../sim/content/tuning.ts'
import { MOST_UPGRADES, UNIT_KINDS } from '../../sim/content/upgrades.ts'
import { standingSpot } from '../../sim/map/paths.ts'
import { canStand } from '../../sim/map/terrain.ts'
import { joinArmy } from '../../sim/systems/formations.ts'
import { collectable, whyNotPlace, type Site } from '../../sim/shared/placement.ts'
import { hasChampion } from '../../sim/shared/roles.ts'
import { levelsFor } from '../../sim/shared/levels.ts'
import { boughtOf } from '../../sim/shared/upgrades.ts'
import { centreOf, indexOf, tilesOf, tileUnder, type Dir, type Tile } from '../../sim/shared/tiles.ts'
import { landHits } from '../../sim/systems/combat.ts'
import { layFind } from '../../sim/systems/finds.ts'
import { littleComes, littleFell } from '../../sim/systems/lord.ts'
import { addGuard, tickBigMonster } from '../../sim/systems/monsters.ts'
import { halt } from '../../sim/systems/movement.ts'
import { layRelic } from '../../sim/systems/relics.ts'
import { refreshHealth, roomFor } from '../../sim/systems/stats.ts'
import { setUpgrades } from '../../sim/systems/upgrades.ts'
import {
  addBody, addBuilding, championOf, footingFor, isSolid, removeBuilding, spawnChampion,
  type Body, type Building, type Entity, type Player, type Team, type World,
} from '../../sim/world.ts'
import { dropGear, toggleGear } from './items.ts'

const teamsOf = (world: World, who: readonly Player[]): Team[] => TEAMS.filter((team) => who.some((player) => player.team === team)).map((team) => world.teams[team])
const isMonster = (kind: Kind): boolean => {
  const stats = kindOf(kind)
  return stats.shape === 'body' && stats.role === 'monster'
}

export function moveTo(world: World, body: Body, to: Point): void {
  const at = standingSpot(footingFor(world, body), to, bodyOf(body.kind).radius, body)
  body.x = at.x
  body.y = at.y
  body.post = { x: at.x, y: at.y }
  body.task = { do: 'idle' }
  body.target = null
  halt(body)
}

/** A crowd round a place: the first in the middle, and the rest in rings. */
function crowd(count: number, space: number): Point[] {
  const places: Point[] = [{ x: 0, y: 0 }]
  for (let ring = 1; places.length < count; ring++) {
    const round = ring * 6
    for (let i = 0; i < round && places.length < count; i++) {
      const angle = (i / round) * Math.PI * 2
      places.push({ x: Math.cos(angle) * ring * space, y: Math.sin(angle) * ring * space })
    }
  }
  return places
}

/** Units and monsters on the map. With more, a tick takes longer than there is for one. */
export const MOST_BODIES = 600

export function addBodies(world: World, kind: BodyKind, owners: readonly Player[], to: Point, count: number): string | null {
  const { radius } = bodyOf(kind)
  if (kind === 'bigMonster') {
    const { bigMonster } = world
    if (bigMonster.id === null) {
      bigMonster.backAt = world.tick
      tickBigMonster(world)
    }
    const monster = world.entities.get(bigMonster.id!)
    if (monster?.shape === 'body') moveTo(world, monster, to)
    return null
  }
  if (kind === 'littleBoss' && world.lord) {
    const { little } = world.lord
    if (little.id === null) littleComes(world, world.lord)
    const boss = world.entities.get(little.id!)
    if (boss?.shape === 'body') moveTo(world, boss, to)
    return null
  }
  let bodies = 0
  for (const thing of world.entities.values()) if (thing.shape === 'body') bodies++
  if (bodies + count > MOST_BODIES) return `There are ${bodies} on the map, and ${MOST_BODIES} is the most. Clear some first`
  const monster = isMonster(kind)
  if (!monster && owners.length === 0) return 'Pick who gets it first'
  crowd(count, radius * 2 + TUNING.elbowRoom.above).forEach(({ x, y }, i) => {
    const at = standingSpot(world.terrain, { x: to.x + x, y: to.y + y }, radius, to)
    // as strong as a Camp's are by now
    if (monster) addGuard(world, kind, at)
    else {
      const owner = owners[i % owners.length]!
      joinArmy(world, addBody(world, kind, owner.team, owner.id, at))
    }
  })
  return null
}

/** Where its first tile goes, with its middle here. */
export const firstTile = (world: World, kind: BuildingKind, to: Point): Tile => {
  const half = ((buildingOf(kind).size - 1) * world.map.tile) / 2
  return tileUnder(world.map, { x: to.x - half, y: to.y - half })
}

/** As the rules say it, but anywhere, whatever talents they have and whether or not they can see it. */
export const whyNotStand = (world: World, player: Player, kind: BuildingKind, first: Tile): string | null => whyNotPlace(anywhere(world, player, kind, first), kind, first)

function anywhere(world: World, player: Player, kind: BuildingKind, first: Tile): Site {
  const at = centreOf(world.map, kind, first)
  return {
    map: world.map, team: player.team, player: player.id, picks: TALENT_IDS, role: null, teamLevel: 1,
    // as if it had a Mini-Core and someone to set things down right there
    core: null, miniCores: [at], collectors: [], hands: [at],
    canSee: () => true, explored: () => true,
    standingOn: (tile: number) => world.standing[tile] ?? null,
  }
}

export function putBuilding(world: World, player: Player, kind: BuildingKind, first: Tile, dir: Dir): string | null {
  if (kind === 'core') return 'Each Team has its Core already'
  const why = whyNotStand(world, player, kind, first)
  if (why) return why
  const { size } = buildingOf(kind)
  // a flat piece in the place of another
  for (const tile of tilesOf({ x: first.x, y: first.y, w: size, h: size })) {
    const old = world.standing[indexOf(world.map, tile)]
    if (old) removeBuilding(world, old)
  }
  const building = addBuilding(world, kind, player.team, player.id, centreOf(world.map, kind, first), { dir, set: kind === 'collector' ? collectable(anywhere(world, player, kind, first), first)[0]! : null })
  if (isSolid(building)) stepOff(world)
  return null
}

/** Whoever is standing in something solid is moved beside it. */
export function stepOff(world: World): void {
  for (const thing of world.entities.values())
    if (thing.shape === 'body' && !canStand(footingFor(world, thing), thing, bodyOf(thing.kind).radius)) moveTo(world, thing, thing)
}

export function bring(world: World, player: Player, to: Point): string | null {
  if (!hasChampion(player.role)) return 'Only a Hero has a Champion'
  const champion = championOf(world, player.id) ?? spawnChampion(world, player)
  moveTo(world, champion, to)
  return null
}

const freeFor = ({ role }: Player) => (role ? FREE_WITH_ROLES[role] : [])

/** A point for each Level, less what they still have. Never fewer than they had. */
function pointsBack(player: Player): void {
  const spent = player.picks.reduce((sum, id) => sum + (freeFor(player).includes(id) ? 0 : talentOf(id).points), 0)
  player.points = Math.max(player.points, player.level - spent)
}

function setHero(world: World, player: Player, hero: HeroKind): void {
  if (player.hero === hero) return
  player.picks = player.picks.filter((id) => talentOf(id).hero === null)
  player.hero = hero
  pointsBack(player)
  player.abilities = abilitiesFor(hero, player.picks, player.role)
  const old = championOf(world, player.id)
  if (!old) return
  const share = old.health / old.maxHealth
  world.entities.delete(old.id)
  const champion = spawnChampion(world, player)
  moveTo(world, champion, old)
  champion.health = champion.maxHealth * share
}

export function setLevel(world: World, player: Player, level: number): void {
  const wanted = Math.min(levelsFor(player.role).most, level)
  if (wanted > player.level) player.points += wanted - player.level
  player.level = wanted
  player.xp = 0
  refreshHealth(world)
}

export function setTeamLevel(world: World, team: Team, level: number): void {
  team.xp = level <= 1 ? 0 : TUNING.xp.teamLevels[level - 2]! * team.size
  refreshHealth(world)
}

export function setTalents(world: World, player: Player, all: boolean): void {
  if (all) {
    const theirs = BRANCHES.filter((branch) => player.role === null || branch === player.role).flatMap((branch) => stepsOf(player.hero, branch, player.role).flatMap(({ options }) => options.map(({ id }) => id)))
    player.picks = [...new Set([...player.picks, ...theirs])]
  } else {
    player.picks = [...freeFor(player)]
    pointsBack(player)
  }
  player.abilities = abilitiesFor(player.hero, player.picks, player.role)
  refreshHealth(world)
}

function swap(player: Player, slot: 'w' | 'e' | 'r'): string | null {
  if (slot === 'w' && player.role !== 'army') return 'Only an Army player has a choice there'
  const [one, other] = player.role === 'army' ? ARMY_PAIRS[slot] : HERO[player.hero][slot as 'e' | 'r']
  if (!player.picks.includes(one) || !player.picks.includes(other)) return 'They need both talents of that pair first. All talents gives them'
  player.abilities = { ...player.abilities, [slot]: player.abilities[slot] === one ? other : one }
  player.ready[slot] = 0
  return null
}

export function fillStore(world: World, team: Team, full: boolean): void {
  for (const good of GOODS) team.goods[good] = full ? roomFor(world, team) : 0
}

/** Off the map with nothing left behind, as if it had never been. */
export function takeAway(world: World, thing: Entity): void {
  if (thing.shape === 'building') removeBuilding(world, thing)
  else world.entities.delete(thing.id)
  if (world.bigMonster.id === thing.id) {
    world.bigMonster.id = null
    world.bigMonster.backAt = world.tick + ticks(world.lord ? LORD.lord.back : TUNING.bigMonster.back)
  }
  if (world.lord?.little.id === thing.id) littleFell(world, null)
}

const isCore = (world: World, thing: Building): boolean => world.teams[thing.team].core === thing.id
const isChampion = (thing: Entity): boolean => thing.shape === 'body' && bodyOf(thing.kind).role === 'champion'

function treat(world: World, how: Treatment, ids: readonly EntityId[]): string | null {
  let why: string | null = null
  for (const id of ids) {
    const wreck = world.wrecks.get(id)
    if (wreck && (how === 'remove' || how === 'kill')) world.wrecks.delete(id)
    const thing = world.entities.get(id)
    if (!thing) continue
    if (how === 'heal') thing.health = thing.maxHealth
    else if (how === 'hurt') thing.health = Math.max(Math.min(1, thing.health), thing.health - thing.maxHealth / 4)
    else if (how === 'kill') {
      if (thing.shape === 'body') {
        thing.windUsed = true
        thing.shieldUntil = thing.barrierUntil = thing.domeUntil = 0
      }
      // far past anything that takes less from a hit, and nobody's, so nobody is paid
      world.hits.push({ victim: id, amount: 1e12, team: null, player: null, by: id, byKind: thing.kind, spiked: true })
    } else if (thing.shape === 'building' ? isCore(world, thing) : isChampion(thing)) why = "A Core or a Champion can't be removed, only killed"
    else takeAway(world, thing)
  }
  if (how === 'kill') landHits(world)
  return why
}

export function clear(world: World, what: 'units' | 'monsters'): void {
  for (const thing of [...world.entities.values()]) {
    if (thing.shape !== 'body' || (thing.team === null) !== (what === 'monsters') || isChampion(thing)) continue
    takeAway(world, thing)
  }
}

/** Where a side's Units are nearest to one of the other's, or its Core. */
function nearestFoe(world: World, team: TeamId, from: Point): Point {
  let best: Point = world.entities.get(world.teams[team === 0 ? 1 : 0].core) ?? from
  let away = Infinity
  for (const thing of world.entities.values()) {
    if (thing.shape !== 'body' || thing.team === null || thing.team === team) continue
    const far = Math.hypot(thing.x - from.x, thing.y - from.y)
    if (far < away) [best, away] = [thing, far]
  }
  return { x: best.x, y: best.y }
}

/** What an attack-move from each of them would be, for the match to be sent as Orders. */
export function attackFrom(world: World, who: readonly Player[]): { player: PlayerId; units: EntityId[]; to: Point }[] {
  return who.flatMap((player) => {
    const army = [...world.entities.values()].filter((it) => it.shape === 'body' && it.owner === player.id && bodyOf(it.kind).role === 'army')
    if (army.length === 0) return []
    const middle = { x: army.reduce((sum, it) => sum + it.x, 0) / army.length, y: army.reduce((sum, it) => sum + it.y, 0) / army.length }
    return [{ player: player.id, units: army.map((it) => it.id), to: nearestFoe(world, player.team, middle) }]
  })
}

/** The acts that only change the World. The rest are the match's own: match.ts. */
export function actOn(world: World, act: DevAct): string | null {
  const who = 'who' in act ? act.who.flatMap((id) => world.players.get(id) ?? []) : []
  const each = (run: (player: Player) => string | null | void): string | null => who.reduce<string | null>((why, player) => run(player) ?? why, null)
  switch (act.type) {
    case 'add': {
      if (kindOf(act.kind).shape === 'body') {
        if (bodyOf(act.kind as BodyKind).role === 'champion') return 'Everyone has one Champion'
        return addBodies(world, act.kind as BodyKind, who, act.to, act.count)
      }
      if (!who[0]) return 'Pick who gets it first'
      return putBuilding(world, who[0], act.kind as BuildingKind, firstTile(world, act.kind as BuildingKind, act.to), act.dir)
    }
    case 'bring': return each((player) => bring(world, player, act.to))
    case 'hero': return each((player) => setHero(world, player, act.hero))
    case 'gold': return each((player) => { player.gold = Math.max(0, player.gold + act.more) })
    case 'goods':
      for (const team of teamsOf(world, who)) fillStore(world, team, act.full)
      return null
    case 'points': return each((player) => { player.points += act.more })
    case 'level': return each((player) => setLevel(world, player, act.level))
    case 'teamLevel':
      for (const team of teamsOf(world, who)) setTeamLevel(world, team, act.level)
      return null
    case 'talents': return each((player) => setTalents(world, player, act.all))
    case 'swap': return each((player) => swap(player, act.slot))
    case 'gear': return each((player) => toggleGear(world, player, act.gear))
    case 'dropGear': return each((player) => dropGear(world, player, act.at))
    case 'upgrade':
      return each((player) => {
        for (const kind of act.kind ? [act.kind] : UNIT_KINDS)
          setUpgrades(world, player, kind, Math.max(0, Math.min(MOST_UPGRADES, boughtOf(player.upgrades, kind) + (act.take ? -1 : 1))))
      })
    case 'relic':
      layRelic(world, act.kind, act.to)
      return null
    case 'find':
      layFind(world, act.holds, act.to)
      return null
    case 'bigFind':
      world.bigFind.landsAt = world.tick
      return null
    case 'coreRelic':
      for (const team of teamsOf(world, who)) team.relics = Number(act.has)
      return null
    case 'picked': return treat(world, act.how, act.ids)
    case 'clear':
      clear(world, act.what)
      return null
    case 'wave':
      if (world.lord?.over) return 'No more waves come once the monster lord has'
      if (world.waves.nextAt <= world.tick) return 'One is coming already'
      world.waves.nextAt = world.tick
      return null
    case 'littleBoss':
      if (!world.lord) return "There's none in this match"
      if (world.lord.little.id !== null) return "It's here already"
      littleComes(world, world.lord)
      return null
    case 'bigMonster':
      if (world.bigMonster.id !== null) return "It's here already"
      world.bigMonster.backAt = world.tick
      return null
    default:
      return null
  }
}


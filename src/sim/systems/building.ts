// Building, removing, and who does the work.

import { distance, TICK, TICKS_PER_SECOND, ticks, type EntityId, type PlayerId, type Point } from '../basics.ts'
import { ITEMS, type Counts } from '../content/items.ts'
import { BUILDABLE, bodyOf, buildingOf, recipeFor, type BuildingKind, type Product } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import { standingSpot } from '../map/paths.ts'
import { canStand } from '../map/terrain.ts'
import { collectable, whyNotCollect, whyNotPlace, type Site } from '../shared/placement.ts'
import { hasChampion } from '../shared/roles.ts'
import { whyLocked, whyNotMake } from '../shared/talents.ts'
import { lesserPrice, priced, priceOf, repairPrice, repairShare, type Price } from '../shared/prices.ts'
import { toLeave, whyNotRemove, whyNotSwitch } from '../shared/removal.ts'
import { layBelts, type LineWorld } from '../shared/routes.ts'
import { centreOf, indexOf, onGrid, tilesOf, type Dir, type Tile } from '../shared/tiles.ts'
import {
  addBuilding, championOf, footingFor, footprint, isSolid, refreshTerrain, removeBuilding,
  type Body, type Building, type Player, type World,
} from '../world.ts'
import { refund, tryPay } from './economy.ts'
import { gapTo, SAME, snap, wins } from './geometry.ts'
import { handsFor, handsOf, hasRole, isFree, takeOn } from './hands.ts'
import { itemsIn, spaceIn, stow, useUp } from './inventory.ts'
import { halt } from './movement.ts'
import { tellPlayer } from './notices.ts'
import { gotIt } from './requests.ts'
import { isBuilt, picked, teamLevelOf } from './stats.ts'

const RULES = TUNING.building

const firstOf = (world: World, building: Pick<Building, 'kind' | 'x' | 'y'>): Tile => {
  const { x, y } = footprint(world.map, building)
  return { x, y }
}

export function siteFor(world: World, player: Player): Site {
  const team = world.teams[player.team]
  const miniCores: Point[] = []
  const collectors: { first: Tile; set: Product | null }[] = []
  for (const thing of world.entities.values())
    if (thing.team === team.id && thing.kind === 'miniCore' && thing.shape === 'building' && isBuilt(thing)) miniCores.push(thing)
    else if (thing.team === team.id && thing.kind === 'collector' && thing.shape === 'building') collectors.push({ first: firstOf(world, thing), set: thing.set })
  return {
    map: team.map,
    team: team.id,
    player: player.id,
    picks: player.picks,
    role: player.role,
    teamLevel: teamLevelOf(team),
    core: world.entities.get(team.core) ?? null,
    miniCores,
    collectors,
    hands: handsOf(world, player),
    explored: (tile) => team.explored[tile] === 1,
    canSee: (tile) => team.visible[tile] === 1,
    standingOn: (tile) => world.standing[tile] ?? null,
  }
}

/** A line is routed round only what the Team knows. */
function lineWorldFor(world: World, player: Player): LineWorld {
  const team = world.teams[player.team]
  return {
    map: team.map,
    team: team.id,
    standingOn(tile) {
      const thing = world.standing[tile]
      if (!thing || (thing.team !== team.id && team.visible[tile] !== 1)) return null
      return { kind: thing.kind, team: thing.team, first: footprint(world.map, thing), dir: thing.dir }
    },
  }
}

/** Seconds until it may be removed or replaced. */
export function lockedFor(world: World, building: Building): number {
  const left = building.hitAt + ticks(RULES.hitLock) - world.tick
  return left > 0 ? Math.ceil(left / TICKS_PER_SECOND) : 0
}

/** A Wall is taken up as it was carried, but not mended by it. */
const comesBackWhole = (building: Building): boolean => !isBuilt(building) || building.health >= building.maxHealth * RULES.repairBelow

/** `whole` is that what it's carried as has to fit too. */
const whyItStays = (world: World, player: Player, building: Building, whole: boolean): string | null =>
  whyNotRemove({ kind: building.kind, items: itemsIn(building), space: spaceIn(player), locked: lockedFor(world, building), whole })

/** What its owner gets back for removing it: all of a site's price, or no more than half of what was last paid. */
export function givenBack(player: Player, building: Building): { to: PlayerId; price: Price; share: number } {
  if (buildingOf(building.kind).item) return { to: player.id, price: priced({ gold: 0 }), share: 1 }
  if (!isBuilt(building) && building.spent) return { to: building.spent.by, price: building.spent.price, share: 1 }
  // by what was last paid as well, or a cheap repair then a removal would turn Wreckage into gold
  return { to: player.id, price: lesserPrice(priceOf(player.picks, building.kind), building.paid), share: RULES.removeRefund }
}

/** Puts one down, or turns or replaces what's there. */
function putDown(world: World, player: Player, site: Site, kind: BuildingKind, first: Tile, dir: Dir, wanted: Product | null = null): { why: string } | { placed: Building | null } {
  const why = whyNotPlace(site, kind, first, wanted) ?? (wanted && whyNotSet(player, kind, wanted))
  if (why) return { why }
  // a Collector takes what's nearest, if nobody says
  const set = wanted ?? (kind === 'collector' ? collectable(site, first)[0]! : null)
  const old = world.standing[indexOf(world.map, first)] ?? null
  if (old && old.kind === kind) {
    old.dir = dir
    return { placed: null }
  }
  if (old) {
    const kept = whyItStays(world, player, old, false)
    if (kept) return { why: kept }
  }
  // what's carried was paid for when it was made
  const { item } = buildingOf(kind)
  if (item && !player.inventory[item]) return { why: `You carry no ${buildingOf(kind).name}s. Make some in your Backpack (I)` }
  const price = item ? priced({ gold: 0 }) : priceOf(player.picks, kind)
  const short = tryPay(world, player, price)
  if (short) return { why: short }
  if (item) useUp(player, item, 1)
  else gotIt(world, player, { type: 'build', kind })
  if (old) {
    stow(player, itemsIn(old))
    removeBuilding(world, old)
  }
  const at = centreOf(world.map, kind, first)
  return { placed: addBuilding(world, kind, player.team, player.id, at, { dir, set, site: { by: player.id, price } }) }
}

/** `units` are the Builders asked, where there's a choice: hands.ts. */
export function build(world: World, player: Player, kind: BuildingKind, first: Tile, dir: Dir, units?: readonly EntityId[], set: Product | null = null): string | null {
  if (!BUILDABLE.includes(kind)) return "That can't be built"
  const done = putDown(world, player, siteFor(world, player), kind, first, dir, set)
  if ('why' in done) return done.why
  if (done.placed && !buildingOf(kind).item) sendToWork(world, player, done.placed, units)
  return null
}

export function buildLine(world: World, player: Player, kind: BuildingKind, dragged: readonly Tile[], turn: Dir | null, units?: readonly EntityId[]): string | null {
  if (!BUILDABLE.includes(kind) || !buildingOf(kind).line) return "That isn't laid in lines"
  if (!dragged.every((tile) => onGrid(world.map, tile))) return 'Off the map'
  // as a drag is. With gaps, one line could ask for hundreds of searches
  if (!dragged.every((tile, i) => i === 0 || Math.abs(tile.x - dragged[i - 1]!.x) + Math.abs(tile.y - dragged[i - 1]!.y) <= 1))
    return 'A line goes one tile at a time'
  const lines = lineWorldFor(world, player)
  const laid = kind === 'belt'
    ? layBelts(lines, dragged, turn)
    : dragged.filter((tile) => !lines.standingOn(indexOf(world.map, tile))).map((tile) => ({ ...tile, dir: 0 as Dir }))
  const site = siteFor(world, player)
  let why: string | null = null
  let first: Building | null = null
  const { item } = buildingOf(kind)
  for (const piece of laid) {
    if (item && first && !player.inventory[item]) break // as many as were carried
    const done = putDown(world, player, site, kind, piece, piece.dir)
    if ('why' in done) why = done.why
    else first ??= done.placed
  }
  if (first && !buildingOf(kind).item) sendToWork(world, player, first, units)
  return why
}

/** With no Builders, the Champion does it. An Engineer's Builders do with Roles: those asked, or else the nearest free one, and with none it waits. */
function sendToWork(world: World, player: Player, building: Building, units: readonly EntityId[] | undefined): void {
  if (!hasChampion(player.role)) {
    const hands = handsFor(world, player, units, building)
    const asked = hands.filter((body) => units?.includes(body.id))
    for (const body of asked.length ? asked : hands.filter(isFree).slice(0, 1)) takeOn(body, building)
    return
  }
  for (const thing of world.entities.values()) if (thing.team === player.team && thing.kind === 'builder') return
  const champion = championOf(world, player.id)
  if (!champion || champion.task.do === 'work') return
  halt(champion)
  champion.target = null
  champion.task = { do: 'work', target: building.id }
}

/** Why this kind of building can't make this for them, or null. */
const whyNotSet = (player: Player, kind: BuildingKind, made: Product): string | null =>
  buildingOf(kind).sets?.includes(made) ? whyNotMake(player.picks, made) : `A ${buildingOf(kind).name} can't make that`

/** Sets one to make or collect something else. What it held and has no use for now goes in the Backpack, or it can't. */
export function setTo(world: World, player: Player, id: EntityId, made: Product): string | null {
  const building = world.entities.get(id)
  if (building?.shape !== 'building' || building.team !== player.team || !buildingOf(building.kind).sets || building.set === made) return null
  if (building.owner !== player.id) return `That belongs to ${world.players.get(building.owner!)?.name}`
  const why = whyNotSet(player, building.kind, made)
  if (why) return why
  if (building.kind === 'collector') {
    const first = firstOf(world, building)
    const site = siteFor(world, player)
    const not = whyNotCollect({ ...site, collectors: site.collectors.filter((it) => it.first.x !== first.x || it.first.y !== first.y) }, first, made)
    if (not) return not
  }
  const next = { kind: building.kind, set: made }
  const all = itemsIn(building)
  const left = toLeave(all, next)
  const stays = whyNotSwitch(left, spaceIn(player))
  if (stays) return stays
  stow(player, left)
  const stock: Counts = {}
  for (const item of ITEMS) {
    const kept = (all[item] ?? 0) - (left[item] ?? 0)
    if (kept) stock[item] = kept
  }
  Object.assign(building, { set: made, stock, ready: 0, work: null })
  if (recipeFor(made)?.burns === undefined) building.fuel = 0
  return null
}

export function remove(world: World, player: Player, id: EntityId): string | null {
  const building = world.entities.get(id)
  if (building?.shape !== 'building' || building.team !== player.team || building.id === world.teams[player.team].core) return null
  if (building.owner !== player.id) {
    const owner = building.owner === null ? null : world.players.get(building.owner)
    return owner ? `That belongs to ${owner.name}` : "That can't be removed"
  }
  const { item, name } = buildingOf(building.kind)
  const whole = item !== undefined && comesBackWhole(building)
  const why = whyItStays(world, player, building, whole)
  if (why) return why
  if (item) {
    if (whole) player.inventory[item] = (player.inventory[item] ?? 0) + 1
    else tellPlayer(world, player.id, `That ${name} was damaged, so there was nothing to keep`, false)
    removeBuilding(world, building)
    return null
  }
  stow(player, itemsIn(building))
  for (const job of building.jobs) refund(world, world.players.get(job.by) ?? player, job.spent)
  const { to, price, share } = givenBack(player, building)
  refund(world, world.players.get(to) ?? player, price, share)
  removeBuilding(world, building)
  return null
}

/** Wreckage becomes a site again: the same owner and the same way round, for a share of the price. */
export function repair(world: World, player: Player, targets: readonly EntityId[], units?: readonly EntityId[]): string | null {
  let why: string | null = null
  let first: Building | null = null
  for (const id of new Set(targets)) {
    const wreck = world.wrecks.get(id)
    if (!wreck || wreck.team !== player.team) continue
    const locked = whyLocked(player.picks, wreck.kind) ?? (wreck.set && whyNotMake(player.picks, wreck.set))
    if (locked) {
      why = locked
      continue
    }
    const tiles = tilesOf(footprint(world.map, wreck)).map((tile) => indexOf(world.map, tile))
    // sight first, as with building, so that a refusal tells nothing
    if (tiles.some((tile) => world.teams[player.team].visible[tile] !== 1)) {
      why = "Your Team can't see there"
      continue
    }
    if (tiles.some((tile) => world.standing[tile])) {
      why = 'Something stands on that Wreckage'
      continue
    }
    const full = wreck.kind === 'collector' ? whyNotCollect(siteFor(world, player), firstOf(world, wreck), wreck.set) : null
    if (full) {
      why = full
      continue
    }
    const price = repairPrice(player.picks, wreck.kind)
    const short = tryPay(world, player, price)
    if (short) {
      why = short
      break
    }
    world.wrecks.delete(id)
    const site = addBuilding(world, wreck.kind, wreck.team, wreck.owner, wreck, { dir: wreck.dir, set: wreck.set, site: { by: player.id, price }, repairing: true })
    first ??= site
  }
  if (first) sendToWork(world, player, first, units)
  return why
}

export function clearWreck(world: World, player: Player, id: EntityId): string | null {
  const wreck = world.wrecks.get(id)
  if (!wreck || wreck.team !== player.team) return null
  world.wrecks.delete(id)
  if (player.picks.includes('salvageCrews')) refund(world, player, priceOf(player.picks, wreck.kind), repairShare(player.picks))
  return null
}

export const needsWork = (building: Building): boolean => !isBuilt(building) || building.health < building.maxHealth - SAME

export function workReach(body: Body): number {
  return bodyOf(body.kind).role === 'builder' ? RULES.builderReach : RULES.champReach
}

export const canWorkOn = (world: World, body: Body, building: Building): boolean => gapTo(world.map, body, building) <= workReach(body)

/** One tick of one worker's work. */
export function workOn(world: World, body: Body, building: Building): void {
  const times = bodyOf(body.kind).role === 'champion' && picked(world, body, 'fieldEngineer') ? TUNING.growth.fieldEngineer : 1
  body.facing = Math.atan2(building.y - body.y, building.x - body.x)
  if (isBuilt(building)) {
    building.health = Math.min(building.maxHealth, building.health + RULES.repairPerSecond * TICK * times)
    return
  }
  goUp(building, times)
}

function goUp(building: Building, times: number): void {
  const part = (TICK * times) / (buildingOf(building.kind).time ?? 1)
  building.built += part
  building.health = Math.min(building.maxHealth, building.health + building.maxHealth * RULES.siteGains * part)
  if (building.built >= 1 - SAME) building.built = 1
}

/** Sites that were finished this tick, once everyone has decided from where things stood. */
export function finishSites(world: World): void {
  for (const thing of world.entities.values()) if (thing.shape === 'building' && !isBuilt(thing) && buildingOf(thing.kind).item) goUp(thing, 1)
  const finished: Building[] = []
  for (const thing of world.entities.values()) {
    if (thing.shape !== 'building' || !thing.spent || !isBuilt(thing)) continue
    thing.spent = null
    thing.repairing = false
    if (isSolid(thing)) finished.push(thing)
  }
  if (finished.length === 0) return
  refreshTerrain(world)
  for (const building of finished) moveOut(world, building)
}

/** Whoever stood on a site steps off as it's finished. */
function moveOut(world: World, building: Building): void {
  const reach = (buildingOf(building.kind).size * world.map.tile) / 2 + world.map.tile
  for (const thing of world.entities.values()) {
    if (thing.shape !== 'body' || Math.abs(thing.x - building.x) > reach || Math.abs(thing.y - building.y) > reach) continue
    const { radius } = bodyOf(thing.kind)
    const footing = footingFor(world, thing)
    if (canStand(footing, thing, radius)) continue
    const toward = thing.team === null ? thing.post : world.entities.get(world.teams[thing.team].core)!
    const spot = standingSpot(footing, thing, radius, toward)
    snap(world.map, spot)
    thing.x = spot.x
    thing.y = spot.y
    halt(thing)
  }
}

/** The nearest site, of those allowed. */
export function nearestSite(world: World, body: Body, allowed: (site: Building) => boolean): Building | null {
  let best: Building | null = null
  let bestAway = Infinity
  const { forward } = world.teams[body.team!]
  for (const thing of world.entities.values()) {
    if (thing.shape !== 'building' || thing.team !== body.team || !allowed(thing)) continue
    const away = distance(body, thing)
    if (away > bestAway + SAME || (best && away >= bestAway - SAME && !wins(thing, best, forward))) continue
    best = thing
    bestAway = away
  }
  return best
}

/** A Builder's next job: its owner's sites, then any nobody has, then any, then what's damaged. */
export function findJob(world: World, builder: Body): Building | null {
  const taken = new Set<EntityId>()
  for (const thing of world.entities.values())
    if (thing.shape === 'body' && thing !== builder && thing.team === builder.team && thing.job !== null) taken.add(thing.job)
  const site = (it: Building): boolean => !isBuilt(it) && !buildingOf(it.kind).item
  const hurt = (it: Building): boolean =>
    isBuilt(it) && it.health < it.maxHealth * RULES.repairBelow && world.tick - it.hitAt > ticks(RULES.repairAfterHit)
  return (
    nearestSite(world, builder, (it) => site(it) && it.owner === builder.owner && !taken.has(it.id)) ??
    nearestSite(world, builder, (it) => site(it) && !taken.has(it.id)) ??
    // with Roles, whoever is wanted elsewhere is left free
    (hasRole(world, builder) ? null : nearestSite(world, builder, site)) ??
    nearestSite(world, builder, hurt)
  )
}

/** Master builder's buildings mend themselves, and so does the Core if the whole Team has it. */
export function tickSelfRepair(world: World): void {
  const { share, after } = RULES.selfRepair
  for (const thing of world.entities.values()) {
    if (thing.shape !== 'building' || thing.health >= thing.maxHealth || !isBuilt(thing) || world.tick - thing.hitAt <= ticks(after)) continue
    const mends = thing.owner !== null
      ? picked(world, thing, 'masterBuilder')
      : thing.id === world.teams[thing.team].core &&
        [...world.players.values()].every((player) => player.team !== thing.team || player.picks.includes('masterBuilder'))
    if (mends) thing.health = Math.min(thing.maxHealth, thing.health + thing.maxHealth * share * TICK)
  }
}


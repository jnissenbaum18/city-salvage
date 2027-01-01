// Finds (Peter, 30 Dec). They come in pairs, one on each side with the same in it, the same way from either Core, where neither Team
// can see. Every so often a big one lands near the middle, and both Teams are told before.
//
// Goods go straight to Team storage. What there's no room for stays in the crate. It pays no gold and no XP: nothing was finished.

import { distance, TEAMS, ticks, type Area, type EntityId, type Point } from '../basics.ts'
import { FINDS, type FindHolds } from '../content/finds.ts'
import { bodyOf } from '../content/kinds.ts'
import { ITEM_NAMES } from '../content/items.ts'
import { worldSize } from '../map/shape.ts'
import type { GameMap } from '../map/types.ts'
import { createRandom, type Random } from '../random.ts'
import { takesFinds } from '../shared/roles.ts'
import type { Body, Find, KnownFind, Player, Team, World } from '../world.ts'
import { championsWho, grabbedBy, isOpen, landing, tellTeam, type OnIt } from './grabbing.ts'
import { middleOf, roomFor } from './stats.ts'
import { canSeePoint } from './vision.ts'

export function putFind(world: World, holds: FindHolds, at: Point, big = false): Find {
  let id: EntityId
  do id = world.secret() as EntityId
  while (world.entities.has(id) || world.finds.some((it) => it.id === id))
  const count = holds === 'boost' ? 0 : FINDS.amount * (big ? FINDS.big.times : 1)
  const find: Find = { id, holds, count, big, x: at.x, y: at.y, grab: null, told: [] }
  world.finds.push(find)
  return find
}

/** For trying things out: on the nearest open ground. */
export function layFind(world: World, holds: FindHolds, at: Point): void {
  putFind(world, holds, landing(world, at, middleOf(world)))
}

/** How many a map has. */
export const findsFor = ({ width, height }: GameMap): { eachSide: number; most: number } => (width * height >= FINDS.onBigMaps.tiles ? FINDS.onBigMaps : FINDS)

/** As a match begins. */
export function hideFinds(world: World): void {
  for (let i = 0; i < findsFor(world.map).eachSide; i++) hidePair(world)
}

/** The same place as the other Team has it: the map turned half round. */
function twinOf(world: World, { x, y }: Point): Point {
  const { width, height } = worldSize(world.map)
  return { x: width - x, y: height - y }
}

function hidePair(world: World): void {
  // one secret number however many places there are, or the ids that follow would tell
  const random = createRandom(world.secret())
  if (world.finds.filter((it) => !it.big).length + 2 > findsFor(world.map).most) return
  const places = placesFor(world)
  if (places.length === 0) return
  const at = random.pick(places)
  const holds = random.whole(1, FINDS.boostOneIn) === 1 ? 'boost' : goodsNow(world, random)
  putFind(world, holds, at)
  putFind(world, holds, twinOf(world, at))
}

const goodsNow = (world: World, random: Random): FindHolds => random.pick<FindHolds>(world.tick >= ticks(FINDS.lateAfter) ? FINDS.goods.late : FINDS.goods.early)

function anyWithin(things: readonly Point[], { x, y }: Point, far: number): boolean {
  for (const it of things) if ((it.x - x) ** 2 + (it.y - y) ** 2 < far * far) return true
  return false
}

/** The middle of every tile on one side where it and its twin are open ground, out of everyone's sight and away from everything. */
function placesFor(world: World): Point[] {
  const { map, camps, finds, teams } = world
  const { fromCores, fromCamps, fromMiddle, fromEdge, apart } = FINDS.places
  const middle = middleOf(world)
  const { width, height } = worldSize(map)
  const cores = TEAMS.map((team) => world.entities.get(teams[team].core)).filter((core) => core !== undefined)
  const guarded = camps.map((camp) => camp.at)
  const places: Point[] = []
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width / 2; x++) {
      const at = { x: (x + 0.5) * map.tile, y: (y + 0.5) * map.tile }
      if (Math.min(at.x, at.y, width - at.x, height - at.y) < fromEdge || distance(at, middle) < fromMiddle || cores.some((core) => distance(at, core) < fromCores)) continue
      // what most places fail on first, since a big map has tens of thousands
      if (!isOpen(world, at)) continue
      const twin = twinOf(world, at)
      const good = isOpen(world, twin) && [at, twin].every((it) =>
        !anyWithin(finds, it, apart) && !anyWithin(guarded, it, fromCamps)
        && TEAMS.every((team) => !canSeePoint(map, teams[team], it)))
      if (good) places.push(at)
    }
  }
  return places
}

/** Near the middle, as far from one Core as from the other, on the side whose turn it is. */
function bigPlace(world: World): Point {
  const [a, b] = TEAMS.map((team): Area => world.map.cores.find((core) => core.team === team)!) as [Area, Area]
  const across = { x: b.x + b.w / 2 - a.x - a.w / 2, y: b.y + b.h / 2 - a.y - a.h / 2 }
  const long = Math.hypot(across.x, across.y)
  const middle = middleOf(world)
  const { side } = world.bigFind
  const on = (away: number): Point => ({ x: middle.x - (across.y / long) * away * side, y: middle.y + (across.x / long) * away * side })
  const { width, height } = worldSize(world.map)
  for (let more = 0; more < width; more += world.map.tile / 4) {
    for (const away of [FINDS.big.aside + more, FINDS.big.aside - more]) {
      const at = on(away)
      if (away > 0 && at.x > 0 && at.y > 0 && at.x < width && at.y < height && isOpen(world, at)) return at
    }
  }
  return landing(world, on(FINDS.big.aside), middle)
}

/** What both Teams are told: where the next big one lands and when, once that's soon. */
export function bigNews(world: World): { x: number; y: number; landsAt: number } | null {
  const { at, landsAt } = world.bigFind
  return at && { x: at.x, y: at.y, landsAt }
}

function tickBig(world: World): void {
  const { bigFind } = world
  if (!bigFind.at && world.tick >= bigFind.landsAt - ticks(FINDS.big.warning)) {
    bigFind.at = bigPlace(world)
    const left = Math.ceil((bigFind.landsAt - world.tick) / ticks(1))
    if (left > 0) for (const team of TEAMS) tellTeam(world, team, `A big find lands near the middle in ${left}s`)
  }
  if (world.tick < bigFind.landsAt) return
  // the last one goes if nobody took it, or this one's news would say whether anyone did
  for (const team of TEAMS) for (const [id, { big }] of world.teams[team].knownFinds) if (big) world.teams[team].knownFinds.delete(id)
  world.finds = world.finds.filter((it) => !it.big)
  const find = putFind(world, goodsNow(world, createRandom(world.secret())), landing(world, bigFind.at!, middleOf(world)), true)
  for (const team of TEAMS) {
    world.teams[team].knownFinds.set(find.id, knownAs(find))
    tellTeam(world, team, `A big find is near the middle: ${find.count} ${nameOf(find.holds)}`, false)
  }
  world.bigFind = { landsAt: world.tick + ticks(FINDS.big.every), side: bigFind.side === 1 ? -1 : 1, at: null }
}

export const nameOf = (holds: FindHolds): string => (holds === 'boost' ? 'a boost' : ITEM_NAMES[holds])

export function tickFinds(world: World): void {
  if (world.tick >= world.nextFinds) {
    hidePair(world)
    world.nextFinds = world.tick + ticks(FINDS.every)
  }
  tickBig(world)
  if (world.finds.length === 0) return
  const champions = championsWho(world, takesFinds)
  for (const find of [...world.finds]) {
    if (!isOpen(world, find)) {
      // something was built on it
      const { x, y } = landing(world, find, middleOf(world))
      Object.assign(find, { x, y, grab: null })
    }
    const by = grabbedBy(world, find, champions.filter(({ body }) => isOn(find, body)), FINDS.grab, (player) => whyNotTake(world, player, find))
    if (by) take(world, find, by)
  }
}

const isOn = (find: Find, body: Body): boolean => distance(find, body) <= FINDS.reach

/** How many more of these its Team's storage takes. */
const roomLeft = (world: World, team: Team, holds: Exclude<FindHolds, 'boost'>): number => Math.max(0, Math.floor(roomFor(world, team) - team.goods[holds]))

const whyNotTake = (world: World, player: Player, { holds }: Find): string | null =>
  holds !== 'boost' && roomLeft(world, world.teams[player.team], holds) === 0 ? `Your Team storage has no room for ${ITEM_NAMES[holds]}` : null

/** Whether it's on one it could take, so that it doesn't run after somebody by itself. */
export function staysForFind(world: World, body: Body): boolean {
  if (world.finds.length === 0 || body.owner === null || bodyOf(body.kind).role !== 'champion') return false
  const player = world.players.get(body.owner)!
  return takesFinds(player.role) && world.finds.some((find) => isOn(find, body) && !whyNotTake(world, player, find))
}

function take(world: World, find: Find, { player, body }: OnIt): void {
  const { holds, big } = find
  world.happened.push({ type: 'find', holds, big, at: { x: find.x, y: find.y }, team: player.team })
  if (holds === 'boost') {
    body.health = Math.min(body.maxHealth, body.health + body.maxHealth * FINDS.boost.heals)
    body.boostUntil = world.tick + ticks(FINDS.boost.lasts)
  } else {
    const team = world.teams[player.team]
    const count = Math.min(find.count, roomLeft(world, team, holds))
    team.goods[holds] += count
    find.count -= count
    tellTeam(world, team.id, `${player.name} found ${count} ${ITEM_NAMES[holds]}`)
    if (find.count > 0) {
      find.grab = null
      return
    }
  }
  world.finds = world.finds.filter((it) => it !== find)
}

const knownAs = ({ x, y, holds, count, big }: Find): KnownFind => ({ x, y, holds, count, big })

/** What a Team sees of them now. One it saw stays where that was until it sees that it's gone. */
export function noticeFinds(world: World, team: Team): void {
  for (const [id, { x, y }] of team.knownFinds) {
    const find = world.finds.find((it) => it.id === id)
    if ((!find || find.x !== x || find.y !== y) && canSeePoint(world.map, team, { x, y })) team.knownFinds.delete(id)
  }
  for (const find of world.finds) if (canSeePoint(world.map, team, find)) team.knownFinds.set(find.id, knownAs(find))
}

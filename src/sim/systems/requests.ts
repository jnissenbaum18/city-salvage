// What teammates ask each other for: goods, gold, defense of a place, or an attack on one. One Team's requests are never told to the other (view.ts).

import { distance, TEAMS, ticks, TICKS_PER_SECOND, type EntityId, type Point } from '../basics.ts'
import { ITEM_NAMES } from '../content/items.ts'
import { bodyOf, buildingOf } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import { beltsThrough } from '../shared/belts.ts'
import { answers, askKey, canHelp, inAll, isNeed, whyNotAsk, type Ask, type Need, type Purpose } from '../shared/requests.ts'
import type { LineWorld } from '../shared/routes.ts'
import { centreOf, indexOf, tileUnder } from '../shared/tiles.ts'
import { footprint, type Player, type Request, type Team, type World } from '../world.ts'
import { tellPlayer } from './notices.ts'
import { roomFor } from './stats.ts'
import { canSee } from './vision.ts'

const RULES = TUNING.requests

/** How much more they need, for as long as they ask for it. Nobody is told how much gold anyone else has. */
const goldShort = (world: World, { by, total }: Request['asks'][number]): number => Math.max(0, Math.ceil(total - world.players.get(by)!.gold))

/** Each one's part, as their Team sees it. */
export const asksOf = (world: World, { need, asks }: Request): Ask[] =>
  asks.map((ask) => ({ by: ask.by, count: need === 'gold' ? goldShort(world, ask) : ask.count, for: ask.for }))

/** How many are still missing. Team storage is everyone's, so what's in it counts once. */
export function missingOf(world: World, team: Team, { need, asks }: Request): number {
  if (!isNeed(need)) return 0
  if (need === 'gold') return asks.reduce((sum, ask) => sum + goldShort(world, ask), 0)
  // more than there's room for would never come
  return Math.max(0, Math.min(roomFor(world, team), inAll(asks, ({ total }) => total)) - Math.floor(team.goods[need]))
}

function named(world: World, team: Team, request: Request): string {
  if (!isNeed(request.need)) return request.need ?? 'defense'
  return request.need === 'gold' ? `${missingOf(world, team, request)} gold` : ITEM_NAMES[request.need]
}

/** Each Player is told once, and only those on the request's own Team are ever in it. */
function tell(world: World, who: Iterable<Player['id']>, text: string, bad = false): void {
  for (const id of new Set(who)) tellPlayer(world, id, text, bad)
}
const askers = (request: Request): Player['id'][] => request.asks.map(({ by }) => by)

function end(team: Team, request: Request): void {
  team.requests = team.requests.filter((it) => it !== request)
}

/** Why they can't ask or signal now, or null, and then it counts. */
export function tooOften(world: World, player: Player): string | null {
  const each = ticks(RULES.every)
  const from = Math.max(player.askedUntil, world.tick)
  if (from - world.tick > each * (RULES.inARow - 1)) return 'Too many requests at once. Wait a moment'
  player.askedUntil = from + each
  return null
}

/** The same for a request, of which there are only so many at once. An attack isn't counted: there's one from each Player at most. */
function whyWait(world: World, player: Player, need: Need | null, joins: Request | undefined): string | null {
  const nobody = whyNotAsk(world.players.values(), player, need)
  if (nobody) return nobody
  const { requests } = world.teams[player.team]
  if (!joins?.asks.some(({ by }) => by === player.id) && requests.filter((it) => it.need !== 'attack' && askers(it).includes(player.id)).length >= RULES.each)
    return `You're asking for ${RULES.each} things already: cancel one first`
  return tooOften(world, player)
}

/** Puts their part in, in a request there is or a new one. The same again only starts its time again. */
function put(world: World, player: Player, found: Request | undefined, made: Pick<Request, 'need' | 'at' | 'building'>, part: Omit<Request['asks'][number], 'by'>): void {
  const team = world.teams[player.team]
  const request = found ?? { id: ++team.asked, ...made, asks: [], onIt: [], cant: [], until: 0, quietSince: null }
  if (!found) team.requests.push(request)
  const mine = { by: player.id, ...part }
  const at = request.asks.findIndex((it) => it.by === player.id && askKey(it) === askKey(mine))
  if (at >= 0) request.asks[at] = mine
  else {
    request.asks.push(mine)
    request.cant = [] // it's another question now
  }
  request.until = world.tick + ticks(RULES.patience)
}

/** `count` is as many as it takes in all, or with nothing it's for, how many more. */
export function ask(world: World, player: Player, need: Need, count: number, purpose: Purpose | null): string | null {
  const team = world.teams[player.team]
  const have = Math.floor(need === 'gold' ? player.gold : team.goods[need])
  const found = team.requests.find((it) => it.need === need)
  // what's in Team storage already is for whoever asked before them
  const others = need === 'gold' ? [] : (found?.asks ?? []).filter((it) => it.by !== player.id || it.for !== null)
  const total = purpose ? count : (others.length ? 0 : have) + count
  if ((purpose || need === 'gold') && have >= total) return `You have the ${need === 'gold' ? 'gold' : ITEM_NAMES[need]} for that`
  if (need !== 'gold' && have >= roomFor(world, team)) return 'Team storage is full of that'
  const why = whyWait(world, player, need, found)
  if (why) return why
  put(world, player, found, { need, at: null, building: null }, { count, for: purpose, total })
  return null
}

/** Of its own Team's: what stands on a tile, for following Belts. */
function linesOf(world: World, team: Team): LineWorld {
  return {
    map: team.map,
    team: team.id,
    standingOn(tile) {
      const thing = world.standing[tile]
      return thing && thing.team === team.id ? { kind: thing.kind, team: thing.team, first: footprint(world.map, thing), dir: thing.dir } : null
    },
  }
}

/** All that's to be defended: the whole line of a Belt, and otherwise the one place. */
function placesOf(world: World, team: Team, at: Point, building: EntityId | null): Point[] {
  const thing = building === null ? undefined : world.entities.get(building)
  if (thing?.shape !== 'building' || !buildingOf(thing.kind).flat) return [at]
  const { width } = world.map
  return beltsThrough(linesOf(world, team), tileUnder(world.map, thing)).map((tile) => centreOf(world.map, 'belt', { x: tile % width, y: Math.floor(tile / width) }))
}

export function askDefense(world: World, player: Player, to: Point, target: EntityId | undefined): string | null {
  const team = world.teams[player.team]
  const thing = target === undefined ? undefined : world.entities.get(target)
  // anything that isn't theirs is only the place that was clicked, and nothing says so: it may be a guess
  const own = thing?.shape === 'building' && thing.team === team.id ? thing : null
  const at = own ? { x: own.x, y: own.y } : { ...to }
  const found = team.requests.find((it) => {
    if (it.need !== null || !it.at) return false
    if (own && it.building === own.id) return true
    if (distance(it.at, at) < RULES.samePlace) return true
    return own !== null && buildingOf(own.kind).flat === true && it.building !== null &&
      placesOf(world, team, it.at, it.building).some((place) => indexOf(world.map, tileUnder(world.map, place)) === indexOf(world.map, tileUnder(world.map, own)))
  })
  const why = whyWait(world, player, null, found)
  if (why) return why
  put(world, player, found, { need: null, at, building: own?.id ?? null }, { count: 0, for: null, total: 0 })
  return null
}

/** From a signal, which counted already. With nobody who could come, it's only that. */
export function askAttack(world: World, player: Player, to: Point): void {
  if (whyNotAsk(world.players.values(), player, 'attack')) return
  const team = world.teams[player.team]
  const found = team.requests.find((it) => it.need === 'attack' && distance(it.at!, to) < RULES.samePlace)
  for (const request of team.requests) {
    if (request.need !== 'attack' || request === found || !askers(request).includes(player.id)) continue
    // they've thought of somewhere better
    request.asks = request.asks.filter(({ by }) => by !== player.id)
    if (request.asks.length) continue
    end(team, request)
    tell(world, request.onIt, `${player.name} wants to attack somewhere else`)
  }
  if (found) {
    // asked again, of those who couldn't too
    found.cant = []
    if (askers(found).every((by) => by === player.id)) found.at = { ...to }
  }
  put(world, player, found, { need: 'attack', at: { ...to }, building: null }, { count: 0, for: null, total: 0 })
}

const mayAnswer = ({ asks, need }: Request, { id, role }: Player): boolean => canHelp(role, need) && asks.some(({ by }) => by !== id)

/** They may change their mind. */
export function answer(world: World, player: Player, id: number, can: boolean): string | null {
  const team = world.teams[player.team]
  const request = team.requests.find((it) => it.id === id)
  if (!request || !mayAnswer(request, player) || (can ? request.onIt : request.cant).includes(player.id)) return null
  request.onIt = request.onIt.filter((it) => it !== player.id)
  request.cant = request.cant.filter((it) => it !== player.id)
  ;(can ? request.onIt : request.cant).push(player.id)
  request.quietSince = null
  const others = askers(request).filter((it) => it !== player.id)
  tell(world, others, `${player.name} ${can ? 'is on it' : "can't"}: ${named(world, team, request)}`, !can)
  if (request.onIt.length) return null
  const could = [...world.players.values()].filter((it) => mayAnswer(request, it) && it.team === team.id && answers(it, request.need))
  if (could.every((it) => request.cant.includes(it.id))) end(team, request)
  return null
}

/** Takes their own part out, and with nobody left asking it's gone. */
export function unask(world: World, player: Player, id: number): string | null {
  const team = world.teams[player.team]
  const request = team.requests.find((it) => it.id === id)
  if (!request?.asks.some(({ by }) => by === player.id)) return null
  const what = named(world, team, request)
  request.asks = request.asks.filter(({ by }) => by !== player.id)
  if (request.asks.length) return null
  end(team, request)
  tell(world, request.onIt, `${player.name} doesn't need it any more: ${what}`)
  return null
}

/** They have what it was for, so that part is met, however it was paid. */
export function gotIt(world: World, player: Player, purpose: Purpose): void {
  const team = world.teams[player.team]
  const key = askKey({ by: player.id, for: purpose })
  for (const request of team.requests) {
    request.asks = request.asks.filter((it) => askKey(it) !== key)
    if (!request.asks.length) end(team, request)
  }
}

/** Whether somebody who said they're on it has been there long enough, with no enemy in sight. Only what their own Team sees counts. */
function settled(world: World, team: Team, request: Request): boolean {
  if (request.onIt.length === 0) return false
  const attack = request.need === 'attack'
  const { within, seconds } = attack ? RULES.attacked : RULES.defended
  const places = placesOf(world, team, request.at!, request.building)
  const near = (body: Point): boolean => places.some((place) => distance(place, body) <= within)
  let there = false
  for (const it of world.entities.values()) {
    if (it.shape !== 'body') {
      const { flat, ownPass } = it.shape === 'building' ? buildingOf(it.kind) : { flat: true, ownPass: false }
      // an attack is on what stands there too, but Belts and Walls aren't worth staying for
      if (!attack || it.team === team.id || flat || ownPass || !near(it) || !canSee(world.map, team, it)) continue
      request.quietSince = null
      return false
    }
    const { role } = bodyOf(it.kind)
    if (it.team === team.id) there ||= (role === 'champion' || role === 'army') && it.owner !== null && request.onIt.includes(it.owner) && near(it)
    // a Camp's monsters stay at home, unlike a wave's, and are only in the way of an attack
    else if ((attack || it.team !== null || it.wave) && canSee(world.map, team, it) && near(it)) {
      request.quietSince = null
      return false
    }
  }
  request.quietSince = there ? (request.quietSince ?? world.tick) : null
  return request.quietSince !== null && world.tick - request.quietSince >= ticks(seconds)
}

export function tickRequests(world: World): void {
  const online = (id: Player['id']): boolean => world.players.get(id)?.connected === true
  for (const id of TEAMS) {
    const team = world.teams[id]
    for (const request of [...team.requests]) {
      const { need } = request
      if (request.building !== null && !world.entities.has(request.building)) request.building = null
      if (need === 'gold') {
        request.asks = request.asks.filter(({ by, total }) => world.players.get(by)!.gold < total)
        if (!request.asks.length) end(team, request)
      } else if (isNeed(need)) {
        if (missingOf(world, team, request) === 0) {
          end(team, request)
          tell(world, askers(request), `Team storage has your ${ITEM_NAMES[need]}`)
        }
      } else if (world.tick % TICKS_PER_SECOND === 0 && settled(world, team, request)) end(team, request)
      if (!team.requests.includes(request)) continue
      // someone who leaves for a moment comes back to it
      if (request.onIt.some(online) && askers(request).some(online)) request.until = world.tick + ticks(RULES.patience)
      else if (world.tick >= request.until) {
        end(team, request)
        tell(world, askers(request), `Nobody answered: ${named(world, team, request)}`, true)
      }
    }
  }
}

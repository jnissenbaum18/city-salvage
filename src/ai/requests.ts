// How a computer player answers its teammates: it gives gold, and goes to defend a place or to attack one. It can't make goods for them yet.

import { distance, type PlayerId, type Point } from '../sim/basics.ts'
import { buildingOf, kindOf } from '../sim/content/kinds.ts'
import { TUNING } from '../sim/content/tuning.ts'
import { areaCentre, worldSize } from '../sim/map/shape.ts'
import { canHelp, isNeed } from '../sim/shared/requests.ts'
import { hasChampion, leadsUnits } from '../sim/shared/roles.ts'
import type { Seen, SeenRequest } from '../sim/view.ts'
import { breaksBases, isChampion } from './heroes.ts'
import { populationOf, type Look } from './mind.ts'
import { championWorth } from './relics.ts'
import { AI } from './tuning.ts'
import { armyFor, championTakes } from './war.ts'

const RULES = AI.requests

export function answerRequests(look: Look): void {
  const { mind, known } = look
  const { view, me } = known
  const mine = view.you.player
  const { helping } = mind
  if (helping && !view.requests.some((it) => it.id === helping.id && it.onIt.includes(mine))) leave(look)
  for (const request of view.requests) {
    if (!canHelp(me.role, request.need) || request.asks.every(({ by }) => by === mine)) continue
    if (request.need === 'gold') giveGold(look, request)
    else if (!isNeed(request.need)) come(look, request)
  }
}

/** Once for each request, and never more than its share of what it has. */
function giveGold({ known, send }: Look, { id, asks, cant }: SeenRequest): void {
  const { you } = known.view
  if (cant.includes(you.player)) return
  let left = Math.floor(you.gold * RULES.givesUpTo)
  let all = true
  for (const { by, count } of asks) {
    if (by === you.player || count <= 0) continue
    // the tax is on top, or they'd be short again
    const whole = Math.ceil(count / (1 - TUNING.income.giftTax))
    const gold = Math.min(whole, left)
    if (gold < whole) all = false
    if (gold < Math.min(whole, RULES.leastGold)) continue
    send({ type: 'gift', player: by, gold })
    left -= gold
  }
  if (!all) send({ type: 'answer', request: id, can: false })
}

function come(look: Look, { id, need, at, asks, onIt, cant }: SeenRequest): void {
  const { mind, known, seconds, send } = look
  const { view, me, champion } = known
  const mine = view.you.player
  if (!at || cant.includes(mine)) return
  const attack = need === 'attack'
  const { helping } = mind
  const going = helping?.id === id
  const fit = hasChampion(me.role) && champion !== null && !mind.healing && champion.health >= champion.maxHealth * AI.champion.lowHealth
  const able = fit || (leadsUnits(me.role) && look.army.reduce((sum, unit) => sum + fighting(unit), 0) >= RULES.leastArmy)
  const needed = look.threat !== null && look.threatSize > AI.army.smallRaid && distance(look.threat, at) > RULES.sameFight
  // defense comes before an attack
  const free = helping === null || (!attack && helping.attack !== null)
  const patient = going && seconds < helping.since + (attack ? RULES.attack.giveUpAfter : RULES.giveUpAfter)
  const strong = !attack || strongEnough(look, at, [...asks.map(({ by }) => by), ...onIt], fit, going ? RULES.attack.leavesWith : RULES.attack.comesWith)
  if (!able || needed || !strong || !(free || patient)) {
    if (going) leave(look)
    send({ type: 'answer', request: id, can: false })
    return
  }
  if (!onIt.includes(mine)) send({ type: 'answer', request: id, can: true })
  const target = attack ? nextToBreak(look, at) : null
  const to = { x: (target ?? at).x, y: (target ?? at).y }
  if (going) helping.at = to
  else mind.helping = { id, at: to, since: seconds, set: false, attack: null }
  mind.helping!.attack = attack ? (target ? 'all' : 'units') : null
}

/** Back from there, for whoever has nothing else to do. */
function leave({ mind, known, army, send }: Look): void {
  const { helping } = mind
  if (!helping) return
  mind.helping = null
  const free = army.filter((unit) => !mind.out.has(unit.id) && distance(unit, helping.at) < TUNING.requests.defended.within)
  if (free.length) send({ type: 'attackMove', to: known.view.you.rally, units: free.map((unit) => unit.id) })
}

/** What it's worth in a fight, which a siege engine isn't. */
const fighting = (it: Seen): number => (breaksBases(it) ? 0 : populationOf(it))

/** What of theirs is known to stand there, the nearest first. Belts and Walls aren't worth coming for. */
function nextToBreak({ known, atlas }: Look, at: Point): Point | null {
  const theirs = known.buildings.filter((it) => {
    const { flat, ownPass } = buildingOf(it.kind)
    return it.team !== known.view.you.team && !flat && !ownPass && distance(it, at) < TUNING.requests.attacked.within
  })
  return theirs.sort((a, b) => distance(a, at) - distance(b, at) || atlas.before(a, b))[0] ?? null
}

/** Its own army and Champion, with those it would fight beside, against what its Team knows is there. */
function strongEnough(look: Look, at: Point, beside: readonly PlayerId[], fit: boolean, share: number): boolean {
  const { mind, known, seconds, enemies } = look
  const { view, map, me } = known
  const { near, tower } = RULES.attack
  const there = (it: Point): boolean => distance(it, at) < near
  const weight = (it: Seen): number => (isChampion(it) ? championWorth(known, it) : fighting(it))
  let ours = 0
  for (const it of view.entities) {
    if (it.team !== view.you.team || it.owner === null) continue
    if (it.owner === me.id ? !isChampion(it) || fit : beside.includes(it.owner)) ours += weight(it)
  }
  let theirs = 0
  for (const it of enemies) if (there(it)) theirs += weight(it)
  for (const it of known.buildings) if (it.team !== view.you.team && it.built && kindOf(it.kind).attack && there(it)) theirs += tower
  const { bigMonster } = view
  const big = AI.army.bigMonster
  const { width, height } = worldSize(map)
  if (bigMonster.here && there({ x: width / 2, y: height / 2 })) theirs += big.base + big.each * bigMonster.fallen + mind.wary
  for (const camp of map.camps) {
    if (!there(areaCentre(map, { x: camp.x, y: camp.y, w: 1, h: 1 }))) continue
    // empty for now, or no trouble for its Champion
    if ((mind.team.camps.get(camp.y * map.width + camp.x) ?? 0) > seconds || (fit && championTakes(look, camp.kind))) continue
    theirs += armyFor(look, camp.kind)
  }
  return ours >= theirs * share
}

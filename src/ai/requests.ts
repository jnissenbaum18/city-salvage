// How a computer player answers its teammates: it gives gold, and goes to defend a place. It can't make goods for them yet.

import { distance } from '../sim/basics.ts'
import { TUNING } from '../sim/content/tuning.ts'
import { canHelp } from '../sim/shared/requests.ts'
import { hasChampion, leadsUnits } from '../sim/shared/roles.ts'
import type { SeenRequest } from '../sim/view.ts'
import { breaksBases } from './heroes.ts'
import { populationOf, type Look } from './mind.ts'
import { AI } from './tuning.ts'

const RULES = AI.requests

export function answerRequests(look: Look): void {
  const { mind, known, send } = look
  const { view, me } = known
  const mine = view.you.player
  const { helping } = mind
  if (helping && !view.requests.some((it) => it.id === helping.id && it.onIt.includes(mine))) {
    mind.helping = null
    // back from there, for whoever has nothing else to do
    const free = look.army.filter((unit) => !mind.out.has(unit.id) && distance(unit, helping.at) < TUNING.requests.defended.within)
    if (free.length) send({ type: 'attackMove', to: view.you.rally, units: free.map((unit) => unit.id) })
  }
  for (const request of view.requests) {
    if (!canHelp(me.role, request.need) || request.asks.every(({ by }) => by === mine)) continue
    if (request.need === 'gold') giveGold(look, request)
    else if (request.need === null) defend(look, request)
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

function defend(look: Look, { id, at, onIt, cant }: SeenRequest): void {
  const { mind, known, seconds, send } = look
  const { view, me, champion } = known
  const mine = view.you.player
  if (!at || cant.includes(mine)) return
  const able = (leadsUnits(me.role) && look.army.reduce((sum, unit) => sum + (breaksBases(unit) ? 0 : populationOf(unit)), 0) >= RULES.leastArmy) ||
    (hasChampion(me.role) && champion !== null && !mind.healing && champion.health >= champion.maxHealth * AI.champion.lowHealth)
  const needed = look.threat !== null && look.threatSize > AI.army.smallRaid && distance(look.threat, at) > RULES.sameFight
  const helping = mind.helping
  const can = able && !needed && (helping === null || (helping.id === id && seconds < helping.since + RULES.giveUpAfter))
  if (!can) {
    if (helping?.id === id) mind.helping = null
    send({ type: 'answer', request: id, can: false })
    return
  }
  if (!onIt.includes(mine)) send({ type: 'answer', request: id, can: true })
  if (helping) helping.at = { x: at.x, y: at.y }
  else mind.helping = { id, at: { x: at.x, y: at.y }, since: seconds, set: false }
}

// What a computer player's Champion does about Relics it knows of: carries the strong one home, goes after whoever carries it off,
// and fetches one that's worth the walk. Whoever is nearest goes.

import { distance, type Point } from '../sim/basics.ts'
import { SHOP } from '../sim/content/gear.ts'
import { isBossKind } from '../sim/content/kinds.ts'
import { worldSize } from '../sim/map/shape.ts'
import { levelsFor } from '../sim/shared/levels.ts'
import { takesRelics } from '../sim/shared/roles.ts'
import type { Seen, SeenRelic } from '../sim/view.ts'
import { fromHome } from './atlas.ts'
import { byGuards, canGetTo } from './gates.ts'
import { isChampion } from './heroes.ts'
import { populationOf, staysHome, type Look } from './mind.ts'
import { AI } from './tuning.ts'

const RULES = AI.relics
const SAME = 1e-6

/** Before anything else, but for going home to heal. Gives whether it's busy with that. */
export function carryHome({ known, atlas, send }: Look): boolean {
  const { champion, view } = known
  if (!champion || view.you.relics === 0) return false
  goTo(known.view.you.destination, champion, fromHome(atlas, 120, 0), AI.champion.atPlace, (to) => send({ type: 'move', to }))
  return true
}

export function goTo(going: Point | null, from: Point, to: Point, within: number, send: (to: Point) => void): void {
  if (distance(from, to) > within && (!going || distance(going, to) > RULES.near)) send({ x: to.x, y: to.y })
}

/** How many Units a Champion counts as. With Roles it's many more, and more with each Level. */
export function championWorth({ view }: Look['known'], it: Seen): number {
  const owner = view.players.find((player) => player.id === it.owner)
  if (owner?.role !== 'hero') return RULES.championCounts
  const { first, last } = AI.demigod.worth
  return (first + ((last - first) * (owner.level - 1)) / Math.max(1, levelsFor(owner.role).most - 1)) * (it.health / it.maxHealth)
}

/** What each side has near a place. `from` is where its own are now. */
export function outnumbered({ known, enemies }: Look, at: Point, from: Point | null = known.champion): boolean {
  const weight = (it: Seen): number => (isChampion(it) ? championWorth(known, it) : populationOf(it))
  const total = (things: readonly Seen[], round: Point): number => things.reduce((sum, it) => (distance(it, round) < RULES.around ? sum + weight(it) : sum), 0)
  const ours = known.view.entities.filter((it) => it.team === known.view.you.team)
  return total(enemies, at) > Math.max(from ? total(ours, from) : 0, total(ours, at)) + RULES.dares
}

/** Whether it's gone after a carrier or a Relic. */
export function seekRelic(look: Look): boolean {
  const { known, enemies, send, mind, seconds } = look
  const { champion } = known
  if (!champion) return false
  const thief = enemies.find((it) => (it.relics ?? 0) > 0 && distance(it, champion) < RULES.chase)
  if (thief && !outnumbered(look, thief)) {
    send({ type: 'attack', target: thief.id })
    return true
  }
  if (staysHome(look)) return false
  const relic = worthGoing(look, champion)
  if (!relic) {
    mind.relic = null
    return false
  }
  if (mind.relic?.id !== relic.id) mind.relic = { id: relic.id, since: seconds, opens: false }
  // shut off, or somebody is always in the way
  if (seconds - mind.relic.since > RULES.giveUpAfter) mind.team.relicsLeft.set(relic.id, seconds + RULES.leaveFor)
  if (relic.guarded || !isCalm(look, relic)) {
    if (mind.relic.opens || look.idle(champion)) send({ type: 'attackMove', to: { x: relic.x, y: relic.y } })
    mind.relic.opens = false
    return true
  }
  // while it's at it, being told again changes nothing, and after being cancelled it starts again
  if (!mind.relic.opens || look.idle(champion)) send({ type: 'open', target: relic.id })
  mind.relic.opens = true
  return true
}

/** Whether nobody near would cancel it. */
const isCalm = ({ known, enemies }: Look, at: Point): boolean =>
  !enemies.some((it) => distance(it, at) < RULES.calm) && !known.view.entities.some((it) => it.team === null && distance(it, at) < RULES.monstersWithin)

/** The strong one needs a place. A weak one is kept for whoever has none. */
const hasPlace = (relic: SeenRelic, gear: number, relics: number): boolean => relic.kind === 'weak' || gear + relics < SHOP.holds

function worthGoing(look: Look, champion: Seen): SeenRelic | null {
  const { known, atlas, mind, seconds } = look
  const { view } = known
  const middle = worldSize(known.map).width / 2
  const mates = view.players.filter((player) => player.team === view.you.team && player.id !== view.you.player && (player.ai || !player.connected) && takesRelics(player.role))
    .flatMap((player) => view.entities.find((it) => it.owner === player.id && isChampion(it)) ?? [])
  let best: SeenRelic | null = null
  for (const relic of view.relics) {
    const away = distance(relic, champion)
    if ((mind.team.relicsLeft.get(relic.id) ?? 0) > seconds) continue
    // the other side's weak one is theirs to fetch
    if (relic.kind === 'weak' && (relic.x - middle) * atlas.forward > 0) continue
    if (!canGetTo(look, relic) || byGuards(look, relic)) continue
    if (!hasPlace(relic, view.you.gear.length, view.you.relics)) continue
    // the big monster is no fight for one
    if (view.entities.some((it) => isBossKind(it.kind) && distance(it, relic) < RULES.around)) continue
    if (mates.some((mate) => hasPlace(relic, mate.gear?.length ?? 0, mate.relics ?? 0) && (distance(mate, relic) < away - SAME || (distance(mate, relic) <= away + SAME && atlas.before(mate, champion) < 0)))) continue
    if (outnumbered(look, relic)) continue
    if (best && (best.kind === relic.kind ? distance(best, champion) <= away + SAME : best.kind === 'strong')) continue
    best = relic
  }
  return best
}

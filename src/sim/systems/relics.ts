// Relics (Peter, 30 Dec), each in a chest. The weak one of each side is in a Camp until that's cleared, and is Gear for the whole Team
// once it's opened. The strong one comes when the big monster first falls, is carried to a Core, and is dropped by a Champion that falls
// on the way, in a chest again.
//
// A Champion told to opens one for a while: only one at a time, of either Team. Losing health, a stun, a throw, an ability or another
// Order cancels it, and then it has to be told again. Damage that a barrier takes doesn't.

import { distance, ticks, type EntityId, type Point } from '../basics.ts'
import { GEAR } from '../content/gear.ts'
import { EARLY_CAMPS, RELICS, type RelicKind } from '../content/relics.ts'
import { takesRelics } from '../shared/roles.ts'
import { nearShop, whyNoPlace } from '../shared/shop.ts'
import type { Body, CampState, Opening, Player, Relic, Team, World } from '../world.ts'
import { SAME, wins } from './geometry.ts'
import { championsWho, isOpen, landing, tellTeam, type OnIt } from './grabbing.ts'
import { tellPlayer } from './notices.ts'
import { giveGear } from './shop.ts'
import { middleOf } from './stats.ts'
import { canSeePoint } from './vision.ts'

export function putRelic(world: World, kind: RelicKind, at: Point, guarded = false): Relic {
  let id: EntityId
  do id = world.secret() as EntityId
  while (world.entities.has(id) || world.relics.some((it) => it.id === id))
  const relic: Relic = { id, kind, x: at.x, y: at.y, guarded, opening: null }
  world.relics.push(relic)
  return relic
}

/** One of the easy Camps near home, the same one for both Teams. Which is chance that the map can't tell. */
export function hideRelics(world: World): void {
  const pairs: { camps: [CampState, CampState]; away: number }[] = []
  // the generator lists each Camp with its twin on the other side
  for (let i = 0; i + 1 < world.camps.length; i += 2) {
    const camps: [CampState, CampState] = [world.camps[i]!, world.camps[i + 1]!]
    if (EARLY_CAMPS.includes(camps[0].kind)) pairs.push({ camps, away: Math.min(...Object.values(world.teams).map(({ core }) => distance(camps[0].at, world.entities.get(core)!))) })
  }
  pairs.sort((a, b) => a.away - b.away)
  const early = pairs.slice(0, RELICS.earlyCamps)
  if (early.length === 0) return
  for (const { at } of early[world.secret() % early.length]!.camps) putRelic(world, 'weak', at, true)
}

/** Its Camp was cleared. */
export function freeRelic(world: World, camp: CampState): void {
  for (const relic of world.relics) if (relic.guarded && distance(relic, camp.at) < SAME) relic.guarded = false
}

export function strongAppears(world: World): void {
  const middle = middleOf(world)
  // with something built right there, which side of it is chance
  const side = world.secret() % 2 ? 1 : -1
  putRelic(world, 'strong', landing(world, middle, { x: middle.x + side, y: middle.y }))
  const relic = world.relics.at(-1)!
  for (const team of Object.values(world.teams)) team.knownRelics.set(relic.id, knownAs(relic))
  for (const player of world.players.values()) tellPlayer(world, player.id, 'The strong Relic is in the middle', false)
}

/** Its Champion fell here, and anyone may take what it carried. */
export function dropRelics(world: World, player: Player, at: Point): void {
  for (; player.relics > 0; player.relics--) {
    const core = world.entities.get(world.teams[player.team].core) ?? at
    putRelic(world, 'strong', landing(world, at, core))
    tellTeam(world, player.team, `${player.name} dropped the strong Relic: anyone can take it`, true)
  }
}

/** For trying things out: on the nearest open ground. */
export function layRelic(world: World, kind: RelicKind, at: Point): void {
  putRelic(world, kind, landing(world, at, middleOf(world)))
}

/** Why they can't open it, or null. What's in a weak one is kept for whoever has no place, and the strong one is carried in one. */
export const whyNotOpen = (player: Player, { kind, guarded }: Pick<Relic, 'kind' | 'guarded'>): string | null =>
  guarded ? 'Clear its Camp first' : kind === 'strong' ? whyNoPlace(player.gear, player.relics) : null

export const openingOf = (world: World, relic: EntityId): Opening | null => world.relics.find(({ id }) => id === relic)?.opening ?? null

export function tickRelics(world: World): void {
  const champions = championsWho(world, takesRelics)
  for (const { player, body } of champions) bringHome(world, player, body)
  for (const player of world.players.values()) giveKept(world, player)
  for (const relic of [...world.relics]) {
    if (relic.guarded) continue
    if (!isOpen(world, relic)) {
      // something was built on it
      const { x, y } = landing(world, relic, middleOf(world))
      cancel(world, relic, champions)
      Object.assign(relic, { x, y })
    }
    const { opening } = relic
    const at = opening && champions.find(({ body }) => body.id === opening.by)
    if (opening && !(at && goesOn(world, relic, opening, at))) cancel(world, relic, champions)
    else if (opening && at && world.tick - opening.since >= ticks(RELICS.opens)) {
      open(world, relic, at)
      continue
    }
    if (!relic.opening) begin(world, relic, champions)
    if (relic.opening) tellWaiting(world, relic, relic.opening, champions)
  }
}

const isAt = (relic: Relic, { body }: OnIt): boolean =>
  body.task.do === 'open' && body.task.relic === relic.id && distance(relic, body) <= RELICS.reach + RELICS.slack

const goesOn = (world: World, relic: Relic, { since }: Opening, it: OnIt): boolean =>
  isAt(relic, it) && it.body.path.length === 0 && it.body.stunUntil <= world.tick && it.body.disturbedAt <= since && !whyNotOpen(it.player, relic)

/** Whoever opened it has to be told to again. */
function cancel(world: World, relic: Relic, champions: readonly OnIt[]): void {
  const { opening } = relic
  if (!opening) return
  relic.opening = null
  world.happened.push({ type: 'relic', what: 'cancelled', kind: relic.kind, at: { x: relic.x, y: relic.y }, team: opening.team })
  const it = champions.find(({ body }) => body.id === opening.by)
  // with another Order it's doing that by now, and knows why
  if (!it || it.body.task.do !== 'open' || it.body.task.relic !== relic.id) return
  it.body.task = { do: 'idle' }
  it.body.post = { x: it.body.x, y: it.body.y }
  tellPlayer(world, it.player.id, whyNotOpen(it.player, relic) ?? 'Interrupted: right-click the chest to start again')
}

/** Of teammates who get there at once it's the one `wins()` says, and between the Teams it's chance. */
function begin(world: World, relic: Relic, champions: readonly OnIt[]): void {
  const firsts: OnIt[] = []
  for (const it of champions) {
    if (!isAt(relic, it) || it.body.path.length > 0 || it.body.stunUntil > world.tick) continue
    const why = whyNotOpen(it.player, relic)
    if (why) {
      it.body.task = { do: 'idle' }
      it.body.post = { x: it.body.x, y: it.body.y }
      tellPlayer(world, it.player.id, why)
      continue
    }
    const mate = firsts.findIndex(({ player }) => player.team === it.player.team)
    if (mate < 0) firsts.push(it)
    else if (wins(it.body, firsts[mate]!.body, world.teams[it.player.team].forward)) firsts[mate] = it
  }
  if (firsts.length === 0) return
  firsts.sort((a, b) => a.player.team - b.player.team)
  const { player, body } = firsts.length > 1 ? firsts[world.secret() % firsts.length]! : firsts[0]!
  relic.opening = { by: body.id, player: player.id, team: player.team, since: world.tick }
  body.facing = Math.atan2(relic.y - body.y, relic.x - body.x)
}

function tellWaiting(world: World, relic: Relic, { by, player }: Opening, champions: readonly OnIt[]): void {
  for (const it of champions) {
    const { task } = it.body
    if (it.body.id === by || task.do !== 'open' || task.told || !isAt(relic, it)) continue
    task.told = true
    tellPlayer(world, it.player.id, `${world.players.get(player)!.name} is opening it`)
  }
}

function open(world: World, relic: Relic, { player, body }: OnIt): void {
  world.relics = world.relics.filter((it) => it !== relic)
  world.happened.push({ type: 'relic', what: 'opened', kind: relic.kind, at: { x: relic.x, y: relic.y }, team: player.team })
  body.task = { do: 'idle' }
  body.post = { x: body.x, y: body.y }
  const mates = [...world.players.values()].filter(({ team }) => team === player.team)
  if (relic.kind === 'weak') {
    // for everyone with a Champion, those who are down too
    for (const mate of mates) {
      if (!takesRelics(mate.role)) continue
      mate.kept.push('weakRelic')
      giveKept(world, mate)
      if (mate.kept.length) tellPlayer(world, mate.id, 'Your weak Relic is kept until you have a free place', false)
    }
    return
  }
  player.relics++
  for (const mate of mates) tellPlayer(world, mate.id, mate === player ? 'You carry the strong Relic: bring it to your Core' : `${player.name} carries the strong Relic`, false)
}

/** What was kept for them, as soon as they have a place for it. */
function giveKept(world: World, player: Player): void {
  while (player.kept.length && giveGear(world, player, player.kept[0]!) === null) {
    tellPlayer(world, player.id, `You have the ${GEAR[player.kept.shift()!].name}`, false)
  }
}

/** Beside its Core, what it carries goes in by itself. */
function bringHome(world: World, player: Player, body: Body): void {
  const team = world.teams[player.team]
  const core = world.entities.get(team.core)
  if (player.relics === 0 || !core || !nearShop(body, core)) return
  team.relics += player.relics
  player.relics = 0
  world.happened.push({ type: 'relic', what: 'home', kind: 'strong', at: { x: core.x, y: core.y }, team: team.id })
  tellTeam(world, team.id, 'The strong Relic is in your Core: top Gear needs no steel')
}

const knownAs = ({ x, y, kind, guarded }: Relic): { x: number; y: number; kind: RelicKind; guarded: boolean } => ({ x, y, kind, guarded })

/** What a Team sees of them now. One it saw stays where that was until it sees that it's gone. */
export function noticeRelics(world: World, team: Team): void {
  for (const [id, { x, y }] of team.knownRelics) {
    const relic = world.relics.find((it) => it.id === id)
    if ((!relic || relic.x !== x || relic.y !== y) && canSeePoint(world.map, team, { x, y })) team.knownRelics.delete(id)
  }
  for (const relic of world.relics) if (canSeePoint(world.map, team, relic)) team.knownRelics.set(relic.id, knownAs(relic))
}

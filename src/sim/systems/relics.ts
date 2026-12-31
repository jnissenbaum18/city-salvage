// Relics (Peter, 30 Dec). The weak one of each side is in a Camp until that's cleared, and is Gear from the moment it's grabbed.
// The strong one comes when the big monster first falls, is carried to a Core, and is dropped by a Champion that falls on the way.
//
// To grab one, a Champion stands still on it: grabbing.ts.

import { distance, type EntityId, type Point } from '../basics.ts'
import { bodyOf } from '../content/kinds.ts'
import { EARLY_CAMPS, RELICS, type RelicKind } from '../content/relics.ts'
import { takesRelics } from '../shared/roles.ts'
import { nearShop, whyNoPlace, whyNotHold } from '../shared/shop.ts'
import type { Body, CampState, Player, Relic, Team, World } from '../world.ts'
import { SAME } from './geometry.ts'
import { championsWho, grabbedBy, isOpen, landing, tellTeam, type OnIt } from './grabbing.ts'
import { tellPlayer } from './notices.ts'
import { giveGear } from './shop.ts'
import { middleOf } from './stats.ts'
import { canSeePoint } from './vision.ts'

export function putRelic(world: World, kind: RelicKind, at: Point, guarded = false): Relic {
  let id: EntityId
  do id = world.secret() as EntityId
  while (world.entities.has(id) || world.relics.some((it) => it.id === id))
  const relic: Relic = { id, kind, x: at.x, y: at.y, guarded, grab: null, told: [] }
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

export function tickRelics(world: World): void {
  const champions = championsWho(world, takesRelics)
  for (const { player, body } of champions) bringHome(world, player, body)
  for (const relic of [...world.relics]) {
    if (relic.guarded) continue
    if (!isOpen(world, relic)) {
      // something was built on it
      const { x, y } = landing(world, relic, middleOf(world))
      Object.assign(relic, { x, y, grab: null })
    }
    const by = grabbedBy(world, relic, champions.filter(({ body }) => isOn(relic, body)), RELICS.grab, (player) => whyNotTake(player, relic.kind))
    if (by) take(world, relic, by)
  }
}

const isOn = (relic: Relic, body: Body): boolean => !relic.guarded && distance(relic, body) <= RELICS.reach

const whyNotTake = (player: Player, kind: RelicKind): string | null =>
  kind === 'weak' ? whyNotHold(player.gear, 'weakRelic', player.relics) : whyNoPlace(player.gear, player.relics)

/** Whether it's on one it could take, so that it doesn't run after somebody by itself. */
export function staysForRelic(world: World, body: Body): boolean {
  if (world.relics.length === 0 || body.owner === null || bodyOf(body.kind).role !== 'champion') return false
  const player = world.players.get(body.owner)!
  return takesRelics(player.role) && world.relics.some((relic) => isOn(relic, body) && !whyNotTake(player, relic.kind))
}

function take(world: World, relic: Relic, { player, body }: OnIt): void {
  world.relics = world.relics.filter((it) => it !== relic)
  world.happened.push({ type: 'relic', kind: relic.kind, at: { x: body.x, y: body.y }, team: player.team })
  if (relic.kind === 'weak') {
    giveGear(world, player, 'weakRelic')
    tellPlayer(world, player.id, 'You have the weak Relic', false)
    return
  }
  player.relics++
  for (const mate of world.players.values())
    if (mate.team === player.team) tellPlayer(world, mate.id, mate === player ? 'You carry the strong Relic: bring it to your Core' : `${player.name} carries the strong Relic`, false)
}

/** Beside its Core, what it carries goes in by itself. */
function bringHome(world: World, player: Player, body: Body): void {
  const team = world.teams[player.team]
  const core = world.entities.get(team.core)
  if (player.relics === 0 || !core || !nearShop(body, core)) return
  team.relics += player.relics
  player.relics = 0
  world.happened.push({ type: 'relic', kind: 'strong', at: { x: core.x, y: core.y }, team: team.id })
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

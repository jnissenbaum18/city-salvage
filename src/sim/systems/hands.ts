// Who does a Player's hand work: building, repairing, and carrying to and from the Backpack.
// It's their Champion, and for an Engineer with Roles, who has none, their Builders.

import { distance, type EntityId, type Point } from '../basics.ts'
import { bodyOf } from '../content/kinds.ts'
import { hasChampion } from '../shared/roles.ts'
import { championOf, type Body, type Building, type Player, type World } from '../world.ts'
import { SAME, wins } from './geometry.ts'
import { halt } from './movement.ts'

export const isBuilder = (body: Body): boolean => bodyOf(body.kind).role === 'builder'

/** Whether it works for someone with a Role. Not every body has a Player. */
export const hasRole = (world: World, { owner }: Body): boolean => owner !== null && (world.players.get(owner)?.role ?? null) !== null

export function buildersOf(world: World, player: Player): Body[] {
  const found: Body[] = []
  for (const thing of world.entities.values()) if (thing.shape === 'body' && thing.owner === player.id && isBuilder(thing)) found.push(thing)
  return found
}

/** Everyone who can reach for this Player. */
export function handsOf(world: World, player: Player): Body[] {
  if (!hasChampion(player.role)) return buildersOf(world, player)
  const champion = championOf(world, player.id)
  return champion ? [champion] : []
}

/** With nothing told or taken on, then at work on a building, then on its way somewhere for its Player. */
const busy = (body: Body): number => (body.task.do !== 'idle' ? 2 : body.job !== null ? 1 : 0)
export const isFree = (body: Body): boolean => busy(body) === 0

/** Those of them who are asked, or else all of them, with the best one to send there first: a free one before a busy one, then the nearest. */
export function handsFor(world: World, player: Player, asked: readonly EntityId[] | undefined, at: Point): Body[] {
  const all = handsOf(world, player)
  const named = all.filter((body) => asked?.includes(body.id))
  const { forward } = world.teams[player.team]
  return (named.length ? named : all).sort((a, b) => {
    const by = busy(a) - busy(b) || distance(a, at) - distance(b, at)
    return Math.abs(by) > SAME ? by : wins(a, b, forward) ? -1 : wins(b, a, forward) ? 1 : 0
  })
}

/** A Builder leaves whatever it was doing for this building. */
export function takeOn(body: Body, building: Building): void {
  halt(body)
  body.task = { do: 'idle' }
  body.target = null
  body.chasing = null
  body.job = building.id
  body.searchAt = 0
}

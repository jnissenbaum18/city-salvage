// Taking what lies on the map: a Champion stands still on it for a while. Relics and finds are both taken like this.
// While both Teams stand on it, nobody gets any further.

import { distance, ticks, type PlayerId, type Point, type TeamId } from '../basics.ts'
import { HEROES } from '../content/heroes.ts'
import { bodyOf } from '../content/kinds.ts'
import { standingSpot } from '../map/paths.ts'
import { canStand } from '../map/terrain.ts'
import type { Role } from '../shared/roles.ts'
import { championOf, type Body, type Grab, type Player, type World } from '../world.ts'
import { SAME, wins } from './geometry.ts'
import { tellPlayer } from './notices.ts'

/** Where the widest Champion can stand, every Champion can. */
const WIDEST = Math.max(...HEROES.map((hero) => bodyOf(hero).radius))

export type OnIt = { player: Player; body: Body }

/** `told` is who was told why they can't have it. */
type Lying = Point & { grab: Grab | null; told: PlayerId[] }

export const isOpen = (world: World, at: Point): boolean => canStand(world.terrain, at, WIDEST)

/** The nearest open ground, for either Team. */
export const landing = (world: World, at: Point, from: Point): Point =>
  isOpen(world, at) ? { x: at.x, y: at.y } : standingSpot(world.terrain, at, WIDEST, from)

export function championsWho(world: World, may: (role: Role | null) => boolean): OnIt[] {
  const found: OnIt[] = []
  for (const player of world.players.values()) {
    const body = championOf(world, player.id)
    if (body && may(player.role)) found.push({ player, body })
  }
  return found
}

/** Who has stood on it for long enough by now, if anyone. */
export function grabbedBy(world: World, thing: Lying, on: readonly OnIt[], seconds: number, whyNot: (player: Player) => string | null): OnIt | null {
  thing.told = thing.told.filter((id) => on.some(({ player }) => player.id === id))
  const able = on.filter(({ player, body }) => {
    const why = whyNot(player)
    if (why && !thing.told.includes(player.id)) {
      thing.told.push(player.id)
      tellPlayer(world, player.id, why)
    }
    return !why && body.path.length === 0 && body.stunUntil <= world.tick
  })
  if (able.length === 0 || on.some(({ body }) => body.team !== on[0]!.body.team)) {
    thing.grab = null
    return null
  }
  const was = thing.grab
  let one = able.find(({ body }) => was !== null && body.id === was.by && body.x === was.x && body.y === was.y)
  if (!one) {
    const { forward } = world.teams[able[0]!.player.team]
    one = able.reduce((best, it) => {
      const by = distance(it.body, thing) - distance(best.body, thing)
      return by < -SAME || (by <= SAME && wins(it.body, best.body, forward)) ? it : best
    })
    const { id, x, y } = one.body
    thing.grab = { by: id, team: one.player.team, x, y, since: world.tick }
  }
  return world.tick - thing.grab!.since >= ticks(seconds) ? one : null
}

export function tellTeam(world: World, team: TeamId, text: string, bad = false): void {
  for (const player of world.players.values()) if (player.team === team) tellPlayer(world, player.id, text, bad)
}

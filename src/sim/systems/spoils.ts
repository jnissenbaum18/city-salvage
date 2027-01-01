// Spoils of war (Peter, 1 Jan): an Army player with the talent gets goods by fighting, so that a Team whose Engineer makes none isn't left with
// Grunts and Archers. The goods go to the Team, like everyone's. What a kill adds in gold is in rewards.ts.

import type { PlayerId, Point, TeamId } from '../basics.ts'
import { GOODS, ITEM_NAMES, type Good } from '../content/items.ts'
import { kindOf } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import { farOut } from '../shared/camps.ts'
import type { Entity, Hit, Spoiled, Team, World } from '../world.ts'
import { tellPlayer } from './notices.ts'
import { picked, roomFor } from './stats.ts'

export const hasSpoils = (world: World, player: PlayerId): boolean => picked(world, { owner: player }, 'spoils')

/** A monster knows whose army Units hit it: they helped, whoever kills it. */
export function rememberArmy(victim: Entity, { player, byKind }: Hit): void {
  if (victim.shape !== 'body' || victim.team !== null || player === null) return
  const by = kindOf(byKind)
  if (by.shape === 'body' && by.role === 'army') (victim.hurtByArmyOf ??= new Set()).add(player)
}

/** As many as there's room for, and what those were, in words. */
export function bringHome(world: World, team: Team, goods: Partial<Record<Good, number>>): string {
  const room = roomFor(world, team)
  const got: string[] = []
  for (const good of GOODS) {
    const had = team.goods[good]
    team.goods[good] = Math.max(had, Math.min(room, had + (goods[good] ?? 0)))
    const more = Math.floor(team.goods[good] - had)
    if (more > 0) got.push(`${more} ${ITEM_NAMES[good]}`)
  }
  return got.join(', ')
}

/** A Camp just cleared, or a crossing just opened, by this Team. Each pays once a match, or those that come back would be a mine. */
export function spoilPlace(world: World, place: { at: Point } & Spoiled, big: boolean, by: TeamId | null): void {
  const helped = [...(place.helped ?? [])].filter((id) => world.players.get(id)!.team === by && hasSpoils(world, id))
  delete place.helped
  if (by === null || place.spoiled || helped.length === 0) return
  place.spoiled = true
  const { goods, near, far } = TUNING.spoils.camp
  const each = big ? far : Math.round(near + (far - near) * farOut(world.map, place.at))
  const got = bringHome(world, world.teams[by], Object.fromEntries(goods.map((good) => [good, each])))
  if (got) for (const id of helped) tellPlayer(world, id, `Spoils: ${got}`, false)
}

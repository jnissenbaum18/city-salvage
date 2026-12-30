// Buying upgrades for the army, and what they do in a fight besides making Units stronger (stats.ts). The numbers are in content/upgrades.ts.

import { distance, ticks } from '../basics.ts'
import { bodyOf } from '../content/kinds.ts'
import type { UnitKind } from '../content/upgrades.ts'
import { boughtOf, nextUpgrade, specialOf, upgradePrice, whyNotUpgrade, type Upgrades } from '../shared/upgrades.ts'
import type { Body, Entity, Player, World } from '../world.ts'
import { pay } from './economy.ts'
import { putBarrier } from './gear.ts'
import { gapTo, SAME, wins } from './geometry.ts'
import { isBuilt, ownerOf, refreshHealth } from './stats.ts'

const NONE: Upgrades = {}
const upgradesOn = (world: World, body: Body): Upgrades => ownerOf(world, body)?.upgrades ?? NONE

function hasForge(world: World, { team }: Player): boolean {
  for (const thing of world.entities.values()) if (thing.kind === 'forge' && thing.shape === 'building' && thing.team === team && isBuilt(thing)) return true
  return false
}

/** Works at once, for every Unit of that kind they have and those they train later. */
export function setUpgrades(world: World, player: Player, kind: UnitKind, count: number): void {
  player.upgrades = { ...player.upgrades, [kind]: count }
  refreshHealth(world, [...world.entities.values()].filter((thing) => thing.owner === player.id && thing.kind === kind))
}

export function buyUpgrade(world: World, player: Player, kind: UnitKind): string | null {
  const { picks, upgrades, gold } = player
  const why = whyNotUpgrade({ picks, upgrades, gold, goods: world.teams[player.team].goods, forge: hasForge(world, player) }, kind)
  if (why) return why
  pay(world, player, upgradePrice(nextUpgrade(upgrades, kind)!))
  setUpgrades(world, player, kind, boughtOf(upgrades, kind) + 1)
  return null
}

/** Who else its shot hits, the nearest to it first, and for what share of the damage. */
export function alsoShot(world: World, attacker: Entity, victim: Entity, may: (other: Body) => boolean): { others: Body[]; share: number } {
  const arrows = attacker.shape === 'body' ? specialOf(upgradesOn(world, attacker), attacker.kind, 'arrows') : undefined
  if (!arrows || attacker.team === null) return { others: [], share: 0 }
  const { forward } = world.teams[attacker.team]
  const left: Body[] = []
  for (const other of world.entities.values()) if (other.shape === 'body' && other !== victim && may(other)) left.push(other)
  const others: Body[] = []
  while (others.length < arrows.extra && left.length) {
    let best = left[0]!
    let bestGap = gapTo(world.map, attacker, best)
    for (const other of left) {
      const gap = gapTo(world.map, attacker, other)
      if (gap < bestGap - SAME || (gap <= bestGap + SAME && wins(other, best, forward))) [best, bestGap] = [other, gap]
    }
    others.push(best)
    left.splice(left.indexOf(best), 1)
  }
  return { others, share: arrows.share }
}

/** How many one heals at a time. */
export const patientsOf = (world: World, healer: Body): number => 1 + (specialOf(upgradesOn(world, healer), healer.kind, 'patients')?.extra ?? 0)

/** Once a tick's hits have landed, so that it never matters who was hit first. Everyone hurt who can covers those near. */
export function coverFriends(world: World, hurt: Iterable<Entity>): void {
  for (const body of hurt) {
    if (body.shape !== 'body' || body.health <= 0 || body.coverAt > world.tick) continue
    const cover = specialOf(upgradesOn(world, body), body.kind, 'cover')
    if (!cover) continue
    body.coverAt = world.tick + ticks(cover.every)
    for (const friend of world.entities.values()) {
      if (friend.shape !== 'body' || friend.team !== body.team || distance(friend, body) > cover.radius) continue
      const { role } = bodyOf(friend.kind)
      if (role === 'army' || role === 'champion') putBarrier(world, friend, cover.barrier, cover.lasts)
    }
  }
}

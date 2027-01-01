// A Tinker's turrets: they stand where they were put, shoot what comes near, and wear out.

import { bodyOf } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import type { Body, World } from '../world.ts'
import { damageOf, picked } from './stats.ts'

/** With Fail-safe one explodes as it goes. The burst is another tick's, like anything decided as hits land. */
export function failSafe(world: World, turret: Body): void {
  if (turret.team === null || turret.owner === null || !picked(world, turret, 'failSafe')) return
  world.zones.push({
    ability: 'turret', x: turret.x, y: turret.y, radius: TUNING.growth.failSafe.radius,
    team: turret.team, player: turret.owner, by: turret.id, byKind: turret.kind,
    damage: damageOf(world, turret) * TUNING.growth.failSafe.harm, health: 0,
    nextAt: world.tick + 1, endsAt: world.tick + 1,
  })
}

export function wearOut(world: World, turret: Body): void {
  world.entities.delete(turret.id)
  failSafe(world, turret)
  if (turret.team !== null) world.happened.push({ type: 'fell', at: { x: turret.x, y: turret.y }, kind: turret.kind, team: turret.team })
}

export function tickTurrets(world: World): void {
  for (const thing of world.entities.values())
    if (thing.shape === 'body' && thing.wearsOutAt !== null && world.tick >= thing.wearsOutAt) wearOut(world, thing)
}

/** Room for one more: a Player's oldest of that kind goes. */
export function makeRoom(world: World, owner: number, kind: Body['kind'], most: number): void {
  const standing = [...world.entities.values()].filter((it): it is Body => it.shape === 'body' && it.owner === owner && it.kind === kind)
  standing.sort((a, b) => a.wearsOutAt! - b.wearsOutAt!)
  for (const old of standing.slice(0, Math.max(0, standing.length - most + 1))) wearOut(world, old)
}

export const isTurret = (body: Body): boolean => bodyOf(body.kind).role === 'turret'

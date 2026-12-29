// Buildings that shoot. Like everyone, they only shoot what their Team can see.

import { ticks } from '../basics.ts'
import { buildingOf } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import type { Body, Entity, World } from '../world.ts'
import { inReach, keepsToItself, strike } from './combat.ts'
import { gapTo, SAME, wins } from './geometry.ts'
import { isBuilt } from './stats.ts'
import { canSee } from './vision.ts'

export function tickTowers(world: World): void {
  for (const tower of world.entities.values()) {
    if (tower.shape !== 'building' || tower.readyAt > world.tick || !buildingOf(tower.kind).attack || !isBuilt(tower)) continue
    const team = world.teams[tower.team]
    const { shoots } = buildingOf(tower.kind)
    if (shoots && !tower.stock[shoots]) {
      tower.target = null
      continue
    }
    const fire = (victim: Entity): void => {
      strike(world, tower, victim)
      if (shoots) tower.stock[shoots] = tower.stock[shoots]! - 1
    }

    // sticks to who it's shooting
    const current = tower.target === null ? undefined : world.entities.get(tower.target)
    if (current && inReach(world, tower, current) && canSee(world.map, team, current)) {
      fire(current)
      continue
    }
    let best: Body | null = null
    let bestGap = Infinity
    for (const other of world.entities.values()) {
      if (other.shape !== 'body' || other.team === tower.team) continue
      if (keepsToItself(other) && world.tick - other.hitAt > ticks(TUNING.fight.towerMonsterHitWithin)) continue
      const gap = gapTo(world.map, tower, other)
      if (gap > bestGap + SAME || !inReach(world, tower, other) || !canSee(world.map, team, other)) continue
      if (best && gap >= bestGap - SAME && !wins(other, best, team.forward)) continue
      best = other
      bestGap = gap
    }
    tower.target = best?.id ?? null
    if (best) fire(best)
  }
}

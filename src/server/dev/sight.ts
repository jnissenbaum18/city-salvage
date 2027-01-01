// Seeing the whole map: the Team's own record of what's in sight, with every tile lit and no way to darken one.
// Everything that asks what a Team can see asks that record, so nothing else has to know.

import { mapWith } from '../../sim/shared/land.ts'
import { tickVision } from '../../sim/systems/vision.ts'
import { refreshGround, type Team, type World } from '../../sim/world.ts'

/** Vision starts each tick by clearing what was in sight. This doesn't let it. */
class Lit extends Uint8Array {
  override fill(): this {
    return this
  }
}

export const seesAll = (team: Team): boolean => team.visible instanceof Lit

export function seeAll(team: Team): void {
  if (seesAll(team)) return
  const lit = new Lit(team.visible.length)
  for (let tile = 0; tile < lit.length; tile++) lit[tile] = 1
  team.visible = lit
  // and it has been everywhere
  team.explored.fill(1)
}

/** Back to what its own things see. What it has been shown stays explored, as anything seen does. */
export function shut(world: World, team: Team): void {
  if (!seesAll(team)) return
  team.visible = new Uint8Array(team.visible.length)
  tickVision(world)
}

/** Sees everything while these steps are taken, and afterwards knows no more than it did. Nobody may be shown the match meanwhile. */
export function* seeAllFor(world: World, team: Team, run: () => Generator<void, void, void>): Generator<void, void, void> {
  const lit = seesAll(team)
  const { land, thorns } = team
  const explored = team.explored.slice()
  const found = team.found.slice()
  const remembered = new Map(team.remembered)
  seeAll(team)
  tickVision(world)
  try {
    yield* run()
  } finally {
    if (!lit) {
      Object.assign(team, { visible: new Uint8Array(team.visible.length), explored, found, land, thorns, remembered, map: mapWith(world.map, team.id, land, thorns) })
      refreshGround(world, team)
      tickVision(world)
    }
  }
}

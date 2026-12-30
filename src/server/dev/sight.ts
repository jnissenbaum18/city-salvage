// Seeing the whole map: the Team's own record of what's in sight, with every tile lit and no way to darken one.
// Everything that asks what a Team can see asks that record, so nothing else has to know.

import { tickVision } from '../../sim/systems/vision.ts'
import type { Team, World } from '../../sim/world.ts'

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

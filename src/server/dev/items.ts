// What a Champion is given to carry in dev mode. It's all here, so that a new kind of item only changes this file,
// its two acts in dev-messages.ts, and client/dev-items.ts.

import { GEAR, SHOP, SUGGESTED, type GearId } from '../../sim/content/gear.ts'
import { countHeld, rulesFor, wholePrice } from '../../sim/shared/shop.ts'
import { giveGear } from '../../sim/systems/shop.ts'
import { refreshHealth } from '../../sim/systems/stats.ts'
import type { Player, World } from '../../sim/world.ts'

/** Selling it gives what it would have, had they bought all of it. */
const paidFor = (gear: GearId): number => wholePrice([], gear).gold

/** Gives one, in place of the last when there's no room. With as many as they may have, it's taken away instead. */
export function toggleGear(world: World, player: Player, gear: GearId): string | null {
  if (countHeld(player.gear, gear) >= rulesFor(gear).most) {
    player.gear = player.gear.filter((held) => held.gear !== gear)
    refreshHealth(world)
    return null
  }
  const holds = SHOP.holds - player.relics
  if (player.gear.length >= holds) player.gear = player.gear.slice(0, Math.max(0, holds - 1))
  return giveGear(world, player, gear, paidFor(gear))
}

/** Takes away the one in this place, or all of them, a strong Relic too. */
export function dropGear(world: World, player: Player, at: number | null): void {
  if (at === null) {
    player.relics = 0
    player.kept = []
  }
  player.gear = at === null ? [] : player.gear.filter((_, i) => i !== at)
  refreshHealth(world)
}

/** What someone has late on: the best for their hero, and what the next is made of. */
export function lateItems(world: World, player: Player): void {
  dropGear(world, player, null)
  const [best, next] = SUGGESTED[player.hero]
  for (const gear of player.place === 0 ? [best!, ...GEAR[next!].from] : GEAR[best!].from) giveGear(world, player, gear, paidFor(gear))
}

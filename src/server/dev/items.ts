// What a Champion is given to carry in dev mode. It's all here, so that a new kind of item only changes this file,
// its two acts in dev-messages.ts, and client/dev-items.ts.

import { RELIC_IDS, RELICS, type RelicId } from '../../sim/content/relics.ts'
import { TUNING } from '../../sim/content/tuning.ts'
import { GEAR, gearPrice } from '../../sim/shared/prices.ts'
import { giveRelic } from '../../sim/systems/shop.ts'
import { refreshHealth } from '../../sim/systems/stats.ts'
import type { Player, World } from '../../sim/world.ts'

/** One they have is taken away. Null is as many as they can hold, or none if they're full. */
export function toggleRelic(world: World, player: Player, id: RelicId | null): string | null {
  let why: string | null = null
  if (id === null) {
    if (player.relics.length >= Math.min(TUNING.shop.holds, RELIC_IDS.length)) player.relics = []
    else for (const it of RELIC_IDS) giveRelic(world, player, it, RELICS[it].gold)
  } else if (player.relics.some((held) => held.relic === id)) player.relics = player.relics.filter((held) => held.relic !== id)
  else why = giveRelic(world, player, id, RELICS[id].gold)
  refreshHealth(world)
  return why
}

/** Weapon and armor both, as far as they go. */
export function setGear(world: World, player: Player, level: number): void {
  for (const gear of GEAR) {
    player.gear[gear] = 0
    while (player.gear[gear] < level && gearPrice(gear, player.gear[gear])) player.gear[gear]++
  }
  refreshHealth(world)
}

/** What someone has late on. */
export function lateItems(world: World, player: Player): void {
  setGear(world, player, 3)
  player.relics = []
  const some: readonly RelicId[] = player.place === 0 ? ['whetstone', 'bracers', 'heartwood', 'flask'] : ['boots', 'heartwood']
  for (const id of some) giveRelic(world, player, id, RELICS[id].gold)
  refreshHealth(world)
}

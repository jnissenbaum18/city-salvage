// Buying, combining and selling Gear at the Core, and holding it.

import type { GearId } from '../content/gear.ts'
import { dealFor, nearShop, whyNotGear, whyNotHold, whyNotSell, worthOf, type Shopper } from '../shared/shop.ts'
import { championOf, type Player, type World } from '../world.ts'
import { pay } from './economy.ts'
import { isBuilt, refreshHealth } from './stats.ts'

function shopperOf(world: World, player: Player): Shopper {
  const { core, goods, relics } = world.teams[player.team]
  let forge = false
  for (const thing of world.entities.values())
    if (thing.shape === 'building' && thing.kind === 'forge' && thing.team === player.team && isBuilt(thing)) forge = true
  const near = nearShop(championOf(world, player.id), world.entities.get(core) ?? null)
  return { near, forge, gold: player.gold, goods, held: player.gear, relics: player.relics, opened: relics > 0 }
}

function grown(world: World, player: Player): void {
  const champion = championOf(world, player.id)
  if (champion) refreshHealth(world, [champion])
}

/** However it comes by one: bought, found, or given to try it out. `paid` is what selling it gives half of. */
export function giveGear(world: World, player: Player, gear: GearId, paid = 0): string | null {
  const why = whyNotHold(player.gear, gear, player.relics)
  if (why) return why
  player.gear.push({ gear, paid })
  grown(world, player)
  return null
}

/** With the parts it holds, and whatever part is missing bought along with it. */
export function buyGear(world: World, player: Player, gear: GearId): string | null {
  const shopper = shopperOf(world, player)
  const why = whyNotGear(shopper, gear)
  if (why) return why
  const { price, uses } = dealFor(player.gear, gear, shopper.opened)
  const before = uses.reduce((sum, at) => sum + player.gear[at]!.paid, 0)
  pay(world, player, price)
  player.gear = player.gear.filter((_, at) => !uses.includes(at))
  return giveGear(world, player, gear, before + price.gold)
}

export function sellGear(world: World, player: Player, gear: GearId): string | null {
  const held = player.gear.find((it) => it.gear === gear)
  if (!held) return null
  const why = whyNotSell(shopperOf(world, player))
  if (why) return why
  player.gear.splice(player.gear.indexOf(held), 1)
  player.gold += worthOf(held)
  grown(world, player)
  return null
}

// Buying and selling at the Core, and holding what was bought.

import { RELICS, type RelicId } from '../content/relics.ts'
import { gearPrice, type GearKind } from '../shared/prices.ts'
import { nearShop, relicPrice, whyNotGear, whyNotHold, whyNotRelic, whyNotSell, worthOf, type Shopper } from '../shared/shop.ts'
import { championOf, type Player, type World } from '../world.ts'
import { pay } from './economy.ts'
import { isBuilt, refreshHealth } from './stats.ts'

function shopperOf(world: World, player: Player): Shopper {
  const { core, goods } = world.teams[player.team]
  let forge = false
  for (const thing of world.entities.values())
    if (thing.shape === 'building' && thing.kind === 'forge' && thing.team === player.team && isBuilt(thing)) forge = true
  const near = nearShop(championOf(world, player.id), world.entities.get(core) ?? null)
  return { near, forge, gold: player.gold, goods, gear: player.gear, relics: player.relics }
}

function grown(world: World, player: Player): void {
  const champion = championOf(world, player.id)
  if (champion) refreshHealth(world, [champion])
}

export function buyGear(world: World, player: Player, gear: GearKind): string | null {
  const why = whyNotGear(shopperOf(world, player), gear)
  if (why) return why
  pay(world, player, gearPrice(gear, player.gear[gear])!)
  player.gear[gear]++
  grown(world, player)
  return null
}

/** However it comes by one: bought, or found. `paid` is what selling it gives half of. */
export function giveRelic(world: World, player: Player, relic: RelicId, paid: number): string | null {
  const why = whyNotHold(player.relics, relic)
  if (why) return why
  player.relics.push({ relic, paid })
  grown(world, player)
  return null
}

export function buyRelic(world: World, player: Player, relic: RelicId): string | null {
  const why = whyNotRelic(shopperOf(world, player), relic)
  if (why) return why
  pay(world, player, relicPrice(relic))
  return giveRelic(world, player, relic, RELICS[relic].gold)
}

export function sellRelic(world: World, player: Player, relic: RelicId): string | null {
  const held = player.relics.find((it) => it.relic === relic)
  if (!held) return null
  const why = whyNotSell(shopperOf(world, player))
  if (why) return why
  player.relics.splice(player.relics.indexOf(held), 1)
  player.gold += worthOf(held)
  grown(world, player)
  return null
}

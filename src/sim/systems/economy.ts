// Gold, talents, gifts, and training.

import { TICK, type EntityId, type PlayerId, type Point } from '../basics.ts'
import { abilitiesFor } from '../content/heroes.ts'
import { GOODS } from '../content/items.ts'
import { bodyOf, TRAINABLE, type BodyKind } from '../content/kinds.ts'
import { talentOf, type TalentId } from '../content/talents.ts'
import { TUNING } from '../content/tuning.ts'
import { standingSpot } from '../map/paths.ts'
import { gearPrice, priceOf, whyShort, type GearKind, type Price } from '../shared/prices.ts'
import { whyNotBuy, whyUntrainable } from '../shared/talents.ts'
import { addBody, fromCore, type Building, type Player, type World } from '../world.ts'
import { snap } from './geometry.ts'
import { tellPlayer } from './notices.ts'
import { rewardMined } from './rewards.ts'
import { isBuilt, picked, populationRoom, populationUsed, refreshHealth, roomFor } from './stats.ts'

const ALMOST = 1e-9

export function pay(world: World, player: Player, price: Price): void {
  player.gold -= price.gold
  const { goods } = world.teams[player.team]
  for (const good of GOODS) goods[good] -= price[good]
}

export function refund(world: World, player: Player, price: Price, share = 1): void {
  player.gold += price.gold * share
  const team = world.teams[player.team]
  const room = roomFor(world, team)
  for (const good of GOODS) team.goods[good] = Math.max(team.goods[good], Math.min(room, team.goods[good] + price[good] * share))
}

/** Null if it's paid, or why it can't be. */
export function tryPay(world: World, player: Player, price: Price): string | null {
  const short = whyShort(player.gold, world.teams[player.team].goods, price)
  if (short) return short
  pay(world, player, price)
  return null
}

export function tickEconomy(world: World): void {
  for (const player of world.players.values()) player.gold += TUNING.income.passive * player.income * TICK
  const { seconds } = TUNING.income.mine
  for (const thing of world.entities.values()) {
    if (thing.shape !== 'building' || !isBuilt(thing) || thing.owner === null) continue
    if (thing.kind === 'goldMine') {
      thing.work = (thing.work ?? 0) + TICK
      if (thing.work < seconds - ALMOST) continue
      thing.work -= seconds
      rewardMined(world, thing.owner)
    } else if (thing.kind === 'barracks') {
      tickBarracks(world, thing, world.players.get(thing.owner)!)
    }
  }
}

function tickBarracks(world: World, barracks: Building, player: Player): void {
  const rules = TUNING.training
  if (player.picks.includes('levies')) {
    barracks.levyIn += TICK
    if (barracks.levyIn >= rules.levySeconds - ALMOST && populationUsed(world, player) + 1 <= populationRoom(world, player)) {
      barracks.levyIn = 0
      comeOut(world, barracks, player, 'grunt')
    }
  }
  const atOnce = player.picks.includes('massTraining') ? 2 : 1
  const haste = (picked(world, barracks, 'drill') ? rules.drill : 1) * (barracks.overclockUntil > world.tick ? TUNING.growth.overclock.works : 1)
  for (let i = 0; i < Math.min(atOnce, barracks.jobs.length); i++) {
    const job = barracks.jobs[i]!
    job.left -= TICK * haste
    if (job.left > ALMOST) continue
    barracks.jobs.splice(i--, 1)
    comeOut(world, barracks, player, job.kind)
  }
}

/** A new Unit, on the side toward where it's going. */
function comeOut(world: World, barracks: Building, player: Player, kind: BodyKind): void {
  const { forward, footing, core } = world.teams[player.team]
  const rally = barracks.rally ?? player.rally
  const away = Math.hypot(rally.x - barracks.x, rally.y - barracks.y)
  const out = TUNING.training.exit
  const wanted = away > 1
    ? { x: barracks.x + ((rally.x - barracks.x) / away) * out, y: barracks.y + ((rally.y - barracks.y) / away) * out }
    : { x: barracks.x + out * forward, y: barracks.y }
  snap(world.map, wanted)
  const { radius, role } = bodyOf(kind)
  const unit = addBody(world, kind, player.team, player.id, standingSpot(footing, wanted, radius, world.entities.get(core)!))
  if (role === 'army') {
    // in rows round the Rally point, so that they don't all want one spot
    const n = player.stats.trained
    const to = {
      x: rally.x + ((n % 3) - 1) * TUNING.formation * forward,
      y: rally.y + ((Math.floor(n / 3) % 3) - 1) * TUNING.formation * forward,
    }
    snap(world.map, to)
    unit.task = { do: 'attackMove', to: standingSpot(world.teams[player.team].ground, to, radius, unit) }
  }
  player.stats.trained++
}

export function train(world: World, player: Player, kind: BodyKind, at: EntityId | undefined): string | null {
  if (!TRAINABLE.includes(kind)) return "That can't be trained"
  const { time = 0, population = 0, name } = bodyOf(kind)
  const locked = whyUntrainable(player.picks, kind)
  if (locked) return locked
  const mine: Building[] = []
  for (const thing of world.entities.values())
    if (thing.shape === 'building' && thing.kind === 'barracks' && thing.owner === player.id && isBuilt(thing)) mine.push(thing)
  if (mine.length === 0) return 'You need a finished Barracks first'
  const barracks = mine.find((it) => it.id === at) ?? mine.reduce((best, it) => (it.jobs.length < best.jobs.length ? it : best))
  if (barracks.jobs.length >= TUNING.training.queue) return 'That Barracks has as much as it can take'
  if (populationUsed(world, player) + population > populationRoom(world, player)) return `No room for a ${name}: build a House, or raise your Team level`
  const price = priceOf(player.picks, kind)
  const short = tryPay(world, player, price)
  if (short) return short
  barracks.jobs.push({ kind, left: time, spent: price })
  return null
}

export function untrain(world: World, player: Player, from: EntityId, index: number): string | null {
  const barracks = world.entities.get(from)
  if (barracks?.shape !== 'building' || barracks.owner !== player.id || !barracks.jobs[index]) return null
  const [job] = barracks.jobs.splice(index, 1)
  refund(world, player, job!.spent)
  return null
}

export function setRally(world: World, player: Player, to: Point, at: EntityId | undefined): string | null {
  if (at === undefined) {
    player.rally = { ...to }
    for (const thing of world.entities.values())
      if (thing.shape === 'building' && thing.owner === player.id) thing.rally = null
    return null
  }
  const barracks = world.entities.get(at)
  if (barracks?.shape === 'building' && barracks.kind === 'barracks' && barracks.owner === player.id) barracks.rally = { ...to }
  return null
}

export function buyTalent(world: World, player: Player, id: TalentId): string | null {
  const why = whyNotBuy(player.hero, player.picks, player.points, id)
  if (why) return why
  player.points -= talentOf(id).points
  player.picks.push(id)
  if (world.test === 'off') player.abilities = abilitiesFor(player.hero, player.picks)
  refreshHealth(world, [...world.entities.values()].filter((thing) => thing.owner === player.id))
  const rules = TUNING.training
  const builders = id === 'bigCrew' ? rules.bigCrew : id === 'thrifty' ? rules.thrifty : id === 'masterBuilder' ? rules.masterBuilder : 0
  const team = world.teams[player.team]
  for (let i = 0; i < builders; i++) {
    const wanted = fromCore(world, player.team, TUNING.spawnBuilders.ahead, TUNING.spawnBuilders.aside + i * TUNING.formation)
    addBody(world, 'builder', player.team, player.id, standingSpot(team.footing, wanted, bodyOf('builder').radius, world.entities.get(team.core)!))
  }
  return null
}

export function buyGear(world: World, player: Player, gear: GearKind): string | null {
  const level = player.gear[gear]
  const price = gearPrice(gear, level)
  if (!price) return 'Already the best there is'
  if (level >= TUNING.gear.withoutForge) {
    let forge = false
    for (const thing of world.entities.values())
      if (thing.shape === 'building' && thing.kind === 'forge' && thing.team === player.team && isBuilt(thing)) forge = true
    if (!forge) return 'Better Gear needs a Forge, an Engineer building'
  }
  const short = tryPay(world, player, price)
  if (short) return short
  player.gear[gear]++
  refreshHealth(world, [...world.entities.values()].filter((thing) => thing.id === player.champion))
  return null
}

export function gift(world: World, from: Player, to: PlayerId, gold: number): string | null {
  const other = world.players.get(to)
  if (!other || other === from || other.team !== from.team) return null
  if (from.gold < gold) return `You don't have ${gold} gold`
  const got = gold * (1 - TUNING.income.giftTax) // not rounded, or small gifts escape the tax
  from.gold -= gold
  other.gold += got
  tellPlayer(world, to, `${from.name} gave you ${Number(got.toFixed(1))} gold`, false)
  tellPlayer(world, from.id, `${other.name} got ${Number(got.toFixed(1))} gold. The rest went to tax`, false)
  return null
}

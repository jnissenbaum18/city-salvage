// Gold, talents, gifts, and training.

import { TICK, type EntityId, type PlayerId, type Point } from '../basics.ts'
import { abilitiesFor } from '../content/heroes.ts'
import { GOODS } from '../content/items.ts'
import { bodyOf, buildingOf, TRAINABLE, type BodyKind } from '../content/kinds.ts'
import { talentOf, type TalentId } from '../content/talents.ts'
import { TUNING } from '../content/tuning.ts'
import { standingSpot } from '../map/paths.ts'
import { trainingPrice, whyShort, type Price } from '../shared/prices.ts'
import { needsRoom, trainsAt } from '../shared/roles.ts'
import { whyNotBuy, whyUntrainable } from '../shared/talents.ts'
import { addBody, addBuilders, type Building, type Entity, type Player, type World } from '../world.ts'
import { joinArmy } from './formations.ts'
import { snap } from './geometry.ts'
import { buildersOf } from './hands.ts'
import { tellPlayer } from './notices.ts'
import { rewardMined } from './rewards.ts'
import { inTraining, isBuilt, populationRoom, populationUsed, refreshHealth, roomFor, speedOfJob, trainerAt } from './stats.ts'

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
    if (thing.shape !== 'building' || !isBuilt(thing)) continue
    if (thing.kind === 'goldMine' && thing.owner !== null) {
      thing.work = (thing.work ?? 0) + TICK
      if (thing.work < seconds - ALMOST) continue
      thing.work -= seconds
      rewardMined(world, thing.owner)
    } else if (buildingOf(thing.kind).trains) {
      tickLevies(world, thing)
      tickTraining(world, thing)
    }
  }
}

/** For whoever trains in a Barracks. In a Core that's everyone, so nobody. */
function tickLevies(world: World, barracks: Building): void {
  const player = trainerAt(world, barracks)
  if (!player?.picks.includes('levies')) return
  barracks.levyIn += TICK
  if (barracks.levyIn < TUNING.training.levySeconds - ALMOST || populationUsed(world, player) + 1 > populationRoom(world, player)) return
  barracks.levyIn = 0
  comeOut(world, barracks, player, 'grunt')
}

function tickTraining(world: World, building: Building): void {
  if (building.jobs.length === 0) return
  for (const job of inTraining(world, building)) {
    job.left -= TICK * speedOfJob(world, building, job)
    if (job.left > ALMOST) continue
    building.jobs.splice(building.jobs.indexOf(job), 1)
    comeOut(world, building, world.players.get(job.by)!, job.kind)
  }
}

/** A new Unit, on the side toward where it's going: the building's own Rally point, or else its Player's. */
function comeOut(world: World, from: Building, player: Player, kind: BodyKind): void {
  const { forward, footing, core } = world.teams[player.team]
  const rally = from.rally ?? player.rally
  const [dx, dy] = [rally.x - from.x, rally.y - from.y]
  const furthest = Math.max(Math.abs(dx), Math.abs(dy))
  // buildings are square, so this is the same way outside each of their sides and corners
  const out = (buildingOf(from.kind).size * world.map.tile) / 2 + TUNING.training.exit
  const wanted = furthest > 1
    ? { x: from.x + (dx / furthest) * out, y: from.y + (dy / furthest) * out }
    : { x: from.x + out * forward, y: from.y }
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
    joinArmy(world, unit)
    unit.task = { do: 'attackMove', to: standingSpot(world.teams[player.team].ground, to, radius, unit) }
  }
  player.stats.trained++
}

/** Whether it's finished, trains, and is theirs to train at. */
function trainsFor(player: Player, thing: Entity): thing is Building {
  return thing.shape === 'building' && buildingOf(thing.kind).trains !== undefined && isBuilt(thing) && trainsAt(player, thing)
}

/** How many have to come out of there before one of this kind begins. */
function aheadOf(world: World, building: Building, kind: BodyKind): number {
  if (buildingOf(building.kind).trains === 'eachKind') return building.jobs.filter((job) => job.kind === kind).length
  return Math.max(0, building.jobs.length + 1 - (trainerAt(world, building)?.picks.includes('massTraining') ? 2 : 1))
}

/** Alive, or on their way out of the Core. */
function buildersLeft(world: World, player: Player): number {
  const jobs = [...world.entities.values()].flatMap((thing) => (thing.shape === 'building' ? thing.jobs : []))
  return buildersOf(world, player).length + jobs.filter((job) => job.by === player.id && bodyOf(job.kind).role === 'builder').length
}

export function train(world: World, player: Player, kind: BodyKind, at: EntityId | undefined): string | null {
  if (!TRAINABLE.includes(kind)) return "That can't be trained"
  const { time = 0, population = 0, name } = bodyOf(kind)
  const locked = whyUntrainable(player.picks, kind, player.role)
  if (locked) return locked
  const places = [...world.entities.values()].filter((thing) => trainsFor(player, thing))
  // a Barracks is theirs alone, so if it's even the Core is left for the rest of the Team
  const order = (it: Building): number[] => [aheadOf(world, it, kind), it.owner === null ? 1 : 0, it.jobs.length]
  const sooner = (a: Building, b: Building): number => {
    const [mine, other] = [order(a), order(b)]
    return mine.map((value, i) => value - other[i]!).find((gap) => gap !== 0) ?? 0
  }
  const building = places.find((it) => it.id === at) ?? places.sort(sooner)[0]
  if (!building) return 'You have nowhere to train'
  const { queue } = TUNING.training
  if (building.jobs.filter((job) => job.by === player.id).length >= queue) return `You already have ${queue} waiting there`
  // with Roles the room is the army's, and an Engineer's Builders need none
  if (needsRoom(player.role, kind) && populationUsed(world, player) + population > populationRoom(world, player)) return `No room for a ${name}: build a House, or raise your Team level`
  const price = trainingPrice(player.role, player.picks, kind, player.upgrades, buildersLeft(world, player))
  const short = tryPay(world, player, price)
  if (short) return short
  building.jobs.push({ id: ++building.ordered, kind, by: player.id, left: time, spent: price })
  return null
}

/** Whoever ordered it cancels it and is paid back, whoever's building it is. */
export function untrain(world: World, player: Player, from: EntityId, id: number): string | null {
  const building = world.entities.get(from)
  if (building?.shape !== 'building') return null
  const index = building.jobs.findIndex((job) => job.id === id && job.by === player.id)
  if (index < 0) return null
  const [job] = building.jobs.splice(index, 1)
  refund(world, player, job!.spent)
  return null
}

export function setRally(world: World, player: Player, to: Point, at: EntityId | undefined): string | null {
  if (at === undefined) {
    player.rally = { ...to }
    for (const thing of world.entities.values())
      if (thing.shape === 'building' && trainerAt(world, thing) === player) thing.rally = null
    return null
  }
  const barracks = world.entities.get(at)
  if (barracks?.shape === 'building' && barracks.kind === 'barracks' && trainerAt(world, barracks) === player) barracks.rally = { ...to }
  return null
}

export function buyTalent(world: World, player: Player, id: TalentId): string | null {
  const why = whyNotBuy(player.hero, player.picks, player.points, id, player.role)
  if (why) return why
  player.points -= talentOf(id).points
  player.picks.push(id)
  if (world.test === 'off') player.abilities = abilitiesFor(player.hero, player.picks, player.role)
  refreshHealth(world, [...world.entities.values()].filter((thing) => thing.owner === player.id))
  const rules = TUNING.training
  const builders = id === 'bigCrew' ? rules.bigCrew : id === 'thrifty' ? rules.thrifty : id === 'masterBuilder' ? rules.masterBuilder : 0
  addBuilders(world, player, builders)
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

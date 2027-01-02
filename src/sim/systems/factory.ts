// Belts and the buildings they feed. An item is a type and a place, and moving it never pays.

import { distance, TICK, TICKS_PER_SECOND } from '../basics.ts'
import { FUELS, isGood, ITEMS, type Item } from '../content/items.ts'
import { buildingOf, takesItem, type Recipe } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import { DIRS, hasTile, indexOf, onGrid, opposite, portsOf, sameTile, stepFrom, type Dir, type Tile } from '../shared/tiles.ts'
import { championOf, footprint, type Body, type Building, type World } from '../world.ts'
import { takeLying } from './inventory.ts'
import { rewardMade } from './rewards.ts'
import { isBuilt, picked, roomFor } from './stats.ts'

const ALMOST = 1e-9

export function buildingOn(world: World, tile: Tile): Building | null {
  return onGrid(world.map, tile) ? world.standing[indexOf(world.map, tile)]! : null
}

/** How much faster it runs for good, which Belts do as well. */
const haste = (world: World, building: Building): number => (picked(world, building, 'fastWorks') ? TUNING.factory.fastWorks : 1)

/** How much faster a machine runs for what's near it now: an Overclock, or a Tinker who is a Foreman. */
function pressed(world: World, building: Building, foremen: readonly Body[]): number {
  const { overclock, foreman } = TUNING.growth
  let times = building.overclockUntil > world.tick ? overclock.works : 1
  if (foremen.some((it) => it.team === building.team && distance(it, building) < foreman.radius)) times *= foreman.times
  return times
}

/** Ticks an item takes to cross a Belt. */
export const crossingTicks = (times: number): number => TICKS_PER_SECOND / (TUNING.factory.beltTilesPerSecond * times)

export function tickFactory(world: World): void {
  const foremen = [...world.players.values()].filter((player) => player.picks.includes('foreman')).flatMap((player) => championOf(world, player.id) ?? [])
  for (const building of world.entities.values()) {
    if (building.shape !== 'building' || !isBuilt(building)) continue
    if (building.kind === 'belt') tickBelt(world, building)
    else if (building.kind === 'splitter') tickSplitter(world, building)
    else if (building.kind === 'underpass') tickUnderpass(world, building)
    const { makes } = buildingOf(building.kind)
    if (makes) tickMaker(world, building, makes, haste(world, building) * pressed(world, building, foremen))
  }
}

function tickBelt(world: World, belt: Building): void {
  const here = footprint(world.map, belt)
  if (!belt.carried) {
    if (world.lying.size === 0) return
    const item = takeLying(world, indexOf(world.map, here))
    if (item) belt.carried = { item, since: world.tick, dir: belt.dir, from: null }
    return
  }
  if (world.tick - belt.carried.since < crossingTicks(haste(world, belt)) - ALMOST) return
  const next = buildingOn(world, stepFrom(here, belt.dir))
  if (next && receive(world, next, belt.carried.item, belt, here)) belt.carried = null
}

function tickSplitter(world: World, splitter: Building): void {
  const { carried } = splitter
  if (!carried) return
  const { quickPieces } = TUNING.factory
  if (world.tick - carried.since < crossingTicks(haste(world, splitter) * quickPieces) - ALMOST) return
  const here = footprint(world.map, splitter)
  // round as its Team faces, so that both Teams' Splitters share alike
  const facing = world.teams[splitter.team].forward > 0 ? 0 : 2
  for (const way of DIRS) {
    const turn = (way + splitter.turn) % 4
    const next = buildingOn(world, stepFrom(here, ((turn + facing) % 4) as Dir))
    if (!next || next.id === carried.from || !receive(world, next, carried.item, splitter, here)) continue
    splitter.carried = null
    splitter.turn = turn + 1
    return
  }
}

function tickUnderpass(world: World, underpass: Building): void {
  const here = footprint(world.map, underpass)
  const crossing = crossingTicks(haste(world, underpass) * TUNING.factory.quickPieces)
  underpass.lanes.forEach((carried, lane) => {
    if (!carried || world.tick - carried.since < crossing - ALMOST) return
    const next = buildingOn(world, stepFrom(here, carried.dir))
    if (next && receive(world, next, carried.item, underpass, here)) underpass.lanes[lane] = null
  })
}

/** The way something goes that comes into `to` from `from`. */
function headingInto(world: World, to: Building, from: Building): Dir | null {
  const here = footprint(world.map, to)
  const source = footprint(world.map, from)
  return DIRS.find((dir) => hasTile(source, stepFrom(here, opposite(dir)))) ?? null
}

/** Whether `to` took it. `from` is what handed it over, and `at` the tile it came off. */
export function receive(world: World, to: Building, item: Item, from: Building, at: Tile): boolean {
  if (to.team !== from.team || !isBuilt(to)) return false
  if (to.kind === 'belt') {
    if (to.carried) return false
    if (buildingOn(world, stepFrom(footprint(world.map, to), to.dir)) === from) return false // head on
    to.carried = { item, since: world.tick, dir: to.dir, from: from.id }
    return true
  }
  if (to.kind === 'splitter') {
    if (to.carried) return false
    to.carried = { item, since: world.tick, dir: to.dir, from: from.id }
    return true
  }
  if (to.kind === 'underpass') {
    // straight across, and each way has a lane of its own
    const dir = headingInto(world, to, from)
    if (dir === null || to.lanes[dir % 2]) return false
    to.lanes[dir % 2] = { item, since: world.tick, dir, from: from.id }
    return true
  }
  if (to.kind === 'core' || to.kind === 'miniCore') {
    if (!isGood(item)) return false
    const team = world.teams[to.team]
    if (team.goods[item] + 1 > roomFor(world, team) + ALMOST) return false
    team.goods[item]++
    return true
  }
  const { takes } = buildingOf(to.kind)
  if (!takes || !takesItem(to.kind, item) || (to.stock[item] ?? 0) >= takes.each) return false
  if (!portsOf(to.kind, footprint(world.map, to), to.dir).in.some((port) => sameTile(port, at))) return false
  to.stock[item] = (to.stock[item] ?? 0) + 1
  return true
}

function tickMaker(world: World, building: Building, recipe: Recipe, times: number): void {
  if (building.ready > 0) {
    const port = portsOf(building.kind, footprint(world.map, building), building.dir).out!
    const next = buildingOn(world, port)
    if (next && buildingOf(next.kind).flat && receive(world, next, recipe.item, building, port)) building.ready--
  }
  if (building.work === null) {
    if (building.ready + recipe.amount > recipe.holds) return // backed up, so it stops earning
    const lights = recipe.burns !== undefined && building.fuel === 0
    // a fuel that's an ingredient as well only burns if there's one to spare
    const fuel = lights ? FUELS.find(({ item }) => (building.stock[item] ?? 0) > (recipe.from[item] ?? 0)) : undefined
    if (lights && !fuel) return
    const needed = (item: Item): number => (recipe.from[item] ?? 0) + (fuel?.item === item ? 1 : 0)
    if (ITEMS.some((item) => (building.stock[item] ?? 0) < needed(item))) return
    for (const item of ITEMS) {
      const used = needed(item)
      if (used) building.stock[item] = building.stock[item]! - used
    }
    if (recipe.burns !== undefined) building.fuel = (fuel ? recipe.burns * fuel.worth : building.fuel) - 1
    building.work = 0
  }
  building.work += TICK * times
  if (building.work < recipe.seconds - ALMOST) return
  building.work = null
  building.ready += recipe.amount
  // the reward is for the item landing here, and only here
  if (building.owner !== null) rewardMade(world, building.owner, recipe.amount)
}

// Iron, coal and what they become. And rules that every recipe has to keep, whichever is added next.

import { GEAR_IDS } from '../src/sim/content/gear.ts'
import { GOODS, isGood, ITEMS, type Item } from '../src/sim/content/items.ts'
import { BODIES, BUILDING_KINDS, CARRIED, placedBy, BUILDINGS, buildingOf, kindOf, TRAINABLE, type BuildingKind } from '../src/sim/content/kinds.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { dealFor } from '../src/sim/shared/shop.ts'
import { layBelts, wayRound, type LineWorld } from '../src/sim/shared/routes.ts'
import { portsOf, type Tile } from '../src/sim/shared/tiles.ts'
import { itemsIn } from '../src/sim/systems/inventory.ts'
import { addBody } from '../src/sim/world.ts'
import { FACTORY_KEYS, BUILD_KEYS, GROUPS, MENU_KEYS, paceText, TRAIN_KEYS, WALL_KEY } from '../src/client/commands.ts'
import { MID, check, near, same, type Scenarios } from './harness.ts'
import { yard } from './yard.ts'

/** Made by hand, and set down from the inventory: scenarios/carried.ts. */
const byHand = ITEMS.filter((item) => placedBy(item) !== null)
const onBelts = ITEMS.filter((item) => !byHand.includes(item))
const makers = BUILDING_KINDS.filter((kind) => buildingOf(kind).makes)
const makerOf = (item: Item): BuildingKind | undefined => makers.find((kind) => buildingOf(kind).makes!.item === item)

/** What a machine needs for so many cycles, coal to burn included, in stock. */
function feed(stock: Partial<Record<Item, number>>, kind: BuildingKind, cycles: number): void {
  const { from, burns } = buildingOf(kind).makes!
  for (const item of ITEMS) if (from[item]) stock[item] = from[item]! * cycles
  if (burns) stock.coal = (stock.coal ?? 0) + Math.ceil(cycles / burns)
}

export const chains: Scenarios = {
  'every item on a Belt is made by one building, and goes somewhere': () => {
    same('by hand', byHand, ['wall'])
    for (const item of onBelts) {
      same(`${item} made by`, makers.filter((kind) => buildingOf(kind).makes!.item === item).length, 1)
      check(`${item} is used or stored`, isGood(item) || BUILDING_KINDS.some((kind) => buildingOf(kind).takes?.items.includes(item)))
    }
  },

  'every good is spent on something': () => {
    const gear = GEAR_IDS.map((id) => dealFor([], id).price)
    for (const good of GOODS)
      check(good, [...TRAINABLE, ...BUILDING_KINDS].some((kind) => kindOf(kind).cost?.[good]) || gear.some((price) => price[good]))
  },

  'no recipe leads back to its own ingredients, so nothing earns twice by going in a loop': () => {
    const needs = (item: Item, seen: Item[]): void => {
      check(`${item} isn't made from itself`, !seen.includes(item))
      const kind = makerOf(item)!
      for (const from of ITEMS) if (buildingOf(kind).makes!.from[from]) needs(from, [...seen, item])
    }
    for (const item of onBelts) needs(item, [])
  },

  'every machine takes what its recipe uses, has a Port for each, and room for a cycle': () => {
    for (const kind of makers) {
      const { makes, takes, size } = buildingOf(kind)
      const uses = ITEMS.filter((item) => makes!.from[item] || (item === 'coal' && makes!.burns))
      same(kind, [...(takes?.items ?? [])].sort(), [...uses].sort())
      const ports = portsOf(kind, { x: 10, y: 10 }, 0)
      same(`${kind}'s inputs`, ports.in.length, uses.length)
      for (const port of ports.in) check(`${kind}'s inputs are beside it`, port.y >= 10 && port.y < 10 + size)
      for (const item of uses) check(`${kind} has room`, takes!.each >= (makes!.from[item] ?? 0) + (item === 'coal' ? 1 : 0))
    }
  },

  'every machine makes what it says from what it says, for 5 XP an item': () => {
    for (const kind of makers) {
      const it = yard()
      const machine = it.stand(kind, it.spot(2, 1))
      const { amount, seconds, holds } = buildingOf(kind).makes!
      const cycles = Math.floor(holds / amount)
      feed(machine.stock, kind, cycles)
      it.run(seconds * cycles + 0.5)
      same(`${kind} made`, machine.ready, cycles * amount)
      if (buildingOf(kind).takes) same(`${kind} used it all`, Object.values(machine.stock).reduce((sum, n) => sum + n, 0), 0)
      near(`${kind}'s XP`, it.player().xp, cycles * amount * 5, 1e-6)
    }
  },

  'a machine that burns coal stops without it, and goes on when it comes': () => {
    const it = yard()
    const gearworks = it.stand('gearworks', it.spot(2, 1))
    gearworks.stock.iron = 2
    it.run(5)
    same('stopped', [gearworks.ready, gearworks.stock.iron], [0, 2])
    gearworks.stock.coal = 1
    it.run(2.2)
    same('one', gearworks.ready, 1)
  },

  'one coal lasts as many cycles as its recipe says': () => {
    const it = yard()
    const smelter = it.stand('smelter', it.spot(2, 1))
    smelter.stock = { ore: 6, coal: 1 }
    it.run(20)
    same('two, then out', [smelter.ready, smelter.stock.ore], [BUILDINGS.smelter.makes.burns, 4])
  },

  'logs burn too, half as long, at any input of a machine that works metal': () => {
    const it = yard()
    for (const kind of makers.filter((it) => buildingOf(it).makes!.burns)) {
      const machine = it.stand(kind, it.spot(2, 1))
      const { from, burns, seconds, amount } = buildingOf(kind).makes!
      const cycles = burns! / 2
      for (const item of ITEMS) if (from[item]) machine.stock[item] = from[item]! * (cycles + 1)
      machine.stock.wood = 1
      it.run(seconds * cycles + 0.5)
      same(`${kind} on one log`, [machine.ready, machine.stock.wood], [Math.min(cycles * amount, machine.ready), 0])
      it.run(seconds + 0.5)
      // what has coal in its recipe may go on with the spare one
      if (!from.coal) same(`${kind} then stops`, machine.ready, cycles * amount)
      it.ask({ type: 'remove', target: machine.id })
      it.player().inventory = {}
    }
    const smelter = it.stand('smelter', it.spot(2, 1))
    const belt = it.stand('belt', it.spot(1, 1))
    belt.carried = { item: 'wood', since: 0, dir: 0, from: null }
    it.run(1)
    same('by Belt', smelter.stock.wood, 1)
    const masonry = it.stand('masonry', it.spot(6, 1))
    it.stand('belt', it.spot(5, 1)).carried = { item: 'wood', since: 0, dir: 0, from: null }
    it.run(1)
    same('not where nothing burns', masonry.stock.wood, undefined)
  },

  'a log burns before a coal, so that none is taken from what is made of coal': () => {
    const it = yard()
    const steelworks = it.stand('steelworks', it.spot(2, 1))
    steelworks.stock = { iron: 1, coal: 1, wood: 1 }
    it.run(3.2)
    same('made with one coal', [steelworks.ready, steelworks.stock], [1, { iron: 0, coal: 0, wood: 0 }])
    steelworks.stock = { iron: 1, coal: 1 }
    steelworks.fuel = 0
    it.run(3.2)
    same('and the only coal is never burned', [steelworks.ready, steelworks.stock.coal], [1, 1])
  },

  'coal that is burning is spent: removing the machine gives back only the rest': () => {
    const it = yard()
    const smelter = it.stand('smelter', it.spot(2, 1))
    smelter.stock = { ore: 2, coal: 2 }
    it.run(0.5)
    same('inside', itemsIn(smelter), { ore: 2, coal: 1 })
  },

  'from ore and coal in the ground to iron in Mini-Core': () => {
    const it = yard()
    it.node('iron', it.spot(1, 0), 2, 2)
    it.node('coal', it.spot(1, 3), 2, 2)
    it.stand('ironMine', it.spot(1, 0))
    it.stand('coalPit', it.spot(1, 3))
    it.stand('belt', it.spot(3, 0))
    it.stand('belt', it.spot(4, 0), 1)
    it.stand('belt', it.spot(4, 1))
    it.stand('belt', it.spot(3, 3))
    it.stand('belt', it.spot(4, 3), 3)
    it.stand('belt', it.spot(4, 2))
    it.stand('smelter', it.spot(5, 1))
    it.stand('belt', it.spot(7, 1))
    it.stand('miniCore', it.spot(8, 1))
    it.run(60)
    check(`iron: ${it.world.teams[0].goods.iron}`, it.world.teams[0].goods.iron >= 15)
  },

  'each digger goes only on its own Node': () => {
    const it = yard()
    it.learn(0, 'bigCrew')
    it.player().gold = 1000
    it.node('iron', it.spot(1, 0), 2, 2)
    it.node('coal', it.spot(4, 0), 2, 2)
    const on = (kind: BuildingKind, first: Tile) => it.ask({ type: 'build', kind, first, dir: 0 })
    same('a Coal Pit on iron', on('coalPit', it.spot(1, 0)), ['A Coal Pit goes on coal'])
    same('an Iron Mine on coal', on('ironMine', it.spot(4, 0)), ['An Iron Mine goes on iron'])
    same('a House on iron', on('house', it.spot(1, 0)), ['Only an Iron Mine goes on iron'])
    same('an Iron Mine on iron', on('ironMine', it.spot(1, 0)), [])
    same('a Coal Pit on coal', on('coalPit', it.spot(4, 0)), [])
  },

  'the Steelworks talent unlocks the Armorer too': () => {
    const it = yard()
    it.learn(0, 'bigCrew')
    same('locked', it.ask({ type: 'build', kind: 'armorer', first: it.spot(1, 1), dir: 0 }), ['Needs the Steelworks talent (Tab)'])
  },

  'a Cannon Tower fires only while it holds shells, and they burst': () => {
    const it = yard()
    const tower = it.stand('cannonTower', it.spot(6, 1))
    const [a, b] = [0, 40].map((aside) => addBody(it.world, 'brute', 1, null, { x: tower.x + 150, y: tower.y + aside }))
    a!.readyAt = b!.readyAt = Infinity
    it.run(1)
    same('none', a!.health, a!.maxHealth)
    tower.stock.shell = 1
    it.run(3)
    check('both hurt', a!.health < a!.maxHealth && b!.health < b!.maxHealth)
    same('used', tower.stock.shell, 0)
  },

  'Giants, Outriders, Shieldbearers, Catapults and Trebuchets take made goods, and Grunts, Builders, Archers and Healers do not': () => {
    const made = ['iron', 'steel', 'weapons', 'plates', 'parts'] as const
    const takes = TRAINABLE.filter((kind) => made.some((good) => kindOf(kind).cost![good]))
    same('made goods', [...takes].sort(), ['catapult', 'giant', 'outrider', 'shieldbearer', 'trebuchet'])
    const it = yard()
    it.stand('miniCore', it.spot(1, 0))
    it.learn(0, 'outriders')
    it.world.teams[0].goods.weapons = 3
    it.player().gold = 500
    same('the first', it.ask({ type: 'train', kind: 'outrider' }), [])
    same('paid', it.world.teams[0].goods.weapons, 3 - BODIES.outrider.cost.weapons)
    same('then none', it.ask({ type: 'train', kind: 'outrider' }), ['Not enough weapons: 2 needed'])
  },

  'a Team starts with enough made goods for one of each better Unit': () => {
    for (const kind of TRAINABLE)
      for (const good of GOODS) check(`${kind}: ${good}`, (kindOf(kind).cost![good] ?? 0) <= TUNING.start.goods[good])
  },

  'everything that can be built is in a menu once, and its letter is its own there': () => {
    const listed = [...BUILD_KEYS, ...FACTORY_KEYS].map(({ kind }) => kind).sort()
    same('all', listed, BUILDING_KINDS.filter((kind) => buildingOf(kind).cost && !CARRIED.includes(kind)).sort())
    for (const keys of [BUILD_KEYS, FACTORY_KEYS, TRAIN_KEYS]) same('letters', new Set(keys.map(({ key }) => key)).size, keys.length)
    const always = [...BUILD_KEYS, ...FACTORY_KEYS].filter(({ only }) => !only).map(({ key }) => key)
    same('without a menu', new Set([...always, ...Object.keys(MENU_KEYS), WALL_KEY]).size, always.length + Object.keys(MENU_KEYS).length + 1)
    same('its pace in words', paceText('weaponsmith'), 'Every 2.6s. Burns a coal every 4, or a log every 2')
  },

  'every building is in one part of the bar, beside others of its menu': () => {
    for (const [menu, keys] of [['build', BUILD_KEYS], ['factory', FACTORY_KEYS]] as const) {
      const parts = Object.values(GROUPS).filter((group) => group.menu === menu)
      same(menu, parts.flatMap<string>(({ kinds }) => [...kinds]).sort(), keys.map(({ kind }) => kind).sort())
    }
  },

  'a line that is filled in turns once where an L will do': () => {
    const it = yard()
    const world: LineWorld = { map: it.world.map, team: 0, standingOn: () => null }
    const turns = (line: readonly Tile[]): number =>
      line.filter((tile, i) => i > 0 && i < line.length - 1 && (line[i + 1]!.x - tile.x !== tile.x - line[i - 1]!.x || line[i + 1]!.y - tile.y !== tile.y - line[i - 1]!.y)).length
    for (const [dx, dy] of [[6, 4], [-5, 7], [8, -3], [-4, -4]] as const) {
      const from = { x: MID.x, y: MID.y }
      const line = wayRound(world, from, { x: from.x + dx, y: from.y + dy })!
      same('the shortest', line.length, Math.abs(dx) + Math.abs(dy) + 1)
      same('one turn', turns(line), 1)
    }
    check('and a drag of its ends is laid', layBelts(world, [{ x: MID.x, y: MID.y }], null).length === 1)
  },

  'and it still finds the way round what is there': () => {
    const it = yard()
    const wall = new Set([-2, -1, 0, 1, 2].map((dy) => (MID.y + dy) * it.world.map.width + MID.x + 3))
    const world: LineWorld = { map: it.world.map, team: 0, standingOn: (tile) => (wall.has(tile) ? { kind: 'wall', team: 0, first: { x: MID.x + 3, y: MID.y }, dir: 0 } : null) }
    const line = wayRound(world, { x: MID.x, y: MID.y }, { x: MID.x + 6, y: MID.y })!
    check('round', line.length === 13 && line.every(({ x, y }) => !wall.has(y * it.world.map.width + x)))
    check('one tile at a time', line.every((tile, i) => i === 0 || Math.abs(tile.x - line[i - 1]!.x) + Math.abs(tile.y - line[i - 1]!.y) === 1))
  },
}

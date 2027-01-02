// What's made by hand, carried, and set down: Walls. And taking things out of the inventory one kind at a time.

import { ticks, type PlayerId } from '../src/sim/basics.ts'
import { countOf } from '../src/sim/content/items.ts'
import { CARRIED, buildingOf, placedBy, type Product } from '../src/sim/content/kinds.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import type { Tile } from '../src/sim/shared/tiles.ts'
import { canStand } from '../src/sim/map/terrain.ts'
import { addBody } from '../src/sim/world.ts'
import type { BuildingKind } from '../src/sim/content/kinds.ts'
import { contentsOf } from '../src/client/bags.ts'
import { createCamera } from '../src/client/camera.ts'
import { createControls } from '../src/client/controls.ts'
import { createMotion } from '../src/client/motion.ts'
import { createSelection } from '../src/client/selection.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import type { Order } from '../src/sim/orders.ts'
import { champion, check, MID, MIDDLE, near, person, put, same, type Scenarios } from './harness.ts'
import { BLUE, yard, type Yard } from './yard.ts'

const walls = (it: Yard): number => [...it.world.entities.values()].filter((e) => e.kind === 'wall').length
const row = (it: Yard, many: number, dy = 1): Tile[] => Array.from({ length: many }, (_, i) => ({ ...it.spot(1, dy), x: it.spot(1, dy).x + i }))
const lay = (it: Yard, many: number, dy = 1): string[] => it.ask({ type: 'line', kind: 'wall', path: row(it, many, dy), turn: null })
const make = (it: Yard, count: number): string[] => it.ask({ type: 'make', kind: 'wall', count })

export const carried: Scenarios = {
  'Walls are made of stone into the inventory, for no gold and no XP': () => {
    const it = yard()
    const { gold } = it.player()
    same('made', make(it, 5), [])
    same('carried', it.player().inventory, { wall: 5 })
    same('stone', it.world.teams[0].goods.stone, 40 - 5 * 2)
    near('no gold', it.player().gold, gold + TUNING.income.passive / 30, 1e-6)
    same('no XP', it.player().xp, 0)
  },

  'only beside your own Core or a Mini-Core': () => {
    const it = yard()
    put(champion(it.world, 0), MIDDLE)
    same('in the field', make(it, 1), ['Walls are made beside your Core or a Mini-Core'])
    it.stand('miniCore', { x: MID.x + 2, y: MID.y })
    same('by a Mini-Core', make(it, 1), [])
  },

  'as many as there is stone and room for': () => {
    const it = yard()
    it.world.teams[0].goods.stone = 5
    same('two', [make(it, 10), it.player().inventory.wall], [[], 2])
    same('then none', make(it, 1), ['Not enough stone: 2 needed'])
    it.world.teams[0].goods.stone = 150
    make(it, 20)
    same('full', countOf(it.player().inventory), TUNING.inventory.holds)
    same('no room', make(it, 1), ['Your Backpack is full'])
  },

  'they are set down by dragging, one for each tile, and go up by themselves': () => {
    const it = yard()
    make(it, 4)
    const { gold } = it.player()
    same('set down', lay(it, 3), [])
    same('left', it.player().inventory, { wall: 1 })
    near('for no gold', it.player().gold, gold + TUNING.income.passive / 30, 1e-6)
    put(champion(it.world, 0), { x: 300, y: 300 }) // nobody working on them
    it.run(1.2)
    same('standing', row(it, 3).map((tile) => it.at(tile)?.built), [1, 1, 1])
  },

  'with none carried there is nothing to set down, and a long drag lays what there is': () => {
    const it = yard()
    same('none', lay(it, 2), ['You carry no Walls. Make some in your Backpack (I)'])
    make(it, 2)
    same('two of five', [lay(it, 5), walls(it), it.player().inventory], [[], 2, {}])
  },

  'anywhere near your Champion, and nowhere else': () => {
    const it = yard()
    make(it, 3)
    const at = { x: MID.x + 1, y: MID.y }
    same('too far', it.ask({ type: 'line', kind: 'wall', path: [at], turn: null }), ['Too far from your Champion'])
    put(champion(it.world, 0), MIDDLE)
    it.match.tick() // sight
    same('far from any base', it.ask({ type: 'line', kind: 'wall', path: [at], turn: null }), [])
    check('there', it.at(at)?.kind === 'wall')
  },

  'a Wall taken up again is carried, and can be set down elsewhere': () => {
    const it = yard()
    make(it, 1)
    lay(it, 1)
    it.run(2)
    same('taken up', it.ask({ type: 'remove', target: it.at(it.spot(1, 1))!.id }), [])
    same('carried', it.player().inventory, { wall: 1 })
    same('again', lay(it, 1, 3), [])
  },

  'but not a damaged one, which would mend it, nor with no room, nor just after it was hit': () => {
    const it = yard()
    make(it, 1)
    lay(it, 1)
    it.run(2)
    const wall = it.at(it.spot(1, 1))!
    it.player().inventory = { rock: TUNING.inventory.holds }
    same('no room', it.ask({ type: 'remove', target: wall.id }), ['Your Backpack has no room for the Wall'])
    it.player().inventory = {}
    wall.health = wall.maxHealth / 2
    wall.hitAt = it.world.tick
    check('locked', it.ask({ type: 'remove', target: wall.id }).length === 1)
    it.world.tick += ticks(TUNING.building.hitLock)
    const { stone } = it.world.teams[0].goods
    same('gone', it.ask({ type: 'remove', target: wall.id }), [])
    same('nothing back', [it.player().inventory, it.world.teams[0].goods.stone, it.at(it.spot(1, 1))], [{}, stone, null])
  },

  'a broken Wall leaves no Wreckage to repair': () => {
    const it = yard()
    const wall = it.stand('wall', it.spot(1, 1))
    it.world.hits.push({ victim: wall.id, amount: 1e4, team: 1, player: null, by: it.world.teams[1].core, byKind: 'core' })
    it.match.tick()
    same('none', it.world.wrecks.size, 0)
  },

  'whoever a Wall goes up under is put beside it, not inside': () => {
    const it = yard()
    const tile = it.spot(2, 1)
    const foe = addBody(it.world, 'grunt', 1, 1 as PlayerId, { x: (tile.x + 0.5) * 40, y: (tile.y + 0.5) * 40 })
    foe.readyAt = foe.stunUntil = 1e6
    make(it, 3)
    lay(it, 3)
    it.run(1.5)
    check('outside', canStand(it.world.teams[1].footing, foe, 9))
  },

  'one kind of thing is handed in alone': () => {
    const it = yard()
    const refiner = it.stand('iron', it.spot(2, 1))
    it.player().inventory = { ore: 2, coal: 2, stone: 1 }
    it.ask({ type: 'trade', target: refiner.id, item: 'coal', count: 20, into: true })
    it.run(5)
    same('only coal', [it.player().inventory, refiner.stock], [{ ore: 2, stone: 1 }, { coal: 2 }])
  },

  'so many of one thing go in, at once if the Champion is beside it, and it carries on with what it was doing': () => {
    const it = yard()
    const refiner = it.stand('iron', it.spot(1, 1))
    put(champion(it.world, 0), { x: refiner.x + 80, y: refiner.y })
    it.player().inventory = { coal: 5 }
    it.ask({ type: 'move', to: { x: refiner.x + 90, y: refiner.y + 300 } })
    same('no complaint', it.ask({ type: 'trade', target: refiner.id, item: 'coal', count: 3, into: true }), [])
    same('three', [refiner.stock.coal, it.player().inventory], [3, { coal: 2 }])
    same('still walking', champion(it.world, 0).task.do, 'move')
  },

  'from further off it walks there first, and does all that was asked': () => {
    const it = yard()
    const refiner = it.stand('iron', it.spot(5, 1))
    refiner.ready = 2
    put(champion(it.world, 0), { x: refiner.x + 300, y: refiner.y })
    it.player().inventory = { ore: 2, coal: 2 }
    it.ask({ type: 'trade', target: refiner.id, item: 'ore', count: 20, into: true })
    it.ask({ type: 'trade', target: refiner.id, item: 'iron', count: 20, into: false })
    same('not yet', it.player().inventory, { ore: 2, coal: 2 })
    it.run(4)
    same('both', it.player().inventory, { coal: 2, iron: 2 })
    same('in', refiner.stock.ore, 2)
  },

  'what is made can be taken out, for no XP, and the machine goes on': () => {
    const it = yard()
    const collector = it.stand('rock', it.spot(1, 1))
    put(champion(it.world, 0), { x: collector.x + 80, y: collector.y })
    it.run(8)
    same('full', collector.ready, 3)
    const { xp } = it.player()
    it.ask({ type: 'trade', target: collector.id, item: 'rock', count: 2, into: false })
    same('taken', [collector.ready, it.player().inventory, it.player().xp], [1, { rock: 2 }, xp])
    it.run(2.2)
    same('another', collector.ready, 2)
  },

  'taking out over and over cannot farm XP past a full inventory': () => {
    const it = yard()
    const collector = it.stand('rock', it.spot(1, 1))
    put(champion(it.world, 0), { x: collector.x + 80, y: collector.y })
    for (let i = 0; i < 120; i++) {
      it.run(1)
      it.ask({ type: 'trade', target: collector.id, item: 'rock', count: 20, into: false })
    }
    same('full', it.player().inventory, { rock: TUNING.inventory.holds })
    check(`XP: ${it.player().xp}`, it.player().xp <= (TUNING.inventory.holds + 4) * 5 + 1e-6)
    same('told', it.ask({ type: 'trade', target: collector.id, item: 'rock', count: 1, into: false }), ['Your Backpack is full'])
  },

  "goods go in and out of the Team's store, and never more than there is room for": () => {
    const it = yard()
    const core = it.world.entities.get(it.world.teams[0].core)!
    const { goods } = it.world.teams[0]
    put(champion(it.world, 0), { x: core.x + 150, y: core.y })
    it.ask({ type: 'trade', target: core.id, item: 'planks', count: 10, into: false })
    same('out', [goods.planks, it.player().inventory], [30, { planks: 10 }])
    goods.planks = 145
    it.ask({ type: 'trade', target: core.id, item: 'planks', count: 20, into: true })
    same('in, to the brim', [goods.planks, it.player().inventory], [150, { planks: 5 }])
    same('full', it.ask({ type: 'trade', target: core.id, item: 'planks', count: 20, into: true }), ['The Core has no room for more planks'])
  },

  "a machine takes only what it uses, and anyone on the Team puts in and takes out": () => {
    const it = yard([person(0), person(0, 'Ada'), person(1)])
    const refiner = it.stand('iron', it.spot(1, 1))
    for (const id of [0, 1]) put(champion(it.world, id), { x: refiner.x + 80, y: refiner.y + id * 30 })
    it.player(1).inventory = { stone: 1, coal: 1 }
    const ask = (item: 'stone' | 'coal', into: boolean) => it.ask({ type: 'trade', target: refiner.id, item, count: 5, into }, 1)
    same('no use', ask('stone', true), ['The Refiner has no use for stone'])
    same('a teammate may help', [ask('coal', true), refiner.stock.coal], [[], 1])
    same('and take', [ask('coal', false), refiner.stock.coal, it.player(1).inventory], [[], 0, { stone: 1, coal: 1 }])
    refiner.ready = 2
    it.ask({ type: 'trade', target: refiner.id, item: 'iron', count: 5, into: false }, 1)
    same('what it made too', [refiner.ready, it.player(1).inventory], [0, { stone: 1, coal: 1, iron: 2 }])
  },

  "nothing goes into or out of the other Team's buildings": () => {
    const it = yard()
    const refiner = it.stand('iron', { x: MID.x, y: MID.y }, 0, 1)
    refiner.stock.ore = 3
    put(champion(it.world, 0), { x: refiner.x + 80, y: refiner.y })
    champion(it.world, 0).readyAt = Infinity
    it.player().inventory = { coal: 1 }
    it.ask({ type: 'trade', target: refiner.id, item: 'ore', count: 3, into: false })
    it.ask({ type: 'trade', target: refiner.id, item: 'coal', count: 1, into: true })
    same('as it was', [refiner.stock, it.player().inventory], [{ ore: 3 }, { coal: 1 }])
  },

  'an open building shows a place for what it uses, what it burns and what it makes': () => {
    const it = yard()
    const shown = (kind: BuildingKind | Product) => {
      const { id } = it.stand(kind, it.spot(1, 1))
      const view = it.match.view(BLUE)
      const parts = contentsOf(view.entities.find((e) => e.id === id)!, view).map(({ title, slots }) => [title, slots.map(({ item }) => item)])
      it.ask({ type: 'remove', target: id })
      return parts
    }
    same('iron', shown('iron'), [['In', ['ore']], ['Fuel', ['wood', 'coal']], ['Out', ['iron']]])
    same('steel', shown('steel'), [['In', ['coal', 'iron']], ['Fuel', ['wood']], ['Out', ['steel']]])
    same('rock', shown('rock'), [['Out', ['rock']]])
    same('Ballista Tower', shown('ballistaTower'), [['In', ['bolt']]])
    same('House', shown('house'), [])
    check('Mini-Core', shown('miniCore')[0]![1]!.length === 7)
  },

  'in the inventory, what can stand on the map is taken in hand to place, and the rest to put in a building': () => {
    const it = yard()
    it.player().inventory = { wall: 2, ore: 3 }
    const known = knownFrom(it.match.view(BLUE), it.world.map)
    const sent: Order[] = []
    const controls = createControls({
      known: () => known, camera: createCamera(), motion: createMotion(), selection: createSelection(), send: (order) => sent.push(order), say: () => {},
    })
    controls.letter('i', false)
    same('open', controls.menu(), 'items')
    controls.takeInHand('wall')
    const mode = controls.mode()
    same('placing', [mode?.aim, mode?.aim === 'place' && mode.placing.kind, controls.menu()], ['place', 'wall', null])
    controls.cancel()
    controls.takeInHand('ore')
    same('putting', controls.mode(), { aim: 'put', item: 'ore' })
    controls.cancel()
    controls.make('wall', 10)
    same('making', sent, [{ type: 'make', kind: 'wall', count: 10 }])
  },

  'L with no Walls opens the inventory, where they are made': () => {
    const it = yard()
    const known = knownFrom(it.match.view(BLUE), it.world.map)
    const controls = createControls({
      known: () => known, camera: createCamera(), motion: createMotion(), selection: createSelection(), send: () => {}, say: () => {},
    })
    controls.letter('l', false)
    same('open', [controls.menu(), controls.mode()], ['items', null])
  },

  'everything carried has an item of its own, and a price in goods': () => {
    for (const kind of CARRIED) {
      const { item, cost, sets } = buildingOf(kind)
      same(kind, placedBy(item!), kind)
      check(`${kind} costs goods`, Object.entries(cost!).some(([good, amount]) => good !== 'gold' && amount > 0))
      check(`${kind} isn't a machine`, !sets)
    }
  },

  'the two Teams make and set down alike': () => {
    const it = yard([person(0), person(1)])
    for (const id of [0, 1]) it.ask({ type: 'make', kind: 'wall', count: 4 }, id)
    const { width, height } = it.world.map
    const path = row(it, 3)
    it.ask({ type: 'line', kind: 'wall', path, turn: null }, 0)
    it.ask({ type: 'line', kind: 'wall', path: path.map(({ x, y }) => ({ x: width - 1 - x, y: height - 1 - y })), turn: null }, 1)
    it.run(2)
    for (const { x, y } of path) same('a twin', it.at({ x: width - 1 - x, y: height - 1 - y })?.health, it.at({ x, y })?.health)
  },
}

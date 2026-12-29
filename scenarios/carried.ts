// What's made by hand, carried, and set down: Walls. And taking things out of the inventory one kind at a time.

import { ticks, type PlayerId } from '../src/sim/basics.ts'
import { countOf } from '../src/sim/content/items.ts'
import { CARRIED, buildingOf, placedBy } from '../src/sim/content/kinds.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import type { Tile } from '../src/sim/shared/tiles.ts'
import { canStand } from '../src/sim/map/terrain.ts'
import { addBody } from '../src/sim/world.ts'
import { createCamera } from '../src/client/camera.ts'
import { createControls } from '../src/client/controls.ts'
import { createMotion } from '../src/client/motion.ts'
import { createSelection } from '../src/client/selection.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import type { Order } from '../src/sim/orders.ts'
import { champion, check, MIDDLE, near, person, put, same, type Scenarios } from './harness.ts'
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

  'only beside your own Core or a Storage': () => {
    const it = yard()
    put(champion(it.world, 0), MIDDLE)
    same('in the field', make(it, 1), ['Walls are made beside your Core or a Storage'])
    it.stand('storage', { x: 42, y: 25 })
    same('by a Storage', make(it, 1), [])
  },

  'as many as there is stone and room for': () => {
    const it = yard()
    it.world.teams[0].goods.stone = 5
    same('two', [make(it, 10), it.player().inventory.wall], [[], 2])
    same('then none', make(it, 1), ['Not enough stone: 2 needed'])
    it.world.teams[0].goods.stone = 150
    make(it, 20)
    same('full', countOf(it.player().inventory), TUNING.inventory.holds)
    same('no room', make(it, 1), ['Your inventory is full'])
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
    same('none', lay(it, 2), ['You carry no Walls. Make some in your inventory (I)'])
    make(it, 2)
    same('two of five', [lay(it, 5), walls(it), it.player().inventory], [[], 2, {}])
  },

  'anywhere near your Champion, and nowhere else': () => {
    const it = yard()
    make(it, 3)
    const at = { x: 41, y: 25 }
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
    same('no room', it.ask({ type: 'remove', target: wall.id }), ['Your inventory has no room for the Wall'])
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
    const smelter = it.stand('smelter', it.spot(2, 1))
    it.player().inventory = { ore: 2, coal: 2, stone: 1 }
    it.ask({ type: 'handIn', target: smelter.id, item: 'coal' })
    it.run(5)
    same('only coal', [it.player().inventory, smelter.stock], [{ ore: 2, stone: 1 }, { coal: 2 }])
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
      const { item, cost, makes } = buildingOf(kind)
      same(kind, placedBy(item!), kind)
      check(`${kind} costs goods`, Object.entries(cost!).some(([good, amount]) => good !== 'gold' && amount > 0))
      check(`${kind} isn't a machine`, !makes)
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

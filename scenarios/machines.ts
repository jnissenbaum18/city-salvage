// The Collector, the Refiner and the Fabricator: what each can be set to, where, and what switching does with what's inside.

import { collectedFrom, makerOf, PRODUCTS, recipeFor, type Product } from '../src/sim/content/kinds.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { collectorsFor } from '../src/sim/shared/placement.ts'
import type { Tile } from '../src/sim/shared/tiles.ts'
import type { Building } from '../src/sim/world.ts'
import { preview, startPlacing } from '../src/client/placing.ts'
import { whyNotSetHere } from '../src/client/details.ts'
import { whatsWrong } from '../src/client/stopped.ts'
import { check, person, same, type Scenarios } from './harness.ts'
import { BLUE, yard, type Yard } from './yard.ts'

const collect = (it: Yard, first: Tile, set?: Product, from = 0): string[] =>
  it.ask({ type: 'build', kind: 'collector', first, dir: 0, ...(set ? { set } : {}) }, from)
const set = (it: Yard, building: Building, make: Product, from = 0): string[] => it.ask({ type: 'set', target: building.id, make }, from)
/** And everyone knows of it. */
const patch = (it: Yard, ...node: Parameters<Yard['node']>): void => {
  it.node(...node)
  it.match.tick()
}
const rich = (it: Yard): Yard => {
  it.player().gold = 5000
  it.learn(0, 'bigCrew')
  return it
}

export const machines: Scenarios = {
  'everything collected or made is set on one building, and the three between them make it all': () => {
    for (const made of PRODUCTS) check(made, ['collector', 'refiner', 'fabricator'].includes(makerOf(made)!))
  },

  'a Collector between two patches takes the nearest, or what it is told, and one thing at a time': () => {
    const it = rich(yard())
    patch(it, 'rock', it.spot(4, 0), 4, 3)
    patch(it, 'coal', it.spot(0, 4), 4, 3)
    same('built', collect(it, it.spot(2, 0)), [])
    const first = it.at(it.spot(2, 0))!
    same('the nearest', first.set, 'rock')
    first.built = 1
    it.run(3)
    same('rock comes out', [first.ready, first.set], [1, 'rock'])
    it.player().inventory = {}
    same('switched', set(it, first, 'coal'), [])
    same('the rock went in the Backpack', [first.set, first.ready, it.player().inventory], ['coal', 0, { rock: 1 }])
    it.run(3)
    check('now coal', first.ready > 0)
    same('told from the start', collect(it, it.spot(0, 1), 'coal'), [])
    same('so it is', it.at(it.spot(0, 1))?.set, 'coal')
  },

  'a Collector is only set to what is in its reach': () => {
    const it = rich(yard())
    patch(it, 'rock', it.spot(4, 0), 4, 3)
    patch(it, 'coal', it.spot(5 + TUNING.factory.reach, 5), 2, 2)
    same('built', collect(it, it.spot(2, 0)), [])
    const collector = it.at(it.spot(2, 0))!
    same('coal', set(it, collector, 'coal'), [`Not within ${TUNING.factory.reach} tiles of coal`])
    same('not its kind of thing', set(it, collector, 'stone'), ["A Collector can't make that"])
    same('still rock', collector.set, 'rock')
  },

  "a patch has work for so many of a Team's Collectors, and the other Team's don't count": () => {
    const it = rich(yard())
    patch(it, 'gold', it.spot(3, 2), 2, 2)
    same('one on a small vein', collectorsFor({ x: 0, y: 0, w: 2, h: 2 }), 1)
    same('two on a patch of rock', collectorsFor({ x: 0, y: 0, w: 4, h: 3 }), 2)
    it.stand('gold', it.spot(5, 2), 0, 1)
    same('the first', collect(it, it.spot(1, 2)), [])
    same('the second', collect(it, it.spot(3, 0)), ['That patch has all the Collectors it has work for'])
    it.ask({ type: 'remove', target: it.at(it.spot(1, 2))!.id })
    same('with the first gone', collect(it, it.spot(3, 0)), [])
  },

  'Wreckage of a Collector is not repaired onto a patch that has no work for it': () => {
    const it = rich(yard())
    patch(it, 'gold', it.spot(3, 2), 2, 2)
    const first = it.stand('gold', it.spot(1, 2))
    it.world.hits.push({ victim: first.id, amount: 1e6, team: 1, player: null, by: it.world.teams[1].core, byKind: 'core' })
    it.match.tick()
    const [wreck] = it.world.wrecks.keys()
    same('another in its place', collect(it, it.spot(3, 0)), [])
    same('no', it.ask({ type: 'repair', targets: [wreck!] }), ['That patch has all the Collectors it has work for'])
    it.ask({ type: 'remove', target: it.at(it.spot(3, 0))!.id })
    same('and with that gone', it.ask({ type: 'repair', targets: [wreck!] }), [])
    same('it collects what it did', it.at(it.spot(1, 2))?.set, 'gold')
  },

  'gold needs no talent, and everything else waits for the first of the Engineer': () => {
    const it = yard()
    it.player().gold = 1000
    patch(it, 'gold', it.spot(3, 0), 2, 2)
    patch(it, 'rock', it.spot(3, 5), 4, 3)
    same('gold', collect(it, it.spot(1, 0)), [])
    same('rock', collect(it, it.spot(1, 5)), ['Needs the first Engineer talent (Tab)'])
    for (const made of PRODUCTS) check(made, made === 'gold' || recipeFor(made)!.needs !== undefined)
    same('a Refiner', it.ask({ type: 'build', kind: 'refiner', first: it.spot(6, 0), dir: 0 }), ['Needs the first Engineer talent (Tab)'])
  },

  'a Refiner does nothing until it is told what to make, and says so': () => {
    const it = rich(yard())
    const refiner = it.stand('refiner', it.spot(1, 1))
    it.stand('belt', it.spot(0, 1)).carried = { item: 'rock', since: 0, dir: 0, from: null }
    it.run(3)
    same('nothing went in', [refiner.stock, refiner.ready], [{}, 0])
    const seen = () => it.match.view(BLUE).entities.find((e) => e.id === refiner.id)!
    same('told', whatsWrong(seen())?.why, 'Pick what it makes')
    same('set', set(it, refiner, 'stone'), [])
    it.run(3)
    same('stone', refiner.ready, 1)
  },

  'switching keeps what the new recipe uses too, and the rest goes in the Backpack': () => {
    const it = rich(yard())
    const fabricator = it.stand('weapons', it.spot(1, 1))
    fabricator.stock = { iron: 4, planks: 3 }
    fabricator.ready = 2
    same('to gears', set(it, fabricator, 'gears'), [])
    same('the iron stays', [fabricator.stock, fabricator.ready], [{ iron: 4 }, 0])
    same('the rest', it.player().inventory, { planks: 3, weapons: 2 })
  },

  'nothing is lost or made by switching in the middle of its work': () => {
    const it = rich(yard())
    const refiner = it.stand('stone', it.spot(1, 1))
    refiner.stock = { rock: 2 }
    it.run(0.5)
    check('working', refiner.work !== null)
    same('switched', set(it, refiner, 'planks'), [])
    same('both rocks', it.player().inventory, { rock: 2 })
    const xp = it.player().xp
    it.run(3)
    same('no stone, and no XP', [refiner.ready, it.player().xp], [0, xp])
  },

  'it cannot switch while what is left over does not fit in the Backpack, and the browser says so first': () => {
    const it = rich(yard())
    const refiner = it.stand('stone', it.spot(1, 1))
    refiner.stock = { rock: 4 }
    it.player().inventory = { wood: TUNING.inventory.holds - 3 }
    it.match.tick()
    const why = "It can't switch: its 4 rock won't fit in your Backpack"
    const known = knownFrom(it.match.view(BLUE), it.world.map)
    same('the browser', whyNotSetHere(known, known.byId.get(refiner.id)!, 'planks'), why)
    same('the server', set(it, refiner, 'planks'), [why])
    same('nothing moved', [refiner.set, refiner.stock.rock], ['stone', 3]) // one is being worked on
    it.player().inventory = {}
    same('with room', set(it, refiner, 'planks'), [])
  },

  'only its owner sets a machine': () => {
    const it = yard([person(0), person(0), person(1)])
    for (const id of [0, 1, 2]) it.learn(id, 'bigCrew')
    const refiner = it.stand('stone', it.spot(1, 1))
    same('a teammate', set(it, refiner, 'planks', 1), [`That belongs to ${it.player(0).name}`])
    set(it, refiner, 'planks', 2)
    same('nor an enemy', refiner.set, 'stone')
  },

  'what an enemy machine makes is seen with it, and remembered as it was': () => {
    const it = yard()
    const first = it.spot(8, 1)
    const refiner = it.stand('stone', first, 0, 1)
    it.match.tick()
    const view = () => it.match.view(BLUE)
    same('seen', view().entities.find((e) => e.id === refiner.id)?.set, 'stone')
    // out of sight it changes without anyone knowing
    for (const [id, e] of it.world.entities) if (e.team === 0) it.world.entities.delete(id)
    it.match.tick()
    refiner.set = 'steel'
    it.match.tick()
    same('remembered', view().remembered.find((e) => e.id === refiner.id)?.set, 'stone')
    check('and nowhere else', !JSON.stringify(view()).includes('"set":"steel"'))
  },

  'a Collector shows what it would collect before it is put down': () => {
    const it = rich(yard())
    patch(it, 'coal', it.spot(4, 1), 2, 2)
    it.match.tick()
    const known = knownFrom(it.match.view(BLUE), it.world.map)
    const at = (tile: Tile) => ({ x: (tile.x + 1) * it.world.map.tile, y: (tile.y + 1) * it.world.map.tile })
    const shown = (tile: Tile) => preview(known, startPlacing('collector'), at(tile)).map(({ set: made, why }) => [made, why])[0]
    same('beside coal', shown(it.spot(2, 1)), [collectedFrom('coal'), null])
  },

  'Red and Blue pick the same of two patches just as near, turned round': () => {
    const it = yard()
    for (const team of [0, 1] as const) {
      it.player(team).gold = 1000
      it.learn(team, 'bigCrew')
      patch(it, 'rock', it.spot(3, 0, team, 2), 2, 2)
      patch(it, 'coal', it.spot(3, 2, team, 2), 2, 2)
    }
    for (const team of [0, 1] as const) same(`Team ${team}`, collect(it, it.spot(1, 1, team, 2), undefined, team), [])
    same('the same', it.at(it.spot(1, 1, 0, 2))?.set, it.at(it.spot(1, 1, 1, 2))?.set)
  },
}

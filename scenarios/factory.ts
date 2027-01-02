// Belts, buffers and what making pays. And that removing what was made can't farm XP.

import { countOf, type Counts } from '../src/sim/content/items.ts'
import { PRODUCTS, recipeFor } from '../src/sim/content/kinds.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { layBelts } from '../src/sim/shared/routes.ts'
import { indexOf, portsOf, stepFrom, type Dir } from '../src/sim/shared/tiles.ts'
import { itemsIn } from '../src/sim/systems/inventory.ts'
import { footprint } from '../src/sim/world.ts'
import { check, near, person, same, type Scenarios } from './harness.ts'
import { yard, type Yard } from './yard.ts'

const totalXp = (it: Yard, id = 0): number => {
  const { level, xp } = it.player(id)
  let total = xp
  for (let i = 1; i < level; i++) total += TUNING.xp.level.base + TUNING.xp.level.each * i
  return total
}

/** A Collector for rock, two Belts, a Refiner for stone, two Belts, a Mini-Core, left to right. */
function stoneLine(it: Yard) {
  const collector = it.stand('rock', it.spot(1, 1))
  const belts = [it.stand('belt', it.spot(3, 1)), it.stand('belt', it.spot(4, 1))]
  const refiner = it.stand('stone', it.spot(5, 1))
  belts.push(it.stand('belt', it.spot(7, 1)), it.stand('belt', it.spot(8, 1)))
  const miniCore = it.stand('miniCore', it.spot(9, 1))
  it.world.teams[0].goods.stone = 0
  return { collector, belts, refiner, miniCore }
}

export const factory: Scenarios = {
  'rock becomes stone and reaches Mini-Core': () => {
    const it = yard()
    stoneLine(it)
    it.run(20)
    check(`stone: ${it.world.teams[0].goods.stone}`, it.world.teams[0].goods.stone >= 5)
  },

  'the same line turned round delivers the same': () => {
    const it = yard()
    it.world.teams[0].goods.stone = 0
    it.world.teams[1].goods.stone = 0
    for (const team of [0, 1] as const) {
      const dir: Dir = team === 0 ? 0 : 2
      for (const [kind, dx] of [['rock', 1], ['belt', 3], ['stone', 4], ['belt', 6], ['miniCore', 7]] as const)
        it.stand(kind, it.spot(dx, 1, team, kind === 'belt' ? 1 : 2), dir, team)
    }
    it.run(30)
    check('delivered', it.world.teams[0].goods.stone > 5)
    same('the same', it.world.teams[1].goods.stone, it.world.teams[0].goods.stone)
  },

  'a cut Belt stops it': () => {
    const it = yard()
    const { belts } = stoneLine(it)
    it.run(20)
    same('removed', it.ask({ type: 'remove', target: belts[2]!.id }), [])
    it.run(3) // what was past the cut arrives
    const stored = it.world.teams[0].goods.stone
    it.run(20)
    same('no more', it.world.teams[0].goods.stone, stored)
  },

  'every step of a chain pays 5 XP an item, and delivering pays nothing': () => {
    const it = yard()
    stoneLine(it)
    it.run(20)
    const { made } = it.player().stats
    check('both steps made some', made > it.world.teams[0].goods.stone * 2 - 1)
    near('only what was made', totalXp(it), made * 5, 1e-6)
  },

  'making items pays no gold': () => {
    const it = yard()
    stoneLine(it)
    const before = it.player().gold
    it.run(20)
    near('only passive gold', it.player().gold - before, 20 * TUNING.income.passive, 1e-6)
  },

  'each building pays its own owner, by the split': () => {
    const it = yard([person(0), person(0), person(1)])
    const refiner = it.stand('stone', it.spot(1, 1), 0, 1)
    refiner.stock.rock = 1
    it.run(2)
    near('the owner', totalXp(it, 1), 2.5 + 1.25, 1e-6)
    near('the teammate', totalXp(it, 0), 1.25, 1e-6)
  },

  'moving an item pays nothing': () => {
    const it = yard()
    const belt = it.stand('belt', it.spot(1, 1))
    it.stand('miniCore', it.spot(2, 1))
    belt.carried = { item: 'stone', since: 0, dir: 0, from: null }
    it.run(2)
    same('arrived', belt.carried, null)
    same('no XP', totalXp(it), 0)
  },

  'every building that makes items has an output buffer, and stops when it is full': () => {
    for (const made of PRODUCTS) {
      const makes = recipeFor(made)
      if (makes) check(made, makes.holds >= makes.amount)
    }
    const it = yard()
    const collector = it.stand('rock', it.spot(1, 1))
    it.run(30)
    same('full', collector.ready, 3)
    near('paid for three', totalXp(it), 15, 1e-6)
  },

  'full Mini-Core backs the line up, so it stops earning': () => {
    const it = yard()
    stoneLine(it)
    it.world.teams[0].goods.stone = 1e6
    it.run(60)
    const before = totalXp(it)
    it.run(30)
    same('no more XP', totalXp(it), before)
  },

  'removing a full Belt over and over cannot farm past a full inventory': () => {
    const it = yard()
    const first = it.spot(1, 1)
    const collector = it.stand('rock', first)
    const port = portsOf('collector', first, collector.dir).out!
    it.stand('belt', port)
    for (let second = 0; second < 300; second++) {
      it.run(1)
      const belt = it.at(port)
      if (belt?.carried) {
        it.ask({ type: 'remove', target: belt.id })
        if (!it.at(port)) it.stand('belt', port)
      }
    }
    same('full', countOf(it.player().inventory), TUNING.inventory.holds)
    check(`XP: ${totalXp(it)}`, totalXp(it) <= (TUNING.inventory.holds + 4) * 5 + 1e-6)
  },

  'nor can removing the building that made it': () => {
    const it = yard()
    const first = it.spot(1, 1)
    let collector = it.stand('rock', first)
    for (let i = 0; i < 30; i++) {
      it.run(8)
      it.ask({ type: 'remove', target: collector.id })
      if (!it.at(first)) collector = it.stand('rock', first)
    }
    check(`XP: ${totalXp(it)}`, totalXp(it) <= (TUNING.inventory.holds + 3) * 5 + 1e-6)
  },

  'a removed building gives back what it was working on': () => {
    const it = yard()
    const refiner = it.stand('stone', it.spot(1, 1))
    refiner.stock.rock = 3
    it.run(0.5)
    same('inside', itemsIn(refiner), { rock: 3 } satisfies Counts)
    it.ask({ type: 'remove', target: refiner.id })
    same('carried', it.player().inventory, { rock: 3 })
  },

  "a destroyed building's items land on the ground where it stood": () => {
    const it = yard()
    const refiner = it.stand('stone', it.spot(1, 1))
    refiner.stock.rock = 3
    const area = footprint(it.world.map, refiner)
    it.world.hits.push({ victim: refiner.id, amount: 1e6, team: 1, player: null, by: it.world.teams[1].core, byKind: 'core' })
    it.match.tick()
    const lying = [...it.world.lying]
    same('three of them', lying.flatMap(([, items]) => items), ['rock', 'rock', 'rock'])
    for (const [tile] of lying) check('where it stood', Math.abs((tile % it.world.map.width) - area.x) < 2)
  },

  'a Belt picks up what lies on it': () => {
    const it = yard()
    const tile = it.spot(1, 1)
    it.world.lying.set(indexOf(it.world.map, tile), ['stone'])
    const belt = it.stand('belt', tile)
    it.match.tick()
    same('on the Belt', belt.carried?.item, 'stone')
    same('off the ground', it.world.lying.size, 0)
  },

  'a Champion picks up what lies round it, until full': () => {
    const it = yard()
    const tile = it.spot(2, 1)
    it.world.lying.set(indexOf(it.world.map, tile), Array.from({ length: 25 }, () => 'rock' as const))
    it.ask({ type: 'pickUp', to: { x: (tile.x + 0.5) * 40, y: (tile.y + 0.5) * 40 } })
    it.run(5)
    same('carrying', it.player().inventory, { rock: 20 })
    same('the rest stay', [...it.world.lying.values()][0]?.length, 5)
  },

  'a Champion hands in goods at Mini-Core, and makes no XP by it': () => {
    const it = yard()
    const miniCore = it.stand('miniCore', it.spot(2, 1))
    it.player().inventory = { stone: 4, rock: 2 }
    it.world.teams[0].goods.stone = 0
    it.ask({ type: 'handIn', target: miniCore.id })
    it.run(6)
    same('stored', it.world.teams[0].goods.stone, 4)
    same('rock cannot be stored', it.player().inventory, { rock: 2 })
    same('no XP', totalXp(it), 0)
  },

  "an inventory outlives its Champion": () => {
    const it = yard()
    it.player().inventory = { rock: 6 }
    it.world.hits.push({ victim: it.player().champion!, amount: 1e6, team: 1, player: null, by: it.world.teams[1].core, byKind: 'core' })
    it.match.tick()
    check('down', it.player().respawnAt !== null)
    it.run(12)
    same('still there', it.player().inventory, { rock: 6 })
  },

  'Fast works runs machines 60% faster': () => {
    const made = (fast: boolean): number => {
      const it = yard()
      stoneLine(it)
      if (fast) it.learn(0, 'bigCrew', 'fastWorks')
      it.run(60)
      return it.player().stats.made
    }
    check('faster', made(true) > made(false) * 1.4)
  },

  'a drag between two buildings runs from output to input': () => {
    const it = yard()
    const from = it.spot(1, 1)
    const to = it.spot(7, 3)
    const collector = it.stand('rock', from)
    const refiner = it.stand('stone', to)
    const standingOn = (tile: number) => {
      const thing = it.world.standing[tile]
      return thing ? { kind: thing.kind, team: thing.team, first: footprint(it.world.map, thing), dir: thing.dir } : null
    }
    const laid = layBelts({ map: it.world.map, team: 0, standingOn }, [from, to], null)
    same('starts', { x: laid[0]!.x, y: laid[0]!.y }, portsOf('collector', from, collector.dir).out)
    const end = laid[laid.length - 1]!
    same('ends', { x: end.x, y: end.y }, portsOf('refiner', to, refiner.dir).in[0])
    same('points in', stepFrom(end, end.dir), to)
  },
}

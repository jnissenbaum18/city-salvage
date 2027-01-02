// The advanced factory: Splitters, Underpasses, arrows, steel, Wreckage and repair.

import { TUNING } from '../src/sim/content/tuning.ts'
import { itemsIn } from '../src/sim/systems/inventory.ts'
import { addBody, type Building } from '../src/sim/world.ts'
import { check, near, person, same, type Scenarios } from './harness.ts'
import { BLUE, yard, type Yard } from './yard.ts'

const wreckIt = (it: Yard, building: Building): void => {
  it.world.hits.push({ victim: building.id, amount: 1e6, team: 1, player: null, by: it.world.teams[1].core, byKind: 'core' })
  it.match.tick()
}

export const works: Scenarios = {
  'a Splitter shares evenly between the lines leading away': () => {
    const it = yard()
    const belt = it.stand('belt', it.spot(1, 3))
    it.stand('splitter', it.spot(2, 3))
    it.stand('belt', it.spot(2, 2), 3)
    it.stand('belt', it.spot(2, 4), 1)
    const above = it.stand('stone', it.spot(2, 0), 1)
    const below = it.stand('stone', it.spot(1, 5), 1)
    above.readyAt = below.readyAt = Infinity
    const ends = [it.at(it.spot(2, 2))!, it.at(it.spot(2, 4))!]
    const got = [0, 0]
    for (let i = 0; i < 12; i++) {
      belt.carried = { item: 'wood', since: -100, dir: 0, from: null }
      it.run(0.8)
      ends.forEach((end, k) => {
        if (!end.carried) return
        got[k]!++
        end.carried = null
      })
    }
    check(`shared: ${got}`, got[0]! >= 5 && got[1]! >= 5 && Math.abs(got[0]! - got[1]!) <= 1)
  },

  'two lines cross at an Underpass without mixing': () => {
    const it = yard()
    const west = it.stand('belt', it.spot(1, 3))
    const north = it.stand('belt', it.spot(2, 2), 1)
    it.stand('underpass', it.spot(2, 3))
    const east = it.stand('belt', it.spot(3, 3))
    const south = it.stand('belt', it.spot(2, 4), 1)
    west.carried = { item: 'rock', since: 0, dir: 0, from: null }
    north.carried = { item: 'wood', since: 0, dir: 1, from: null }
    it.run(3)
    same('straight on', [east.carried?.item, south.carried?.item], ['rock', 'wood'])
  },

  'an Underpass needs its talent': () => {
    const it = yard()
    it.learn(0, 'woodAndStone')
    const ask = () => it.ask({ type: 'build', kind: 'underpass', first: it.spot(1, 1), dir: 0 })
    same('locked', ask(), ['Needs the Iron and weapons talent (Tab)'])
    it.learn(0, 'ironAndWeapons')
    same('unlocked', ask(), [])
  },

  'a Splitter takes the place of your Belt, whose items go to your inventory': () => {
    const it = yard()
    const tile = it.spot(1, 1)
    it.openAll(0)
    const belt = it.stand('belt', tile)
    belt.carried = { item: 'stone', since: 0, dir: 0, from: null }
    same('built', it.ask({ type: 'build', kind: 'splitter', first: tile, dir: 0 }), [])
    same('replaced', it.at(tile)?.kind, 'splitter')
    same('carried', it.player().inventory, { stone: 1 })
  },

  'what is crossing an Underpass is given back on removal': () => {
    const it = yard()
    const piece = it.stand('underpass', it.spot(1, 1))
    piece.lanes = [{ item: 'rock', since: 0, dir: 0, from: null }, { item: 'wood', since: 0, dir: 1, from: null }]
    same('both', itemsIn(piece), { rock: 1, wood: 1 })
  },

  'an arrow line delivers: 2 arrows a plank, 5 XP an arrow': () => {
    const it = yard()
    const fabricator = it.stand('bolt', it.spot(1, 1))
    it.stand('belt', it.spot(4, 1))
    const tower = it.stand('ballistaTower', it.spot(5, 1))
    fabricator.stock.planks = 3
    it.run(12)
    same('arrows', tower.stock.bolt, 6)
    near('XP', it.player().xp, 30, 1e-6)
  },

  'a Ballista Tower fires only while it holds arrows, one a shot': () => {
    const it = yard()
    const tower = it.stand('ballistaTower', it.spot(6, 1))
    const victim = addBody(it.world, 'brute', 1, null, { x: tower.x + 120, y: tower.y })
    victim.readyAt = Infinity
    it.run(1)
    same('none', victim.health, victim.maxHealth)
    tower.stock.bolt = 1
    it.run(3)
    near('one shot', victim.maxHealth - victim.health, 34, 1e-6)
    same('used', tower.stock.bolt, 0)
  },

  'a steel line delivers, taking iron and coal at either input': () => {
    for (const swapped of [false, true]) {
      const it = yard()
      it.stand('steel', it.spot(3, 1)).stock.coal = 1
      const a = it.stand('belt', it.spot(2, 1))
      const b = it.stand('belt', it.spot(2, 2))
      it.stand('belt', it.spot(5, 1))
      it.stand('miniCore', it.spot(6, 1))
      a.carried = { item: swapped ? 'coal' : 'iron', since: 0, dir: 0, from: null }
      b.carried = { item: swapped ? 'iron' : 'coal', since: 0, dir: 0, from: null }
      it.run(6)
      same('steel', it.world.teams[0].goods.steel, 1)
      near('one item of XP', it.player().xp, 5, 1e-6)
    }
  },

  'a destroyed building leaves Wreckage, and a Core does not': () => {
    const it = yard()
    wreckIt(it, it.stand('house', it.spot(1, 1)))
    same('one', [...it.world.wrecks.values()].map((wreck) => wreck.kind), ['house'])
    it.world.hits.push({ victim: it.world.teams[1].core, amount: 1e7, team: 0, player: BLUE, by: it.world.teams[0].core, byKind: 'core' })
    it.match.tick()
    same('still one', it.world.wrecks.size, 1)
  },

  'repair costs half, or a quarter with Salvage crews': () => {
    for (const salvage of [false, true]) {
      const it = yard()
      wreckIt(it, it.stand('tower', it.spot(1, 1)))
      if (salvage) it.learn(0, 'salvageCrews')
      const before = it.player().gold
      const [wreck] = it.world.wrecks.keys()
      it.ask({ type: 'repair', targets: [wreck!] })
      near('gold', before - it.player().gold, (salvage ? 23 : 45) - 0.9 / 30, 1e-6)
      same('a site', it.at(it.spot(1, 1))?.kind, 'tower')
      same('cleared', it.world.wrecks.size, 0)
    }
  },

  'removal gives back no more than half of what was last paid, a repair included': () => {
    const it = yard([person(0), person(0, 'Ada'), person(1)])
    it.openAll(1)
    it.learn(1, 'thrifty', 'masterBuilder', 'salvageCrews')
    wreckIt(it, it.stand('forge', it.spot(1, 1)))
    const before = it.player(1).gold
    const [wreck] = it.world.wrecks.keys()
    it.ask({ type: 'repair', targets: [wreck!] }, 1)
    near('Ada pays 15', before - it.player(1).gold, 15 - TUNING.income.passive / 30, 1e-6)
    const forge = it.at(it.spot(1, 1))!
    forge.built = 1
    forge.hitAt = -Infinity
    it.match.tick()
    const owner = it.player().gold
    it.ask({ type: 'remove', target: forge.id })
    near('its owner gets 7.5, not 55', it.player().gold - owner, 7.5 + TUNING.income.passive / 30, 1e-6)
  },

  'and the goods of a repair likewise': () => {
    const it = yard()
    it.learn(0, 'salvageCrews')
    wreckIt(it, it.stand('house', it.spot(1, 1)))
    const [wreck] = it.world.wrecks.keys()
    it.ask({ type: 'repair', targets: [wreck!] })
    const house = it.at(it.spot(1, 1))!
    house.built = 1
    house.hitAt = -Infinity
    it.match.tick()
    const before = it.world.teams[0].goods.planks
    it.ask({ type: 'remove', target: house.id })
    same('half of the 3 planks paid', it.world.teams[0].goods.planks - before, 1.5)
  },

  'repair keeps the talent gates': () => {
    const it = yard()
    wreckIt(it, it.stand('steel', it.spot(1, 1)))
    it.learn(0, 'woodAndStone', 'ironAndWeapons', 'siege')
    const [wreck] = it.world.wrecks.keys()
    same('locked', it.ask({ type: 'repair', targets: [wreck!] }), ['Needs the Steel and shells talent (Tab)'])
  },

  "cancelling a repair pays back whoever paid": () => {
    const it = yard()
    wreckIt(it, it.stand('house', it.spot(1, 1)))
    const before = it.player().gold
    const [wreck] = it.world.wrecks.keys()
    it.ask({ type: 'repair', targets: [wreck!] })
    it.ask({ type: 'remove', target: it.at(it.spot(1, 1))!.id })
    near('all back', it.player().gold, before + (2 * 0.9) / 30, 1e-6)
  },

  'building on Wreckage clears it': () => {
    const it = yard()
    wreckIt(it, it.stand('house', it.spot(1, 1)))
    same('free to build', it.ask({ type: 'build', kind: 'house', first: it.spot(1, 1), dir: 0 }), [])
    same('cleared', it.world.wrecks.size, 0)
  },

  "the other Team's Wreckage out of sight is not sent": () => {
    const it = yard()
    wreckIt(it, it.stand('house', it.spot(1, 1, 1, 2), 0, 1))
    same('hidden', it.match.view(BLUE).wrecks, [])
  },
}

// What may be built where, who builds it, and taking it down.

import { ticks } from '../src/sim/basics.ts'
import { BUILDABLE, buildingOf, type BuildingKind, collectedFrom } from '../src/sim/content/kinds.ts'
import { talentOf } from '../src/sim/content/talents.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { canStand } from '../src/sim/map/terrain.ts'
import { whyNotPlace } from '../src/sim/shared/placement.ts'
import { centreOf } from '../src/sim/shared/tiles.ts'
import { siteFor } from '../src/sim/systems/building.ts'
import { tickVision } from '../src/sim/systems/vision.ts'
import { addBody } from '../src/sim/world.ts'
import { MID, champion, check, near, person, put, same, type Scenarios } from './harness.ts'
import { yard, type Yard } from './yard.ts'

const place = (it: Yard, kind: BuildingKind, dx: number, dy: number, from = 0): string[] =>
  it.ask({ type: 'build', kind, first: it.spot(dx, dy), dir: 0 }, from)

export const building: Scenarios = {
  'nothing at all can be built on a forest': () => {
    const it = yard()
    const first = it.spot(2, 1)
    it.node('forest', first)
    it.openAll(0)
    for (const kind of BUILDABLE) check(kind, whyNotPlace(siteFor(it.world, it.player()), kind, first) !== null)
    same('told', place(it, 'belt', 2, 1), ['Nothing can be built on a forest. A Collector goes beside it'])
  },

  'nothing goes on gold, rock, iron or coal, and a Collector goes near it': () => {
    for (const kind of ['gold', 'rock', 'iron', 'coal', 'forest'] as const) {
      const it = yard()
      it.node(kind, it.spot(4, 1), 2, 2)
      it.openAll(0)
      for (const on of ['house', 'belt', 'collector'] as const) check(`no ${on} on ${kind}`, place(it, on, 4, 1).length > 0)
      same(`beside ${kind}`, place(it, 'collector', 2, 1), [])
      same('it collects it', it.at(it.spot(2, 1))?.set, collectedFrom(kind))
    }
  },

  'a Collector reaches so far, and no further': () => {
    const it = yard()
    const { reach } = TUNING.factory
    it.node('gold', it.spot(3 + reach, 0), 2, 2)
    same('too far', place(it, 'collector', 0, 0), [`Not within ${reach} tiles of anything to collect`])
    same('in reach', place(it, 'collector', 1, 0), [])
  },

  'buildings only go on free tiles': () => {
    const it = yard()
    it.stand('house', it.spot(1, 1))
    same('taken', place(it, 'tower', 1, 1), ['The House is in the way'])
  },

  'building needs sight of every tile': () => {
    const it = yard()
    const first = it.spot(1, 1)
    const site = siteFor(it.world, it.player())
    same('in sight', whyNotPlace(site, 'house', first), null)
    same('out of it', whyNotPlace({ ...site, canSee: () => false }, 'house', first), "Your Team can't see there")
  },

  'a refusal in the fog gives nothing away': () => {
    const refusal = (hidden: boolean): string | null => {
      const it = yard()
      const far = it.spot(3, 1, 1, 2)
      it.node('gold', { x: far.x + 3, y: far.y }, 2, 2, true)
      if (hidden) it.stand('house', far, 0, 1)
      return whyNotPlace(siteFor(it.world, it.player(0)), 'tower', far)
    }
    same('the same answer', refusal(true), refusal(false))
  },

  'it has to be in the build area': () => {
    const it = yard()
    const far = it.spot(14, 1)
    put(champion(it.world, 0), centreOf(it.world.map, 'house', far))
    tickVision(it.world)
    check('too far', place(it, 'house', 14, 1)[0]?.startsWith('Too far') === true)
  },

  'Mini-Core stretches the build area': () => {
    const it = yard()
    it.stand('miniCore', it.spot(10, 1))
    same('beside it', place(it, 'house', 14, 1), [])
  },

  'either Team may build by a contested Node': () => {
    const it = yard()
    const node = { x: MID.x - 2, y: MID.y }
    it.node('gold', node, 2, 2, true)
    const beside = { x: node.x, y: node.y + 2 }
    for (const id of [0, 1]) {
      put(champion(it.world, id), centreOf(it.world.map, 'collector', beside))
      tickVision(it.world)
      same(`Team ${id}`, whyNotPlace(siteFor(it.world, it.player(id)), 'collector', beside), null)
    }
  },

  'Forward base builds near your Champion': () => {
    const it = yard()
    const far = { x: MID.x, y: MID.y - 5 }
    put(champion(it.world, 0), centreOf(it.world.map, 'tower', far))
    tickVision(it.world)
    check('not before', whyNotPlace(siteFor(it.world, it.player()), 'tower', far) !== null)
    it.learn(0, 'forwardBase')
    same('after', whyNotPlace(siteFor(it.world, it.player()), 'tower', far), null)
    check('not a House', whyNotPlace(siteFor(it.world, it.player()), 'house', far) !== null)
  },

  'each building needs its own Engineer talent, and the plain ones need none': () => {
    const it = yard()
    for (const kind of BUILDABLE) {
      const { needs } = buildingOf(kind)
      if (needs) same(kind, place(it, kind, 1, 1), [`Needs the ${talentOf(needs).talent.name} talent (Tab)`])
    }
    same('from the start', BUILDABLE.filter((kind) => !buildingOf(kind).needs), ['tower', 'collector', 'house', 'wall', 'belt'])
  },

  'with no Builders the Champion builds it': () => {
    const it = yard()
    place(it, 'house', 1, 1)
    const house = it.at(it.spot(1, 1))!
    check('a site', house.built < 0.1)
    it.run(13)
    same('built', house.built, 1)
    near('full health', house.health, house.maxHealth, 1e-6)
  },

  'Builders find the work by themselves': () => {
    const it = yard()
    it.learn(0, 'woodAndStone')
    it.ask({ type: 'talent', talent: 'bigCrew' })
    place(it, 'house', 1, 1)
    same('the Champion is free', champion(it.world, 0).task.do, 'idle')
    it.run(15)
    same('built', it.at(it.spot(1, 1))?.built, 1)
  },

  'Builders mend what was hurt': () => {
    const it = yard()
    it.learn(0, 'woodAndStone')
    it.ask({ type: 'talent', talent: 'thrifty' })
    const tower = it.stand('tower', it.spot(1, 1))
    tower.readyAt = Infinity
    tower.health = tower.maxHealth / 2
    it.run(30)
    check('mended', tower.health > tower.maxHealth * 0.95)
  },

  'a Builder told to mend a building does, and its Champion is left alone': () => {
    const it = yard()
    const { tile } = it.world.map
    const at = it.spot(3, 3)
    const builder = addBody(it.world, 'builder', 0, it.player().id, { x: (at.x + 0.5) * tile, y: (at.y + 0.5) * tile })
    const near = it.stand('house', it.spot(4, 1))
    const told = it.stand('house', it.spot(1, 1))
    for (const house of [near, told]) house.health = house.maxHealth / 2
    it.ask({ type: 'work', target: told.id, units: [builder.id] })
    same('that one, though another is hurt too', builder.job, told.id)
    same('the Champion is free', champion(it.world, 0).task.do, 'idle')
    it.run(30)
    check('mended', told.health > told.maxHealth * 0.95)
  },

  'it costs what it says, and a site gives all of it back': () => {
    const it = yard()
    const before = it.player().gold
    place(it, 'house', 1, 1)
    near('paid', before - it.player().gold, 45 - TUNING.income.passive / 30, 1e-6)
    same('planks', it.world.teams[0].goods.planks, 40 - 12)
    it.ask({ type: 'remove', target: it.at(it.spot(1, 1))!.id })
    near('back', it.player().gold, before + (2 * TUNING.income.passive) / 30, 1e-6)
    same('planks back', it.world.teams[0].goods.planks, 40)
  },

  'a finished building gives half back': () => {
    const it = yard()
    const house = it.stand('house', it.spot(1, 1))
    const before = it.player().gold
    it.ask({ type: 'remove', target: house.id })
    near('half', it.player().gold - before, 22.5 + TUNING.income.passive / 30, 1e-6)
  },

  "a teammate's building can't be removed": () => {
    const it = yard([person(0), person(0, 'Ada'), person(1)])
    const house = it.stand('house', it.spot(1, 1), 0, 1)
    same('told', it.ask({ type: 'remove', target: house.id }), ['That belongs to Ada'])
  },

  "nor the other Team's": () => {
    const it = yard()
    const house = it.stand('house', it.spot(1, 1, 1, 2), 0, 1)
    it.ask({ type: 'remove', target: house.id })
    check('still there', it.world.entities.has(house.id))
  },

  'a building hit in the last 10 seconds cannot be removed': () => {
    const it = yard()
    const house = it.stand('house', it.spot(1, 1))
    house.hitAt = it.world.tick
    check('locked', it.ask({ type: 'remove', target: house.id })[0]?.startsWith('Under attack') === true)
    it.run(10)
    same('after 10 seconds', it.ask({ type: 'remove', target: house.id }), [])
  },

  "what won't fit in the Backpack can't be removed, and what's empty always can": () => {
    const it = yard()
    it.player().inventory = { rock: TUNING.inventory.holds }
    const belt = it.stand('belt', it.spot(1, 1))
    belt.carried = { item: 'stone', since: 0, dir: 0, from: null }
    check('refused', it.ask({ type: 'remove', target: belt.id }).length === 1)
    const house = it.stand('house', it.spot(3, 1))
    same('empty', it.ask({ type: 'remove', target: house.id }), [])
  },

  'a line goes a tile at a time, so nobody can ask for hundreds of searches': () => {
    for (const kind of ['belt', 'wall'] as const) {
      const it = yard()
      it.player().inventory = { wall: 5 }
      const gold = it.player().gold
      const said = it.ask({ type: 'line', kind, path: [it.spot(1, 1), it.spot(4, 1)], turn: null })
      same(`${kind}: told`, said, ['A line goes one tile at a time'])
      near(`${kind}: nothing paid`, it.player().gold, gold + TUNING.income.passive / 30, 1e-6)
    }
  },

  'a few lines a tick from one Player, and no more': () => {
    const it = yard()
    it.openAll(0)
    it.player().gold = 999
    for (let i = 0; i < 8; i++) it.match.send(it.player().id, { type: 'line', kind: 'belt', path: [it.spot(1, i - 3)], turn: null })
    it.match.tick()
    same('laid', [...it.world.entities.values()].filter((e) => e.kind === 'belt').length, TUNING.limits.linesATick)
  },

  'dragging over your own Belt turns it, for nothing': () => {
    const it = yard()
    const belt = it.stand('belt', it.spot(1, 1))
    const before = it.player().gold
    it.ask({ type: 'line', kind: 'belt', path: [it.spot(1, 1)], turn: 1 })
    same('turned', belt.dir, 1)
    check('free', it.player().gold >= before)
  },

  "nobody turns a teammate's Belt": () => {
    const it = yard([person(0), person(0), person(1)])
    const belt = it.stand('belt', it.spot(1, 1), 0, 1)
    it.ask({ type: 'line', kind: 'belt', path: [it.spot(1, 1)], turn: 1 })
    same('as it was', belt.dir, 0)
  },

  'your own Walls are walked through, and not by the other Team or monsters': () => {
    const it = yard()
    const tile = it.spot(1, 1)
    it.stand('wall', tile)
    const on = { x: (tile.x + 0.5) * 40, y: (tile.y + 0.5) * 40 }
    check('own Team', canStand(it.world.teams[0].footing, on, 9))
    check('other Team', !canStand(it.world.teams[1].footing, on, 9))
    check('monsters', !canStand(it.world.terrain, on, 9))
  },

  'Belts and sites are walked over': () => {
    const it = yard()
    const tile = it.spot(1, 1)
    it.stand('belt', tile)
    place(it, 'house', 3, 1)
    const centre = (x: number, y: number) => ({ x: (x + 0.5) * 40, y: (y + 0.5) * 40 })
    check('Belt', canStand(it.world.terrain, centre(tile.x, tile.y), 9))
    check('site', canStand(it.world.terrain, centre(tile.x + 2, tile.y), 9))
  },

  'whoever stands on a site steps off as it is finished': () => {
    const it = yard()
    place(it, 'house', 2, 3)
    const hero = champion(it.world, 0)
    it.run(20)
    check('off', canStand(it.world.teams[0].footing, hero, 13))
    same('built', it.at(it.spot(2, 3))?.built, 1)
  },

  'Master builder mends buildings by itself': () => {
    const it = yard()
    const house = it.stand('house', it.spot(1, 1))
    it.learn(0, 'masterBuilder')
    house.health = 100
    for (let i = 0; i < ticks(5); i++) it.match.tick()
    check('mending', house.health > 100)
  },
}

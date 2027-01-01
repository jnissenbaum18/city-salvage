// Nodes are solid ground: nobody walks, lands, is pushed or is set down in one, and there's always a way round.

import { distance, TEAMS, ticks, type Area, type PlayerId } from '../src/sim/basics.ts'
import { BIG_FROM, BIG_MAP, MAP, type NodeKind } from '../src/sim/content/map.ts'
import { BODIES, bodyOf, buildingOf, type BodyKind, type BuildingKind } from '../src/sim/content/kinds.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { touches, turned } from '../src/sim/map/generate.ts'
import { connected, tileCentre } from '../src/sim/map/terrain.ts'
import { areaCentre } from '../src/sim/map/shape.ts'
import type { GameMap } from '../src/sim/map/types.ts'
import { devMatch } from '../src/server/dev/match.ts'
import { matchFrom } from '../src/sim/match.ts'
import { canStand, createTerrain } from '../src/sim/shared/standing.ts'
import { areaOf, centreOf, indexOf, onGrid, portsOf, surveyOf, tilesOf } from '../src/sim/shared/tiles.ts'
import { tickVision } from '../src/sim/systems/vision.ts'
import { sendWave } from '../src/sim/systems/waves.ts'
import { addBody, createWorld, footingFor, refreshTerrain, type Body, type World } from '../src/sim/world.ts'
import { champion, check, mapsFor, MID, MIDDLE, near, openWorld, person, put, same, type Scenarios } from './harness.ts'
import { yard } from './yard.ts'

const BLUE = 0 as PlayerId
const RED = 1 as PlayerId
const KINDS: readonly NodeKind[] = ['gold', 'rock', 'forest', 'iron', 'coal']
/** Six by six tiles in the middle of the usual map. */
const PATCH: Area = { x: MAP.width / 2 - 3, y: MAP.height / 2 - 3, w: 6, h: 6 }

/** One Node on bare ground, and a match on it. Everyone knows the ground. */
function around(kind: NodeKind = 'forest', area: Area = PATCH) {
  const world = openWorld()
  world.map.nodes = [{ ...area, kind, contested: false }]
  refreshTerrain(world)
  for (const team of TEAMS) world.teams[team].explored.fill(1)
  for (const id of [0, 1]) champion(world, id).readyAt = Infinity
  tickVision(world)
  const match = matchFrom(world)
  return { world, match, run: (seconds: number) => { for (let i = 0; i < ticks(seconds); i++) match.tick() } }
}

/** Nobody who walks is ever over solid ground. */
function allOnFreeGround(world: World, when = ''): void {
  for (const it of world.entities.values()) {
    if (it.shape !== 'body') continue
    // a hair less, as a body may touch what it stands beside. Its own Team's Walls it may stand on
    check(`${it.kind} at ${it.x.toFixed(1)},${it.y.toFixed(1)} is on free ground${when}`, canStand(footingFor(world, it), it, bodyOf(it.kind).radius - 0.01))
  }
}

const gapBetween = (a: Area, b: Area): number => Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h)

/** A thousand of each size. */
const maps = (): GameMap[][] => [1, BIG_FROM].map((many) => mapsFor(many, 1000))
const planOf = (m: GameMap) => (m.width === BIG_MAP.width ? BIG_MAP : MAP)

const DIGGERS: readonly (readonly [BuildingKind, NodeKind])[] = [['goldMine', 'gold'], ['quarry', 'rock'], ['ironMine', 'iron'], ['coalPit', 'coal']]

export const terrain: Scenarios = {
  'every kind of Node is walked around, by every kind that walks': () => {
    for (const kind of KINDS) {
      const { world, match, run } = around(kind)
      const it = champion(world, 0)
      put(it, { x: MIDDLE.x - 300, y: MIDDLE.y })
      match.send(BLUE, { type: 'move', to: { x: MIDDLE.x + 300, y: MIDDLE.y } })
      for (let i = 0; i < 12 * 30; i++) {
        run(1 / 30)
        allOnFreeGround(world, ` round ${kind}`)
      }
      near(`past the ${kind}`, it.x, MIDDLE.x + 300, 5)
    }
    for (const kind of Object.keys(BODIES) as BodyKind[]) {
      if (!bodyOf(kind).speed) continue
      const { world, match } = around()
      const role = bodyOf(kind).role
      const unit = addBody(world, kind, role === 'monster' ? null : 0, role === 'army' ? BLUE : null, { x: MIDDLE.x - 200, y: MIDDLE.y })
      // straight at it, whatever it was told
      unit.path = [{ x: MIDDLE.x + 200, y: MIDDLE.y }]
      unit.destination = { x: MIDDLE.x + 200, y: MIDDLE.y }
      for (let i = 0; i < 90; i++) {
        match.tick()
        check(`${kind} is stopped by the edge, not at ${unit.x.toFixed(0)},${unit.y.toFixed(0)}`, canStand(world.terrain, unit, bodyOf(kind).radius - 0.01))
      }
    }
  },

  'an Order onto a Node ends beside it': () => {
    for (const type of ['move', 'attackMove'] as const) {
      const { world, match, run } = around('gold')
      const it = champion(world, 0)
      put(it, { x: MIDDLE.x - 400, y: MIDDLE.y })
      match.send(BLUE, { type, to: { x: MIDDLE.x - 70, y: MIDDLE.y } })
      run(6)
      allOnFreeGround(world)
      check('it stopped', it.path.length === 0)
      check(`beside it, at ${Math.round(it.x)}`, it.x > MIDDLE.x - 150 && it.x < MIDDLE.x - 120)
    }
  },

  'a jump goes over a Node, and one that would end in it lands before it': () => {
    const { world, match } = around('rock', { ...PATCH, x: PATCH.x + 5, w: 2 })
    const it = champion(world, 0)
    world.players.get(BLUE)!.abilities.e = 'dash'
    put(it, MIDDLE)
    match.send(BLUE, { type: 'cast', slot: 'e', to: { x: MIDDLE.x + 700, y: MIDDLE.y } })
    match.tick()
    near('over', it.x - MIDDLE.x, 230, 1e-6)
    world.players.get(BLUE)!.ready.e = 0
    put(it, MIDDLE)
    match.send(BLUE, { type: 'cast', slot: 'e', to: { x: MIDDLE.x + 110, y: MIDDLE.y } })
    match.tick()
    allOnFreeGround(world)
    check(`before it, at ${it.x - MIDDLE.x}`, it.x > MIDDLE.x && it.x < (PATCH.x + 5) * MAP.tile)
  },

  'a push stops at the edge of a Node': () => {
    const { world, match, run } = around()
    world.players.get(BLUE)!.hero = 'bulwark'
    world.players.get(BLUE)!.abilities.q = 'charge'
    const it = champion(world, 0)
    put(it, { x: MIDDLE.x - 260, y: MIDDLE.y })
    const foe = addBody(world, 'grunt', 1, RED, { x: MIDDLE.x - 150, y: MIDDLE.y })
    foe.readyAt = Infinity
    tickVision(world)
    const before = foe.x
    match.send(BLUE, { type: 'cast', slot: 'q', to: { x: MIDDLE.x - 180, y: MIDDLE.y } })
    for (let i = 0; i < 30; i++) {
      run(1 / 30)
      allOnFreeGround(world)
    }
    check(`it was near enough to be thrown, from ${before} to ${foe.x}`, foe.x !== before)
  },

  'a crowd jostling beside a Node leaves nobody in it': () => {
    const { world, match } = around()
    const units = Array.from({ length: 40 }, (_, i) => addBody(world, i % 9 ? 'grunt' : 'trebuchet', 0, BLUE, { x: MIDDLE.x - 170 - (i % 5) * 12, y: MIDDLE.y - 60 + Math.floor(i / 5) * 15 }))
    match.send(BLUE, { type: 'move', to: { x: MIDDLE.x + 260, y: MIDDLE.y }, units: units.map(({ id }) => id) })
    for (let i = 0; i < 25 * 30; i++) {
      match.tick()
      allOnFreeGround(world)
    }
    check('and they all got past', units.every((unit) => unit.x > MIDDLE.x + 100))
  },

  'a turret asked for on a Node is set down beside it': () => {
    const { world, match } = around('coal')
    const player = world.players.get(BLUE)!
    player.hero = 'engineer' as typeof player.hero
    player.abilities.q = 'turret'
    put(champion(world, 0), { x: MIDDLE.x - 150, y: MIDDLE.y })
    match.send(BLUE, { type: 'cast', slot: 'q', to: { x: MIDDLE.x - 60, y: MIDDLE.y } })
    match.tick()
    check('a turret', [...world.entities.values()].some((it) => it.shape === 'body' && bodyOf(it.kind).role === 'turret'))
    allOnFreeGround(world)
  },

  'nobody starts, and no Camp or wave appears, inside a Node': () => {
    for (let seed = 0; seed < 60; seed++) {
      const world = createWorld(seed, seed % 2 ? TEAMS.flatMap((team) => [person(team), person(team), person(team)]) : [person(0), person(1)])
      for (let i = 0; i < 6; i++) sendWave(world)
      allOnFreeGround(world, ` on map ${seed}`)
    }
  },

  'a digger is built, mended and hit from beside its Node, wherever in it it stands': () => {
    for (const [digger, kind] of DIGGERS) {
      const [w, h] = kind === 'gold' ? [2, 2] : [4, 3]
      const size = buildingOf(digger).size
      for (let dx = 0; dx <= w - size; dx++) {
        for (let dy = 0; dy <= h - size; dy++) {
          const it = yard()
          it.node(kind, it.spot(4, 0), w, h)
          refreshTerrain(it.world)
          it.learn(0, 'bigCrew')
          it.player().gold = 1000
          it.world.teams[0].goods.stone = it.world.teams[0].goods.planks = 200
          put(champion(it.world, 0), { x: 200, y: 200 })
          const core = it.world.entities.get(it.world.teams[0].core)!
          addBody(it.world, 'builder', 0, null, { x: core.x + 120, y: core.y + 20 })
          tickVision(it.world)
          same(`${digger} at ${dx},${dy}`, it.ask({ type: 'build', kind: digger, first: it.spot(4 + dx, dy), dir: 0 }), [])
          it.run(45)
          const building = it.at(it.spot(4 + dx, dy))!
          check(`${digger} at ${dx},${dy} was finished`, building.built >= 1)
          allOnFreeGround(it.world)
          // and an enemy gets at it
          const before = (building.health = building.maxHealth)
          for (const [id, e] of it.world.entities) if (e.shape === 'body' && e.kind === 'builder') it.world.entities.delete(id)
          const foe = addBody(it.world, 'grunt', 1, RED, { x: building.x + 300, y: building.y - 200 })
          core.readyAt = Infinity
          it.world.teams[1].explored.fill(1)
          tickVision(it.world)
          same('sent', it.ask({ type: 'attackMove', to: { x: building.x, y: building.y }, units: [foe.id] }, 1), [])
          it.run(20)
          check(`${digger} at ${dx},${dy} was hit`, building.health < before)
          allOnFreeGround(it.world)
        }
      }
    }
  },

  'the biggest there is gets through a gap one tile wide without treading water at its mouth': () => {
    const world = openWorld()
    world.map.rocks = [{ x: MID.x - 2, y: MID.y - 15, w: 2, h: 14 }, { x: MID.x - 2, y: MID.y, w: 2, h: 15 }]
    refreshTerrain(world)
    for (const team of TEAMS) world.teams[team].explored.fill(1)
    tickVision(world)
    const match = matchFrom(world)
    // the gap's middle is at 980, and it comes at it a little to one side
    const unit = addBody(world, 'trebuchet', 0, BLUE, { x: 38 * 40 - 30, y: 24.5 * 40 - 5 })
    unit.path = [{ x: 42 * 40, y: 24.5 * 40 }]
    unit.destination = unit.path[0]!
    unit.task = { do: 'move', to: unit.path[0]! }
    unit.errand = 'task' // on its way already
    const slowest = bodyOf('trebuchet').speed
    for (let i = 0; i < ticks((110 / slowest) * 1.15); i++) match.tick()
    check(`through, at ${unit.x.toFixed(0)},${unit.y.toFixed(1)}`, unit.x > 40 * 40)
  },

  'a friend standing in a lane beside a Node leaves room to walk between': () => {
    const { world, run } = around('rock', { x: MID.x, y: MID.y + 5, w: 6, h: 3 })
    // in a lane one tile wide, with 23 pixels between them and the Node, and a Builder of 16 on its way home from the other side
    world.map.rocks = [{ x: MID.x, y: MID.y + 3, w: 6, h: 1 }]
    refreshTerrain(world)
    const corner = { x: 46 * 40, y: 30 * 40 }
    const there = { x: corner.x + 2, y: corner.y - 32 }
    const guard = addBody(world, 'grunt', 0, BLUE, there)
    const builder = addBody(world, 'builder', 0, null, { x: corner.x + 9, y: corner.y - 4 })
    run(5)
    check(`past, at ${builder.x.toFixed(0)}`, builder.x < corner.x - 150)
    check('and they stayed about where they stood', distance(guard, there) < 25)
  },

  'Builders with nothing to do go home and stop, though only one place beside the Core is free': () => {
    const it = yard()
    const core = it.world.entities.get(it.world.teams[0].core)!
    const { x, y } = it.spot(0, 0)
    put(champion(it.world, 0), { x: 200, y: 200 })
    // machines all along this side, but for one tile
    for (const dy of [-1, 1, 3]) it.stand('house', { x, y: y + dy })
    const builders = [0, 1, 2].map((i) => addBody(it.world, 'builder', 0, null, { x: core.x + 420, y: core.y + i * 24 }))
    it.run(15)
    for (const builder of builders) same('stopped', builder.destination, null)
    allOnFreeGround(it.world)
  },

  'a ready-made setup puts nobody and no building on solid ground, on any map': () => {
    for (let seed = 0; seed < 8; seed++) {
      for (const setup of ['armies', 'base', 'late'] as const) {
        const players = TEAMS.flatMap((team) => Array.from({ length: seed % 2 ? 3 : 1 }, () => person(team)))
        const world = createWorld(seed, players)
        const match = devMatch(world, undefined, () => 0)
        same('set up', match.dev.act(BLUE, { type: 'setup', setup }).why, null)
        for (let i = 0; i < 3; i++) match.tick()
        allOnFreeGround(world, ` in ${setup} on map ${seed}`)
        for (const it of world.entities.values()) {
          if (it.shape !== 'building' || it.kind === 'core') continue
          const area = areaOf(world.map, it.kind, it)
          const on = world.map.nodes.filter((node) => touches(node, area))
          check(`${it.kind} in ${setup} on map ${seed} stands on ${on.map(({ kind }) => kind)}`, on.length === 0 || DIGGERS.some(([digger, kind]) => digger === it.kind && on.every((node) => node.kind === kind)))
        }
        for (const target of ['champion', 'crowd', 'siege'] as const) match.dev.act(BLUE, { type: 'practice', target })
        allOnFreeGround(world, ` with targets on map ${seed}`)
      }
    }
  },

  'what a digger puts out leaves its Node on a Belt that starts at its edge': () => {
    const it = yard()
    it.node('rock', it.spot(1, 0), 4, 3)
    refreshTerrain(it.world)
    it.learn(0, 'bigCrew')
    it.stand('quarry', it.spot(3, 0))
    same('its way out is off the rock', portsOf('quarry', it.spot(3, 0), 0).out, it.spot(5, 0))
    for (let x = 5; x < 9; x++) it.stand('belt', it.spot(x, 0))
    it.run(20)
    const last = it.at(it.spot(8, 0))!
    check('stone came all the way along', JSON.stringify(last).includes('"rock"'))
  },

  'when a digger is gone, its Node is as solid as before, and what it held can be picked up from outside': () => {
    const it = yard()
    const first = it.spot(4, 0)
    it.node('rock', first, 4, 3)
    refreshTerrain(it.world)
    it.learn(0, 'bigCrew')
    const solid = it.world.terrain.solid.join('')
    const quarry = it.stand('quarry', first)
    same('no more solid with it', it.world.terrain.solid.join(''), solid)
    it.run(30)
    quarry.health = 0
    it.world.hits.push({ victim: quarry.id, amount: 1e6, team: 1, player: RED, by: quarry.id, byKind: 'grunt' })
    it.run(0.1)
    same('nor without', it.world.terrain.solid.join(''), solid)
    const patch = areaOf(it.world.map, 'quarry', centreOf(it.world.map, 'quarry', first))
    // whatever's lying anywhere in a Node of the biggest size is within reach of its edge
    for (const tile of tilesOf(patch)) {
      const at = tileCentre(it.world.map, indexOf(it.world.map, tile))
      let nearest = Infinity
      for (let i = 0; i < it.world.terrain.solid.length; i++) if (!it.world.terrain.solid[i]) nearest = Math.min(nearest, distance(tileCentre(it.world.map, i), at))
      check('in reach from outside', nearest <= TUNING.inventory.reach)
    }
  },

  'lanes at least as wide as the plan says lie between Nodes, rocks, Cores and the edge, on a thousand maps of each size': () => {
    for (const some of maps()) {
      for (const m of some) {
        const { lane, campRoom } = planOf(m)
        const { barrier } = surveyOf(m)
        // what's round it, as far as that: a Core is at home, where there is neither
        const level = ({ x, y, w, h }: Area, room: number): boolean =>
          tilesOf({ x: x - room, y: y - room, w: w + 2 * room, h: h + 2 * room }).every((tile) => !onGrid(m, tile) || barrier[indexOf(m, tile)]! <= 1)
        for (const it of [...m.nodes, ...m.rocks, ...m.cores]) check('off mountains and rivers', level(it, lane))
        for (const camp of m.camps) check('and a Camp', level({ x: camp.x - 1, y: camp.y - 1, w: 3, h: 3 }, campRoom))
        const solid: Area[] = [...m.nodes, ...m.rocks, ...m.cores]
        solid.forEach((a, i) => {
          check('off the edge', Math.min(a.x, a.y, m.width - a.x - a.w, m.height - a.y - a.h) >= lane)
          for (let j = i + 1; j < solid.length; j++) if (gapBetween(a, solid[j]!) < lane) check(`${JSON.stringify(a)} and ${JSON.stringify(solid[j])} are ${lane} apart`, false)
          for (const camp of m.camps) check('room round a Camp', gapBetween(a, { x: camp.x - 1, y: camp.y - 1, w: 3, h: 3 }) >= campRoom)
        })
      }
    }
  },

  'and the biggest there is fits every one of them, so no open ground is ever shut off': () => {
    const biggest = Math.max(...(Object.keys(BODIES) as BodyKind[]).map((kind) => bodyOf(kind).radius))
    check('two of the biggest abreast', MAP.lane * MAP.tile >= biggest * 4)
    for (const some of maps()) for (const m of some) check('connected', connected(m, createTerrain(m)))
  },

  'a base has room at home for the factory an Engineer builds': () => {
    for (const some of maps()) {
      for (const m of some.slice(0, 200)) {
        const home = planOf(m).home
        const { solid } = createTerrain(m)
        const free = tilesOf(home).filter((tile) => !solid[indexOf(m, tile)]).length
        check(`${free} free tiles`, free > home.w * home.h * 0.75)
        // and a big open square near the Core, for lines of machines
        const core = areaCentre(m, m.cores.find((it) => it.team === 0)!)
        const open = tilesOf(home).some((at) => {
          const area = { x: at.x, y: at.y, w: 8, h: 6 }
          return distance(areaCentre(m, area), core) < 440 && area.x + 8 <= home.w && ![...m.nodes, ...m.rocks, ...m.cores].some((it) => touches(area, it))
        })
        check('8 by 6 tiles of open ground', open)
      }
    }
  },

  'both halves stay mirrored, solid tile for solid tile': () => {
    for (const some of maps()) {
      for (const m of some.slice(0, 200)) {
        const { solid } = createTerrain(m)
        check('the same turned round', solid.every((it, i) => it === solid[solid.length - 1 - i]))
        for (const node of m.nodes) check('a twin', m.nodes.some((other) => JSON.stringify({ ...turned(m, node) }) === JSON.stringify(other)))
      }
    }
  },

  'shots and sight go over a Node': () => {
    const { world, match, run } = around('forest', { x: MID.x - 1, y: MID.y - 3, w: 2, h: 6 })
    const archer: Body = addBody(world, 'archer', 0, BLUE, { x: MIDDLE.x - 60, y: MIDDLE.y })
    const foe = addBody(world, 'grunt', 1, RED, { x: MIDDLE.x + 60, y: MIDDLE.y })
    foe.readyAt = Infinity
    tickVision(world)
    check('seen', match.view(BLUE).entities.some(({ id }) => id === foe.id))
    match.send(BLUE, { type: 'hold', units: [archer.id] })
    run(3)
    same('it held', [archer.x, archer.y], [MIDDLE.x - 60, MIDDLE.y])
    check('hit', foe.health < foe.maxHealth)
  },

  'a line drawn across a Node stands beside it, and an army Holds there': () => {
    const { world, match, run } = around()
    const units = Array.from({ length: 12 }, (_, i) => addBody(world, i % 2 ? 'archer' : 'grunt', 0, BLUE, { x: MIDDLE.x - 400, y: MIDDLE.y - 150 + i * 25 }))
    const ids = units.map(({ id }) => id)
    match.send(BLUE, { type: 'move', units: ids, from: { x: MIDDLE.x - 60, y: MIDDLE.y - 250 }, to: { x: MIDDLE.x - 60, y: MIDDLE.y + 250 } })
    run(20)
    allOnFreeGround(world)
    check('all of them got there', units.every((unit) => unit.path.length === 0))
    match.send(BLUE, { type: 'hold', units: ids })
    run(2)
    allOnFreeGround(world)
  },

  'a wave gets round the Nodes in its way to the Core': () => {
    const world = openWorld()
    world.map.nodes = [{ kind: 'forest', contested: false, x: 20, y: 8, w: 24, h: 5 }, { kind: 'rock', contested: false, x: 16, y: 18, w: 14, h: 4 }]
    refreshTerrain(world)
    for (const id of [0, 1]) put(champion(world, id), id ? { x: MIDDLE.x * 2 - 100, y: MIDDLE.y * 2 - 100 } : { x: 60, y: 60 })
    const match = matchFrom(world)
    sendWave(world)
    const core = world.entities.get(world.teams[0].core)!
    const before = core.health
    for (let i = 0; i < 90 * 30 && core.health >= before; i++) {
      match.tick()
      if (i % 5 === 0) allOnFreeGround(world)
    }
    check('it got to the Core', core.health < before)
  },

}

// The black map (ADR 0010): what lies on ground nobody on a Team has seen is told to none of them, whatever they try.

import { distance, TEAMS, ticks, type PlayerId, type Point, type TeamId } from '../src/sim/basics.ts'
import { withComputers } from '../src/ai/computers.ts'
import { placesAlong } from '../src/client/line-drawing.ts'
import { BUILDABLE, buildingOf } from '../src/sim/content/kinds.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { areaCentre, worldSize } from '../src/sim/map/shape.ts'
import type { Land } from '../src/sim/map/types.ts'
import { matchFrom } from '../src/sim/match.ts'
import { createRandom } from '../src/sim/random.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { landOf } from '../src/sim/shared/land.ts'
import { whyNotPlace } from '../src/sim/shared/placement.ts'
import { layBelts } from '../src/sim/shared/routes.ts'
import { surveyOf, tilesOf } from '../src/sim/shared/tiles.ts'
import type { View } from '../src/sim/view.ts'
import { addBody, createWorld, refreshTerrain, type World } from '../src/sim/world.ts'
import { champion, check, openWorld, peaceful, person, put, same, startServer, type Scenarios } from './harness.ts'

const BLUE = 0 as PlayerId
const SIZES = [1, 2, 3, 5]
const teamsOf = (size: number) => TEAMS.flatMap((team) => Array.from({ length: size }, () => person(team)))

/** Everything a View says lies on the ground is on explored ground, and really there. All of it is, that's explored. */
function honest(world: World, view: View): void {
  const explored = new Set(view.explored)
  same(`what's told to Team ${view.you.team}`, view.land, landOf(world.map).filter(({ tile }) => explored.has(tile)))
}

/** What can stand in the way. */
const SOLIDS = ['rocks', 'forest', 'gold', 'iron'] as const

/** Open ground, with something solid in Blue's dark or without. */
function withRocks(solid: boolean | (typeof SOLIDS)[number]) {
  const world = openWorld()
  const { width } = worldSize(world.map)
  if (solid) {
    const area = { x: 38, y: 18, w: 3, h: 14 }
    if (solid === true || solid === 'rocks') world.map.rocks = [area]
    else world.map.nodes = [{ ...area, kind: solid, contested: false }]
    refreshTerrain(world)
  }
  check('it is dark there', !world.teams[0].explored[25 * world.map.width + 38])
  return { world, match: matchFrom(world), width }
}

export const explored: Scenarios = {
  'both Teams start out knowing the same, mirrored, and only the ground at home': () => {
    for (let seed = 0; seed < 60; seed++) {
      const world = createWorld(seed, teamsOf(SIZES[seed % SIZES.length]!))
      const match = matchFrom(world)
      const last = world.map.width * world.map.height - 1
      const views = TEAMS.map((team) => match.view([...world.players.values()].find((player) => player.team === team)!.id))
      for (const view of views) {
        honest(world, view)
        check(`map ${seed}: most of it is unknown`, view.explored.length < (last + 1) * 0.3)
      }
      const [blue, red] = views as [View, View]
      same(`map ${seed}: explored`, red.explored, blue.explored.map((tile) => last - tile).reverse())
      same(`map ${seed}: found`, red.land, blue.land.map((it): Land => ({ ...it, tile: last - it.tile })).reverse())
    }
  },

  'and it is enough: every Node at home is whole, with somewhere for a first Gold Mine, stone and wood': () => {
    for (let seed = 0; seed < 120; seed++) {
      const setup = teamsOf(SIZES[seed % SIZES.length]!)
      const world = createWorld(seed, setup)
      const match = matchFrom(world)
      for (const team of TEAMS) {
        const id = setup.findIndex((player) => player.team === team) as PlayerId
        const known = knownFrom(match.view(id), match.mapFor(id))
        const core = world.entities.get(world.teams[team].core)!
        const atHome = world.map.nodes.filter((node) => !node.contested && distance(areaCentre(world.map, node), core) < TUNING.start.explored - 100)
        for (const node of atHome) check(`map ${seed}, Team ${team}: the whole ${node.kind}`, tilesOf(node).every((tile) => known.explored(tile.y * world.map.width + tile.x)))
        for (const kind of ['gold', 'rock', 'forest'] as const) check(`map ${seed}, Team ${team}: ${kind}`, known.map.nodes.some((node) => node.kind === kind))
        check(`map ${seed}, Team ${team}: a Gold Mine can go down`, known.map.nodes.some((node) => whyNotPlace(known.site(), 'goldMine', node) === null))
      }
    }
  },

  "a match's first message says how big the map is and where your own Core is, and no more": () => {
    const game = startServer((players) => createWorld(3, players))
    const { blue, red, world } = game.duel()
    for (const [client, team] of [[blue, 0], [red, 1]] as const) {
      const { width, height, tile, cores } = world.map
      const sent = client.messages.find((message) => message.type === 'match')
      same('all of it', sent, { type: 'match', map: { width, height, tile, cores: cores.filter((core) => core.team === team), nodes: [], rocks: [], camps: [] } })
    }
  },

  "the enemy's Core is found like anything else, and remembered after": () => {
    const world = openWorld()
    const match = matchFrom(world)
    const core = world.entities.get(world.teams[1].core)!
    const knows = (): boolean => match.view(BLUE).remembered.some(({ id }) => id === core.id) || match.view(BLUE).entities.some(({ id }) => id === core.id)
    check('unknown', !knows())
    put(champion(world, 0), { x: core.x - 250, y: core.y })
    match.tick()
    check('seen', knows())
    put(champion(world, 0), { x: 300, y: 300 })
    match.tick()
    check('remembered', match.view(BLUE).remembered.some(({ id }) => id === core.id))
  },

  'a Node or rock is found tile by tile, and what was found stays found': () => {
    const world = createWorld(4, teamsOf(1))
    peaceful(world)
    const match = matchFrom(world)
    const random = createRandom(8)
    const { width, height } = worldSize(world.map)
    let before = new Set<number>()
    let partly = 0
    for (let step = 0; step < 60; step++) {
      put(champion(world, 0), { x: random.whole(20, width - 20), y: random.whole(20, height - 20) })
      match.tick()
      const view = match.view(BLUE)
      honest(world, view)
      const now = new Set(view.explored)
      check('nothing is forgotten', [...before].every((tile) => now.has(tile)))
      before = now
      partly += world.map.nodes.filter((node) => {
        const seen = tilesOf(node).filter(({ x, y }) => now.has(y * world.map.width + x)).length
        return seen > 0 && seen < node.w * node.h
      }).length
    }
    check('some were seen in part, so this tested something', partly > 20)
  },

  'marking tiles explored is enough to find what lies there, however they came to be': () => {
    const world = createWorld(4, teamsOf(1))
    const match = matchFrom(world)
    world.teams[0].explored.fill(1)
    match.tick()
    same('all of the map', match.view(BLUE).land, landOf(world.map))
    check('and the other Team has nothing from it', match.view(1 as PlayerId).land.length < landOf(world.map).length / 2)
  },

  'the browser reads nothing off the map it was given but its size and its own Core': () => {
    const world = createWorld(6, teamsOf(1))
    const match = matchFrom(world)
    const view = match.view(BLUE)
    // each with its own list, so neither is remembered from the other
    const whole = knownFrom({ ...view, land: [...view.land] }, world.map)
    const start = knownFrom({ ...view, land: [...view.land] }, match.mapFor(BLUE))
    same('the same map', whole.map, start.map)
    same('the same survey', surveyOf(whole.map), surveyOf(start.map))
  },

  'the same is refused in the dark whatever lies there, and the preview says it first': () => {
    const world = createWorld(12, teamsOf(1))
    const match = matchFrom(world)
    const player = world.players.get(BLUE)!
    player.gold = 1e6
    // with a Storage's reach and a Champion out there, the only thing against it is the dark
    const known = knownFrom(match.view(BLUE), match.mapFor(BLUE))
    const site = { ...known.site(), teamLevel: 4, storages: Array.from({ length: 12 }, (_, i) => ({ x: 200 + i * 250, y: 1000 })), champion: { x: 1600, y: 1000 } }
    const said = new Set<string | null>()
    for (let y = 0; y < world.map.height - 4; y++) {
      for (let x = 0; x < world.map.width - 4; x++) {
        for (const kind of BUILDABLE) {
          const { size } = buildingOf(kind)
          if (tilesOf({ x, y, w: size, h: size }).some((tile) => known.explored(tile.y * world.map.width + tile.x))) continue
          const why = whyNotPlace(site, kind, { x, y })
          if (why?.startsWith('Too far') || why?.includes('talent')) continue
          said.add(why)
        }
      }
    }
    said.delete(null)
    check(`one answer for all of it, not ${[...said].join(', ')}`, said.has("Your Team hasn't been there yet") && [...said].every((why) => !/[Rr]ock|vein|forest|iron|coal/.test(why!)))
  },

  "a building's Order into the dark is answered alike with rocks or a Node there or without": () => {
    const answers = (rocks: Parameters<typeof withRocks>[0]): string => {
      const { world, match } = withRocks(rocks)
      const heard: unknown[] = []
      world.players.get(BLUE)!.gold = 5000
      for (let x = 36; x < 43; x++) {
        for (const kind of ['house', 'tower', 'goldMine', 'storage'] as const) {
          match.send(BLUE, { type: 'build', kind, first: { x, y: 24 }, dir: 0 })
          match.tick()
          heard.push(match.view(BLUE).told)
          match.updateSent()
        }
      }
      return JSON.stringify(heard)
    }
    for (const what of SOLIDS) same(`the same words over ${what}`, answers(what), answers(false))
  },

  'belts are routed as if the dark were open ground': () => {
    const route = (rocks: Parameters<typeof withRocks>[0]) => {
      const { match } = withRocks(rocks)
      const known = knownFrom(match.view(BLUE), match.mapFor(BLUE))
      return layBelts(known.lines(), Array.from({ length: 12 }, (_, i) => ({ x: 34 + i, y: 24 })), null)
    }
    for (const what of SOLIDS) same(`the same line over ${what}`, route(what), route(false))
  },

  'a walk into the dark is planned as if it were open, whatever is there': () => {
    const walk = (rocks: Parameters<typeof withRocks>[0], type: 'move' | 'attackMove', to: Point) => {
      const { world, match } = withRocks(rocks)
      put(champion(world, 0), { x: 900, y: 1000 })
      match.tick()
      match.send(BLUE, { type, to })
      match.tick()
      return { path: champion(world, 0).path, view: match.view(BLUE).you }
    }
    // past the rocks, and right onto them
    for (const to of [{ x: 2300, y: 1000 }, { x: 1580, y: 1000 }]) for (const type of ['move', 'attackMove'] as const) for (const what of SOLIDS) same(`${type} to ${to.x} with ${what}`, walk(what, type, to), walk(false, type, to))
  },

  'and turns aside once rocks or a Node come into sight, and gets there': () => {
    for (const what of SOLIDS) {
      const { world, match } = withRocks(what)
      const it = champion(world, 0)
      put(it, { x: 900, y: 1000 })
      match.tick()
      const to = { x: 2300, y: 1000 }
      match.send(BLUE, { type: 'move', to })
      match.tick()
      const straight = it.path.length
      let turnedAt: number | null = null
      for (let i = 0; i < 40 * 30 && distance(it, to) > 5; i++) {
        match.tick()
        if (turnedAt === null && it.path.length > straight) turnedAt = it.x
      }
      check('it turned before it ran into them', turnedAt !== null && turnedAt < 1500)
      check('it got there', distance(it, to) <= 5)
    }
  },

  'a click onto rocks or a Node nobody knew of ends beside them': () => {
    for (const what of SOLIDS) {
      const { world, match } = withRocks(what)
      const it = champion(world, 0)
      put(it, { x: 900, y: 1000 })
      match.tick()
      match.send(BLUE, { type: 'move', to: { x: 1580, y: 1000 } })
      for (let i = 0; i < 30 * 30; i++) match.tick()
      check('it stopped', it.task.do === 'idle' && it.path.length === 0)
      check(`it is beside them, not at ${Math.round(it.x)},${Math.round(it.y)}`, distance(it, { x: 1580, y: 1000 }) < 120)
    }
  },

  'a line drawn in the dark previews where they will stand, and is the same whatever is there': () => {
    const stand = (rocks: Parameters<typeof withRocks>[0]) => {
      const { world, match } = withRocks(rocks)
      const units = Array.from({ length: 8 }, (_, i) => addBody(world, i % 2 ? 'archer' : 'grunt', 0, BLUE, { x: 700, y: 900 + i * 25 }))
      match.tick()
      const line = { type: 'move', from: { x: 1580, y: 860 }, to: { x: 1580, y: 1140 } } as const
      const ids = units.map(({ id }) => id)
      const shown = placesAlong(knownFrom(match.view(BLUE), match.mapFor(BLUE)), ids, line).standing.map(({ at }) => at)
      match.send(BLUE, { ...line, units: ids })
      match.tick()
      same('the server puts them where the preview did', units.map(({ task }) => ('to' in task ? task.to : null)), shown)
      return shown
    }
    for (const what of SOLIDS) same(`the same places over ${what}`, stand(what), stand(false))
  },

  'computer players know no more than people: something in the dark changes none of their Orders': () => {
    const play = (more: boolean): string => {
      const world = createWorld(9, [{ ...person(0), ai: true }, person(1)])
      if (more) {
        // in the far corner of Red's side, where nobody goes in this time
        const { width, height } = world.map
        world.map.rocks = [...world.map.rocks, { x: width - 3, y: height - 3, w: 2, h: 2 }]
        world.map.nodes = world.map.nodes.filter((node) => node.x < width * 0.8 || node.contested)
        refreshTerrain(world)
      }
      const inner = matchFrom(world)
      const sent: unknown[] = []
      const match = withComputers({ ...inner, send(player, order) { sent.push(order); inner.send(player, order) } }, [{ team: 0, ai: true }, { team: 1, ai: false }], 'normal', 5)
      for (let i = 0; i < ticks(100); i++) match.tick()
      check(`it gave Orders, ${sent.length}`, sent.length > 20)
      return JSON.stringify(sent)
    }
    same('the same Orders', play(true), play(false))
  },

  'computer players go and look: in three minutes a Team knows much more, and finds Camps to fight': () => {
    for (const [seed, size] of [[1, 1], [3, 3]] as const) {
      const setup = teamsOf(size).map((player) => ({ ...player, ai: true }))
      const world = createWorld(seed, setup)
      const match = withComputers(matchFrom(world), setup, 'normal', seed)
      const known = (team: TeamId): number => world.teams[team].explored.reduce((sum, it) => sum + it, 0) / world.teams[team].explored.length
      const before = TEAMS.map(known)
      for (let i = 0; i < ticks(180); i++) match.tick()
      for (const team of TEAMS) {
        check(`map ${seed}, Team ${team}: ${known(team).toFixed(2)} explored, from ${before[team]!.toFixed(2)}`, known(team) > before[team]! + 0.12)
        check(`map ${seed}, Team ${team}: a Camp`, world.teams[team].map.camps.length > 0)
      }
    }
  },
}

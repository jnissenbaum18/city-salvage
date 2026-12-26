import { TEAMS, type PlayerId } from '../src/sim/basics.ts'
import { WORLD } from '../src/sim/content/map.ts'
import { BUILDINGS, UNITS } from '../src/sim/content/units.ts'
import { createTerrain, tileAt, tileCentre, TILES } from '../src/sim/map/terrain.ts'
import { matchFrom } from '../src/sim/match.ts'
import { createRandom } from '../src/sim/random.ts'
import { viewFor } from '../src/sim/view.ts'
import { away, champion, check, MIDDLE, openWorld, person, put, same, type Scenarios } from './harness.ts'

const BLUE = 0 as PlayerId
const RED = 1 as PlayerId

export const vision: Scenarios = {
  "a Team sees exactly the tiles within its own things' sight": () => {
    const random = createRandom(5)
    for (let round = 0; round < 40; round++) {
      const world = openWorld([person(0), person(0), person(1), person(1)])
      for (let i = 0; i < 4; i++) put(champion(world, i), { x: random.whole(20, WORLD.width - 20), y: random.whole(20, WORLD.height - 20) })
      matchFrom(world)
      for (const team of TEAMS) {
        const eyes = [...world.entities.values()].filter((e) => e.team === team)
        for (let tile = 0; tile < TILES; tile++) {
          const centre = tileCentre(tile)
          const expected = eyes.some((e) => away(e, centre) < (e.kind === 'core' ? BUILDINGS.core.sight : UNITS.champion.sight))
          if ((world.teams[team].visible[tile] === 1) !== expected) throw new Error(`Team ${team} is wrong about tile ${tile}`)
        }
      }
    }
  },

  'both Teams have sight, and neither is special': () => {
    const world = openWorld()
    matchFrom(world)
    const count = (team: 0 | 1) => world.teams[team].visible.reduce((sum, v) => sum + v, 0)
    check('Blue sees', count(0) > 100)
    same('Red sees as much', count(1), count(0))
  },

  'the other Team is hidden at the start': () => {
    const world = openWorld()
    matchFrom(world)
    for (const player of [BLUE, RED]) {
      const view = viewFor(world, player)
      check('only its own', view.entities.every((e) => e.team === view.you.team))
      same('its Core and Champion', view.entities.length, 2)
    }
  },

  'an enemy in sight is shown, to both of them': () => {
    const world = openWorld()
    put(champion(world, 0), MIDDLE)
    put(champion(world, 1), { x: MIDDLE.x + 200, y: MIDDLE.y })
    matchFrom(world)
    check('Blue sees Red', viewFor(world, BLUE).entities.some((e) => e.id === champion(world, 1).id))
    check('Red sees Blue', viewFor(world, RED).entities.some((e) => e.id === champion(world, 0).id))
  },

  'just outside sight is hidden': () => {
    const world = openWorld()
    put(champion(world, 0), MIDDLE)
    put(champion(world, 1), { x: MIDDLE.x + 380, y: MIDDLE.y })
    matchFrom(world)
    check('hidden', !viewFor(world, BLUE).entities.some((e) => e.id === champion(world, 1).id))
  },

  'teammates share sight': () => {
    const world = openWorld([person(0), person(0), person(1)])
    put(champion(world, 1), MIDDLE)
    put(champion(world, 2), { x: MIDDLE.x + 150, y: MIDDLE.y })
    matchFrom(world)
    check("seen through a teammate", viewFor(world, BLUE).entities.some((e) => e.id === champion(world, 2).id))
  },

  "rocks don't block sight": () => {
    const world = openWorld()
    world.map.rocks = [{ x: 41, y: 22, w: 1, h: 6 }]
    world.terrain = createTerrain(world.map)
    put(champion(world, 0), MIDDLE)
    put(champion(world, 1), { x: MIDDLE.x + 140, y: MIDDLE.y })
    matchFrom(world)
    check('seen over rock', viewFor(world, BLUE).entities.some((e) => e.id === champion(world, 1).id))
  },

  'ground stays explored after leaving it, but not visible': () => {
    const world = openWorld()
    const it = champion(world, 0)
    put(it, MIDDLE)
    const match = matchFrom(world)
    put(it, { x: 300, y: 300 })
    match.tick()
    const view = viewFor(world, BLUE)
    const tile = tileAt(MIDDLE)
    check('explored', view.explored.includes(tile))
    check('not visible', !view.visible.includes(tile))
  },
}

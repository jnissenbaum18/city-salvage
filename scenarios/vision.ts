import { TEAMS, type PlayerId } from '../src/sim/basics.ts'
import { MAP } from '../src/sim/content/map.ts'
import { worldSize } from '../src/sim/map/shape.ts'
import { kindOf } from '../src/sim/content/kinds.ts'
import { tileAt, tileCentre, tileCount } from '../src/sim/map/terrain.ts'
import { matchFrom } from '../src/sim/match.ts'
import { createRandom } from '../src/sim/random.ts'
import { viewFor } from '../src/sim/view.ts'
import { refreshTerrain } from '../src/sim/world.ts'
import { away, champion, check, MID, MIDDLE, openWorld, person, put, same, type Scenarios } from './harness.ts'

const WORLD = worldSize(MAP)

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
        for (let tile = 0; tile < tileCount(MAP); tile++) {
          const centre = tileCentre(MAP, tile)
          const expected = eyes.some((e) => away(e, centre) < (kindOf(e.kind).sight))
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

  'both Teams find each other and their Cores from the same distance': () => {
    for (const step of [0, 5, 10, 20, 25]) {
      for (let back = 300; back < 520; back++) {
        const world = openWorld()
        const core = world.entities.get(world.teams[1].core)!
        const at = { x: core.x - back, y: core.y + step }
        put(champion(world, 0), at)
        put(champion(world, 1), { x: WORLD.width - at.x, y: WORLD.height - at.y })
        matchFrom(world)
        const sees = (player: PlayerId, id: number) => viewFor(world, player).entities.some((e) => e.id === id)
        same(`Core, ${back} back`, sees(BLUE, world.teams[1].core), sees(RED, world.teams[0].core))
      }
    }
    for (let back = 250; back < 400; back++) {
      for (const y of [MIDDLE.y, MIDDLE.y + 10, MIDDLE.y + 20]) {
        const world = openWorld()
        put(champion(world, 0), { x: MIDDLE.x - back / 2, y })
        put(champion(world, 1), { x: MIDDLE.x + back / 2, y: MIDDLE.y * 2 - y })
        matchFrom(world)
        const sees = (player: PlayerId, other: number) => viewFor(world, player).entities.some((e) => e.id === champion(world, other).id)
        same(`Champion, ${back} away`, sees(BLUE, 1), sees(RED, 0))
      }
    }
  },

  'a building is seen as soon as any tile of it is': () => {
    const world = openWorld()
    const core = world.entities.get(world.teams[1].core)!
    put(champion(world, 0), { x: core.x - 380, y: core.y + 20 })
    matchFrom(world)
    check('its edge is enough', viewFor(world, BLUE).entities.some((e) => e.id === core.id))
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
    world.map.rocks = [{ x: MID.x + 1, y: MID.y - 3, w: 1, h: 6 }]
    refreshTerrain(world)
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
    const tile = tileAt(MAP, MIDDLE)
    check('explored', view.explored.includes(tile))
    check('not visible', !view.visible.includes(tile))
  },
}

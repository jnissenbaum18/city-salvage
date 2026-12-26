// The PvP guard: people on both Teams, failing if either is sent something it can't see.

import { TEAMS, type Point, type TeamId } from '../src/sim/basics.ts'
import { MAP } from '../src/sim/content/map.ts'
import { worldSize } from '../src/sim/map/shape.ts'
import { BODIES, BUILDINGS } from '../src/sim/content/kinds.ts'
import { tileCentre, tileCount } from '../src/sim/map/terrain.ts'
import { createRandom } from '../src/sim/random.ts'
import { createWorld, type Entity, type World } from '../src/sim/world.ts'
import { away, champion, check, MIDDLE, person, put, same, startServer, type Scenarios } from './harness.ts'

const WORLD = worldSize(MAP)

/** Worked out here from the rule itself, without the game's own vision code. */
function maySee(world: World, team: TeamId, it: Entity): boolean {
  const centres: Point[] = []
  // a body's tiles are the ones touching its centre, a building's are all of its own
  const reach = it.kind === 'core' ? (BUILDINGS.core.size * MAP.tile) / 2 - MAP.tile / 2 : MAP.tile / 2
  for (let tile = 0; tile < tileCount(MAP); tile++) {
    const centre = tileCentre(MAP, tile)
    if (Math.abs(centre.x - it.x) <= reach && Math.abs(centre.y - it.y) <= reach) centres.push(centre)
  }
  const eyes = [...world.entities.values()].filter((e) => e.team === team)
  return centres.some((centre) => eyes.some((e) => away(e, centre) < (e.kind === 'core' ? BUILDINGS.core.sight : BODIES.champion.sight)))
}

/** What each Team receives when the other does `act` out of its sight. */
function watched(watcher: TeamId, act: (step: number) => Point | null): string[] {
  const game = startServer((players) => createWorld(11, players))
  const { blue, red } = game.duel()
  const [watching, acting] = watcher === 0 ? [blue, red] : [red, blue]
  for (let step = 0; step < 40; step++) {
    const to = act(step)
    if (to) acting.say({ type: 'order', order: { type: 'move', to } })
    game.update()
  }
  return watching.wire
}

const keysIn = (value: unknown): string[] =>
  typeof value === 'object' && value !== null ? Object.entries(value).flatMap(([key, inside]) => [key, ...keysIn(inside)]) : []

export const leaks: Scenarios = {
  'what the other Team does out of sight changes not one byte of what is sent': () => {
    for (const watcher of TEAMS) {
      const home = watcher === 0 ? { x: 2700, y: 700 } : { x: 500, y: 1300 }
      const still = watched(watcher, () => null)
      const busy = watched(watcher, (step) => ({ x: home.x + Math.cos(step) * 90, y: home.y + Math.sin(step) * 90 }))
      same(`messages to Team ${watcher}`, busy, still)
    }
  },

  'in long random matches, nothing is ever sent that the Team cannot see': () => {
    for (let seed = 0; seed < 12; seed++) {
      const game = startServer((players) => createWorld(seed, players))
      const { blue, red, world } = game.duel()
      const random = createRandom(seed + 77)
      let met = 0
      for (let step = 0; step < 600; step++) {
        for (const client of [blue, red]) {
          if (step % 25 !== 0) continue
          const to = random.next() < 0.6
            ? { x: MIDDLE.x + random.whole(-250, 250), y: MIDDLE.y + random.whole(-250, 250) }
            : { x: random.whole(0, WORLD.width), y: random.whole(0, WORLD.height) }
          client.say({ type: 'order', order: { type: 'move', to } })
        }
        game.update()
        for (const client of [blue, red]) {
          const team = client.view.you.team
          const allowed = [...world.entities.values()].filter((e) => e.team === team || maySee(world, team, e)).map((e) => e.id).sort((a, b) => a - b)
          same(`map ${seed}, update ${step}, Team ${team}`, client.view.entities.map((e) => e.id), allowed)
          // and in the raw message, not just the View built from it
          const last = client.messages[client.messages.length - 1]
          if (last?.type === 'changes') for (const e of last.changes.entities ?? []) check('only allowed ids on the wire', allowed.includes(e.id))
          if (allowed.length > 2) met++
        }
      }
      if (seed === 0) check('the Teams met, so this tested something', met > 0)
    }
  },

  "nobody is sent another Player's destination or path": () => {
    const game = startServer()
    const { blue, red, world } = game.duel()
    put(champion(world, 0), MIDDLE)
    put(champion(world, 1), { x: MIDDLE.x + 100, y: MIDDLE.y })
    red.say({ type: 'order', order: { type: 'move', to: { x: MIDDLE.x + 123, y: MIDDLE.y + 177 } } })
    game.update()
    check('Blue can see Red', blue.sees(champion(world, 1).id))
    same('Blue has no destination', blue.view.you.destination, null)
    check('Red has its own', red.view.you.destination !== null)
    for (const seen of blue.view.entities) same('only public fields', Object.keys(seen).sort(), ['facing', 'id', 'kind', 'owner', 'team', 'x', 'y'])
  },

  "a teammate's destination isn't sent either": () => {
    const game = startServer()
    const a = game.connect('A', 0)
    a.say({ type: 'setSeat', team: 0, seat: 1, kind: 'open' })
    const b = game.connect('B', 0)
    a.say({ type: 'start' })
    b.say({ type: 'order', order: { type: 'move', to: MIDDLE } })
    game.update()
    same('A', a.view.you.destination, null)
    check('B', b.view.you.destination !== null)
  },

  'the seed, tokens and rules state are never sent': () => {
    const game = startServer()
    const { blue, red } = game.duel()
    game.update()
    for (const client of [blue, red]) {
      for (const message of client.messages)
        for (const key of ['seed', 'token', 'tokens', 'terrain', 'teams', 'path', 'heldUp'])
          check(`no ${key}`, !keysIn(message).includes(key))
      check('no secret', !client.wire.some((text) => text.includes('secret-')))
    }
  },

  'someone waiting outside the match is sent nothing from it': () => {
    const game = startServer()
    game.duel()
    const late = game.connect('Late')
    game.run(30)
    check('no map or View', late.messages.every((m) => m.type === 'joined' || m.type === 'lobby'))
  },

  'a person can only order their own Champion': () => {
    const game = startServer(() => createWorld(11, [person(0), person(1)]))
    const { blue, world } = game.duel()
    const red = champion(world, 1)
    const before = { x: red.x, y: red.y }
    blue.raw(JSON.stringify({ type: 'order', order: { type: 'move', to: MIDDLE, player: 1, champion: red.id } }))
    game.update()
    same("Red hasn't moved", { x: red.x, y: red.y }, before)
    same('nor been told to', red.destination, null)
  },
}

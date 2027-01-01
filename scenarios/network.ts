import type { EntityId, PlayerId } from '../src/sim/basics.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { searches } from '../src/sim/map/paths.ts'
import { matchFrom } from '../src/sim/match.ts'
import { MAP } from '../src/sim/content/map.ts'
import { worldSize } from '../src/sim/map/shape.ts'
import { parseToServer } from '../src/protocol.ts'
import { createRandom } from '../src/sim/random.ts'
import { viewFor } from '../src/sim/view.ts'
import { addBody, createWorld, type Body } from '../src/sim/world.ts'
import { check, person, same, startServer, type Scenarios } from './harness.ts'

const WORLD = worldSize(MAP)

export const network: Scenarios = {
  "changes rebuild exactly the server's View, at every update": () => {
    const game = startServer((players) => createWorld(23, players))
    const { blue, red, world } = game.duel()
    const random = createRandom(4)
    for (let step = 0; step < 500; step++) {
      if (step % 20 === 0)
        for (const client of [blue, red]) client.say({ type: 'order', order: { type: 'move', to: { x: random.whole(0, WORLD.width), y: random.whole(0, WORLD.height) } } })
      game.update()
      // events belong to one update, and the server has just cleared them
      same('Blue', { ...blue.view, events: [] }, viewFor(world, 0 as PlayerId))
      same('Red', { ...red.view, events: [] }, viewFor(world, 1 as PlayerId))
    }
  },

  'the whole View is sent once, then only changes': () => {
    const game = startServer()
    const { blue } = game.duel()
    game.run(90)
    same('whole Views', blue.messages.filter((m) => m.type === 'view').length, 1)
    same('updates', blue.messages.filter((m) => m.type === 'changes').length, 30)
  },

  'nothing happening costs almost nothing': () => {
    const game = startServer()
    const { blue } = game.duel()
    game.update()
    game.update()
    check('under 60 bytes', blue.wire[blue.wire.length - 1]!.length < 60)
  },

  'bad messages are refused': () => {
    const bad = [
      '', 'null', '[]', '{', '7', '{"type":"constructor"}', '{"type":"__proto__"}', '{"type":{"toString":1}}',
      '{"type":"order","order":{"type":"move","to":{"x":-1,"y":4}}}',
      '{"type":"order","order":{"type":"move","to":{"x":1e999,"y":4}}}',
      '{"type":"order","order":{"type":"move"}}',
      '{"type":"order","order":{"type":"fly"}}',
      '{"type":"setSeat","team":2,"seat":0,"kind":"ai"}',
      '{"type":"setSeat","team":0,"seat":5,"kind":"ai"}',
      '{"type":"setSeat","team":0,"seat":0,"kind":{"toString":1}}',
      '{"type":"join","room":"r","token":"t","name":"","team":null}',
    ]
    for (const text of bad) same(text, parseToServer(text), null)
  },

  'an Order off the map being played is ignored': () => {
    const game = startServer()
    const { blue } = game.duel()
    blue.say({ type: 'order', order: { type: 'move', to: { x: WORLD.width + 1, y: 400 } } })
    game.update()
    same('no destination', blue.view.you.destination, null)
  },

  'a flood from one connection is cut short, and it can speak again after': () => {
    const game = startServer()
    const blue = game.connect('Blue', 0)
    const before = blue.messages.length
    for (let i = 0; i < 5000; i++) blue.say({ type: 'name', name: `Blue${i}` })
    const heard = blue.messages.length - before
    check(`cut short, not ${heard}`, heard <= TUNING.limits.messageBurst)
    game.run(30)
    blue.say({ type: 'name', name: 'Later' })
    check('heard again', blue.state.lobby?.members.some((member) => member.name === 'Later') === true)
  },

  'of overlapping Orders to move, each Unit follows only the last naming it, for one search': () => {
    const world = createWorld(3, [person(0), person(1)])
    const match = matchFrom(world)
    const core = world.entities.get(world.teams[0].core)!
    const { forward } = world.teams[0]
    const army: EntityId[] = []
    for (let i = 0; i < 24; i++) army.push(addBody(world, 'grunt', 0, 0 as PlayerId, { x: core.x + forward * (80 + (i % 6) * 22), y: core.y - 140 + i * 4 }).id)
    const to = (i: number) => ({ x: WORLD.width / 2 + i * 5, y: 100 + i * 9 })
    for (let i = 0; i < 16; i++) match.send(0 as PlayerId, { type: 'move', to: to(i), units: army.filter((_, at) => at !== i) })
    const before = searches.fields
    match.tick()
    const fields = searches.fields - before
    check(`${fields} searches`, fields <= 1)
    const tasks = army.map((id) => (world.entities.get(id) as Body).task)
    check('all on their way', tasks.every((task) => task.do === 'move'))
    // the one left out of the last Order follows the one before
    const near15 = tasks.filter((task) => task.do === 'move' && Math.abs(task.to.y - to(15).y) <= 120).length
    check(`${near15} of 24 follow the last`, near15 >= 23)
  },

  'a later attack-move leaves Builders on the move they were given': () => {
    const world = createWorld(3, [person(0), person(1)])
    const match = matchFrom(world)
    const core = world.entities.get(world.teams[0].core)!
    const builder = addBody(world, 'builder', 0, 0 as PlayerId, { x: core.x, y: core.y - 140 })
    const grunt = addBody(world, 'grunt', 0, 0 as PlayerId, { x: core.x, y: core.y - 170 })
    const units = [builder.id, grunt.id]
    match.send(0 as PlayerId, { type: 'move', to: { x: core.x, y: core.y - 220 }, units })
    match.send(0 as PlayerId, { type: 'attackMove', to: { x: core.x, y: core.y - 300 }, units: [grunt.id, builder.id, 7 as EntityId] })
    match.tick()
    same('Builder', builder.task.do, 'move')
    same('Grunt', grunt.task.do, 'attackMove')
  },

  'bad messages do not disturb a match': () => {
    const game = startServer()
    const { blue } = game.duel()
    for (const text of ['{', 'null', '{"type":"order","order":7}']) blue.raw(text)
    game.update()
    check('still playing', blue.view.tick > 0)
  },
}

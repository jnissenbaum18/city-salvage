import type { PlayerId } from '../src/sim/basics.ts'
import { MAP } from '../src/sim/content/map.ts'
import { worldSize } from '../src/sim/map/shape.ts'
import { parseToServer } from '../src/protocol.ts'
import { createRandom } from '../src/sim/random.ts'
import { viewFor } from '../src/sim/view.ts'
import { createWorld } from '../src/sim/world.ts'
import { check, same, startServer, type Scenarios } from './harness.ts'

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

  'bad messages do not disturb a match': () => {
    const game = startServer()
    const { blue } = game.duel()
    for (const text of ['{', 'null', '{"type":"order","order":7}']) blue.raw(text)
    game.update()
    check('still playing', blue.view.tick > 0)
  },
}

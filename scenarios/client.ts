import { createCamera, insideMap, lookAt, toWorld, useMap } from '../src/client/camera.ts'
import { createControls } from '../src/client/controls.ts'
import { createMotion } from '../src/client/motion.ts'
import { createSelection } from '../src/client/selection.ts'
import { EDGE_BAND, edgePush } from '../src/client/edges.ts'
import { isSimple, onRestyle, useSimple } from '../src/client/stamps.ts'
import { shade } from '../src/client/paint.ts'
import { extendDrag, startPlacing } from '../src/client/placing.ts'
import { parseToServer } from '../src/protocol.ts'
import { createRandom } from '../src/sim/random.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { worldSize } from '../src/sim/map/shape.ts'
import { createWorld } from '../src/sim/world.ts'
import { check, person, same, type Scenarios } from './harness.ts'
import { BLUE, yard } from './yard.ts'

const THREE_EACH = [person(0), person(0), person(0), person(1), person(1), person(1)]

export const client: Scenarios = {
  'edge scrolling pushes toward each edge and corner': () => {
    const at = (x: number, y: number) => edgePush({ x, y }, 800, 600)
    same('left', at(0, 300), { x: -1, y: 0 })
    same('right', at(799, 300), { x: 1, y: 0 })
    same('top', at(400, 0), { x: 0, y: -1 })
    same('bottom', at(400, 599), { x: 0, y: 1 })
    same('corner', at(799, 599), { x: 1, y: 1 })
  },

  'every drag the browser can make is a line the server takes': () => {
    const random = createRandom(12)
    const yards = [yard(), yard(THREE_EACH)] // on a map of each size
    for (let drag = 0; drag < 400; drag++) {
      const it = yards[drag >> 1 & 1]!
      const known = knownFrom(it.match.view(BLUE), it.world.map)
      const { width, height, tile } = it.world.map
      const placing = startPlacing(drag % 2 ? 'belt' : 'wall')
      // jumps, turns back, crosses itself, and leaves the map, as a fast mouse does
      for (let i = 0; i < random.whole(1, 12); i++)
        extendDrag(known, placing, { x: random.whole(-90, width * tile + 90), y: random.whole(-90, height * tile + 90) })
      const path = placing.path!
      const said = it.ask({ type: 'line', kind: placing.kind, path, turn: null })
      check(`drag ${drag} of ${path.length} tiles`, !said.includes('A line goes one tile at a time') && !said.includes('Off the map'))
      const message = JSON.stringify({ type: 'order', order: { type: 'line', kind: placing.kind, path, turn: null } })
      check(`drag ${drag} fits in a message`, parseToServer(message) !== null)
    }
  },

  'the screen can be moved to every edge of a map of either size, and only a little past it': () => {
    for (const [width, height] of [[1030, 458], [1920, 1080]] as const) {
      for (const players of [[person(0), person(1)], THREE_EACH]) {
        const { map } = createWorld(4, players)
        const world = worldSize(map)
        const camera = { ...createCamera(), width, height }
        useMap(camera, map)
        same('it starts at the middle', [camera.x, camera.y], [world.width / 2, world.height / 2])
        for (const [x, y] of [[0, 0], [world.width, 0], [0, world.height], [world.width, world.height]] as const) {
          // as a click on the minimap's corner, or scrolling for as long as you like
          lookAt(camera, insideMap(camera, { x: x * 3 - 500, y: y * 3 - 500 }))
          const [from, to] = [toWorld(camera, { x: 0, y: 0 }), toWorld(camera, { x: width, y: height })]
          check(`${x},${y} of ${map.width} by ${map.height} is on a screen ${width} wide`, from.x <= x && x <= to.x && from.y <= y && y <= to.y)
          check('not far past it', Math.abs((x ? to.x : from.x) - x) <= 300 && Math.abs((y ? to.y : from.y) - y) <= 300)
        }
      }
    }
  },

  'choosing a building closes the Build menu, by click or by letter, and keeps placing': () => {
    const it = yard()
    const known = knownFrom(it.match.view(BLUE), it.world.map)
    const nothing = (): void => {}
    const controls = createControls({
      known: () => known, camera: createCamera(), motion: createMotion(), selection: createSelection(), send: nothing, say: nothing,
    })
    const choices = { click: () => controls.startPlace('house'), letter: () => void controls.letter('h', false) }
    for (const [how, choose] of Object.entries(choices)) {
      controls.reset()
      controls.toggleMenu('build')
      choose()
      same(`${how}: closed`, controls.menu(), null)
      same(`${how}: placing`, controls.mode()?.aim, 'place')
    }
  },

  'every color a shape is given can be shaded, short ones too': () => {
    same('as it is', shade('#3f8ae0', 1), '#3f8ae0')
    same('short', shade('#fff', 1), '#ffffff')
    same('darker', shade('#fff', 0.5), '#808080')
    same('no further than white', shade('#808080', 9), '#ffffff')
  },

  'changing to simple graphics tells what was painted once to paint again, and only on a change': () => {
    let told = 0
    onRestyle(() => { told++ })
    same('shaded at first', isSimple(), false)
    useSimple(false)
    same('no change', told, 0)
    useSimple(true)
    same('simple', [isSimple(), told], [true, 1])
    useSimple(false)
    same('and back', [isSimple(), told], [false, 2])
  },

  'edge scrolling does nothing inside the edge band': () => {
    same('just inside', edgePush({ x: EDGE_BAND, y: EDGE_BAND }, 800, 600), { x: 0, y: 0 })
    same('middle', edgePush({ x: 400, y: 300 }, 800, 600), { x: 0, y: 0 })
  },
}

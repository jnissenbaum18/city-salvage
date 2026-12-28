import { createCamera } from '../src/client/camera.ts'
import { createControls } from '../src/client/controls.ts'
import { createMotion } from '../src/client/motion.ts'
import { createSelection } from '../src/client/selection.ts'
import { EDGE_BAND, edgePush } from '../src/client/edges.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { same, type Scenarios } from './harness.ts'
import { BLUE, yard } from './yard.ts'

export const client: Scenarios = {
  'edge scrolling pushes toward each edge and corner': () => {
    const at = (x: number, y: number) => edgePush({ x, y }, 800, 600)
    same('left', at(0, 300), { x: -1, y: 0 })
    same('right', at(799, 300), { x: 1, y: 0 })
    same('top', at(400, 0), { x: 0, y: -1 })
    same('bottom', at(400, 599), { x: 0, y: 1 })
    same('corner', at(799, 599), { x: 1, y: 1 })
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

  'edge scrolling does nothing inside the edge band': () => {
    same('just inside', edgePush({ x: EDGE_BAND, y: EDGE_BAND }, 800, 600), { x: 0, y: 0 })
    same('middle', edgePush({ x: 400, y: 300 }, 800, 600), { x: 0, y: 0 })
  },
}

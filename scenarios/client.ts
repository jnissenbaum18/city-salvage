import { createCamera } from '../src/client/camera.ts'
import { createControls } from '../src/client/controls.ts'
import { createMotion } from '../src/client/motion.ts'
import { createSelection } from '../src/client/selection.ts'
import { EDGE_BAND, edgePush } from '../src/client/edges.ts'
import { isSimple, onRestyle, useSimple } from '../src/client/stamps.ts'
import { shade } from '../src/client/paint.ts'
import { extendDrag, startPlacing } from '../src/client/placing.ts'
import { TALENT_ICONS } from '../src/client/talent-icons.ts'
import { TALENT_LABELS } from '../src/client/talent-labels.ts'
import { lineOf, placesOf, TILE, TREE_WIDTH, treeHeight } from '../src/client/tree-shape.ts'
import { stateOf, talentByNumber, treesFor } from '../src/client/tree.ts'
import { parseToServer } from '../src/protocol.ts'
import { HEROES } from '../src/sim/content/heroes.ts'
import { BRANCHES, stepsOf } from '../src/sim/content/talents.ts'
import { createRandom } from '../src/sim/random.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { whyNotBuy } from '../src/sim/shared/talents.ts'
import { check, same, type Scenarios } from './harness.ts'
import { BLUE, yard } from './yard.ts'

export const client: Scenarios = {
  'with a Role you see only its own talent tree, and without one all three': () => {
    for (const branch of BRANCHES) same(branch, treesFor(branch), [branch])
    same('no Role', treesFor(null), BRANCHES)
  },

  'no two talents on a tree look the same': () => {
    for (const hero of HEROES) for (const branch of BRANCHES) {
      const pictures = stepsOf(hero, branch).flatMap(({ options }) => options.map(({ id }) => JSON.stringify([TALENT_ICONS[id], TALENT_LABELS[id]])))
      same(`${hero} ${branch}`, new Set(pictures).size, pictures.length)
    }
  },

  'a number under a talent is one that it says': () => {
    const spelled: Record<string, string> = { half: '50', quarter: '25', fifth: '20', three: '3', twice: '2', two: '2', once: '1' }
    for (const hero of HEROES) for (const branch of BRANCHES) for (const { options } of stepsOf(hero, branch)) for (const { id, about } of options) {
      const said = [...about.matchAll(/[\d.]*\d/g)].map(String).concat(Object.keys(spelled).filter((word) => about.toLowerCase().includes(word)).map((word) => spelled[word]!))
      const number = TALENT_LABELS[id].text.match(/[\d.]*\d/)?.[0]
      check(`${id}: ${TALENT_LABELS[id].text}`, !number || said.includes(number))
    }
  },

  'talents on a tree never overlap or leave it, however many Steps it has': () => {
    for (let steps = 1; steps <= 12; steps++) for (const single of [-1, 0, steps - 1, 2]) {
      const places = placesOf(Array.from({ length: steps }, (_, step) => (step === single ? 1 : 2))).flat()
      places.forEach((a, i) => {
        check(`${steps} steps, ${i} inside`, a.x > TILE / 2 && a.x < TREE_WIDTH - TILE / 2 && a.y > TILE / 2 && a.y < treeHeight(steps) - TILE / 2)
        for (const b of places.slice(i + 1)) check(`${steps} steps, ${i} apart`, Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) > TILE + 10)
      })
    }
  },

  'your way through the tree is lit, and leads on to the next choice only': () => {
    same('lines', [lineOf(true, true, false), lineOf(true, false, true), lineOf(false, false, true), lineOf(true, false, false), lineOf(false, false, false)], ['path', 'open', 'dark', 'dark', 'dark'])
  },

  'the talent tree shows what you have, gave up, can buy, are short for, and have to wait for': () => {
    const it = yard()
    const picks = ['drill'] as const
    const state = (id: Parameters<typeof stateOf>[1], step: number, points: number) => stateOf(picks, id, step, 1, whyNotBuy(it.player().hero, picks, points, id))
    same('states', [state('drill', 0, 1), state('looters', 0, 1), state('giants', 1, 1), state('giants', 1, 0), state('outriders', 2, 9)], ['got', 'gone', 'can', 'next', 'far'])
  },

  '1 and 2 are the next choice on the tree in view': () => {
    const it = yard()
    it.learn(BLUE, 'drill')
    const known = knownFrom(it.match.view(BLUE), it.world.map)
    same('Army', [1, 2, 3].map((choice) => talentByNumber(known, 'army', choice)), ['giants', 'archers', null])
    same('Engineer', [1, 2].map((choice) => talentByNumber(known, 'engineer', choice)), ['bigCrew', 'thrifty'])
  },

  'edge scrolling pushes toward each edge and corner': () => {
    const at = (x: number, y: number) => edgePush({ x, y }, 800, 600)
    same('left', at(0, 300), { x: -1, y: 0 })
    same('right', at(799, 300), { x: 1, y: 0 })
    same('top', at(400, 0), { x: 0, y: -1 })
    same('bottom', at(400, 599), { x: 0, y: 1 })
    same('corner', at(799, 599), { x: 1, y: 1 })
  },

  'every drag the browser can make is a line the server takes': () => {
    const it = yard()
    const known = knownFrom(it.match.view(BLUE), it.world.map)
    const random = createRandom(12)
    const { width, height, tile } = it.world.map
    for (let drag = 0; drag < 400; drag++) {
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

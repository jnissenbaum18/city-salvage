import { createCamera, insideMap, lookAt, toWorld, useMap } from '../src/client/camera.ts'
import { createControls } from '../src/client/controls.ts'
import { createMotion } from '../src/client/motion.ts'
import { createSelection } from '../src/client/selection.ts'
import { EDGE_BAND, edgePush } from '../src/client/edges.ts'
import { isSimple, onRestyle, useSimple } from '../src/client/stamps.ts'
import { shade } from '../src/client/paint.ts'
import { extendDrag, startPlacing } from '../src/client/placing.ts'
import { offersFor, queueOf } from '../src/client/commands.ts'
import { TALENT_ICONS } from '../src/client/talent-icons.ts'
import { TALENT_LABELS } from '../src/client/talent-labels.ts'
import { trainingOf } from '../src/client/training.ts'
import { lineOf, placesOf, TILE, TREE_WIDTH, treeHeight } from '../src/client/tree-shape.ts'
import { stateOf, talentByNumber, treesFor } from '../src/client/tree.ts'
import { parseToServer } from '../src/protocol.ts'
import type { PlayerId } from '../src/sim/basics.ts'
import { HEROES } from '../src/sim/content/heroes.ts'
import type { BodyKind } from '../src/sim/content/kinds.ts'
import { BRANCHES, stepsOf } from '../src/sim/content/talents.ts'
import { worldSize } from '../src/sim/map/shape.ts'
import type { Order } from '../src/sim/orders.ts'
import { createRandom } from '../src/sim/random.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { whyNotBuy } from '../src/sim/shared/talents.ts'
import { giveRelic } from '../src/sim/systems/shop.ts'
import { createWorld } from '../src/sim/world.ts'
import { check, person, same, type Scenarios } from './harness.ts'
import { BLUE, yard } from './yard.ts'

const THREE_EACH = [person(0), person(0), person(0), person(1), person(1), person(1)]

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

  'the Army menu trains without a Barracks, and at the Core if that is selected': () => {
    const it = yard()
    const known = () => knownFrom(it.match.view(BLUE), it.world.map)
    same('nothing in the way', offersFor(known()).find((offer) => offer.kind === 'grunt')?.short, null)
    const barracks = it.stand('barracks', it.spot(1, 0))
    const sent: Order[] = []
    const selection = createSelection()
    const controls = createControls({
      known, camera: createCamera(), motion: createMotion(), selection, send: (order) => void sent.push(order), say: () => {},
    })
    const core = it.world.teams[0].core
    for (const chosen of [[], [core], [barracks.id], [it.world.teams[1].core]]) {
      selection.set(chosen)
      controls.train('grunt', false)
    }
    same('where', sent.map((order) => order.type === 'train' && (order.at ?? null)), [null, core, barracks.id, null])
  },

  "Shift and a letter uses the Relic with that key, and means what it always did without one": () => {
    const it = yard()
    const known = () => knownFrom(it.match.view(BLUE), it.world.map)
    const sent: Order[] = []
    const said: string[] = []
    const controls = createControls({
      known, camera: createCamera(), motion: createMotion(), selection: createSelection(), send: (order) => void sent.push(order), say: (text) => void said.push(text),
    })
    const mouse = { x: 400, y: 300 }
    same('not held', [controls.relicLetter('q', mouse), sent.length], [false, 0])
    for (const relic of ['flask', 'blinkStone'] as const) giveRelic(it.world, it.player(), relic, 0)
    same('held', [controls.relicLetter('q', mouse), controls.relicLetter('e', mouse), controls.relicLetter('w', mouse)], [true, true, false])
    same('used', sent.map((order) => order.type === 'useRelic' && order.relic), ['flask', 'blinkStone'])
    it.player().relicReady.flask = it.world.tick + 100
    controls.relicLetter('q', mouse)
    same('it has to wait', [sent.length, said.length], [2, 1])
    controls.castButton('blinkStone')
    same('its button asks where', controls.mode(), { aim: 'cast', by: 'blinkStone' })
  },

  'the shop and the talent tree are never open at once': () => {
    const it = yard()
    const known = knownFrom(it.match.view(BLUE), it.world.map)
    const controls = createControls({
      known: () => known, camera: createCamera(), motion: createMotion(), selection: createSelection(), send: () => {}, say: () => {},
    })
    const open = () => [controls.treeOpen(), controls.shopOpen()]
    controls.toggleTree()
    controls.toggleShop()
    same('the shop', open(), [false, true])
    controls.toggleTree()
    same('the tree', open(), [true, false])
    controls.toggleShop()
    controls.cancel()
    same('neither', open(), [false, false])
  },

  "a queue shows what's training, then what waits, with several in a row as one": () => {
    const [me, mate] = [0, 1] as PlayerId[]
    const job = (id: number, kind: BodyKind, by = me!, training = false) => ({ id, kind, by, left: 5, training })
    const { training, waiting } = queueOf([job(1, 'grunt', me, true), job(2, 'grunt'), job(3, 'grunt'), job(4, 'archer', me, true), job(5, 'grunt', mate), job(6, 'grunt')])
    same('training', training.map(({ id }) => id), [1, 4])
    same('waiting', waiting, [{ kind: 'grunt', by: me, ids: [2, 3] }, { kind: 'grunt', by: mate, ids: [5] }, { kind: 'grunt', by: me, ids: [6] }])
  },

  'the strip shows one row for each kind at each place, with how many wait behind it': () => {
    const it = yard()
    const core = it.world.teams[0].core
    same('nothing yet', trainingOf(it.match.view(BLUE)), [])
    it.learn(0, 'archers')
    const barracks = it.stand('barracks', it.spot(1, 0)).id
    it.stand('barracks', it.spot(1, 5), 0, 1)
    for (const kind of ['grunt', 'grunt', 'archer', 'grunt'] as const) it.ask({ type: 'train', kind, at: core })
    for (const kind of ['grunt', 'archer'] as const) it.ask({ type: 'train', kind, at: barracks })
    same('rows', trainingOf(it.match.view(BLUE)).map(({ at, place, kind, training, waiting }) => [at, place, kind, training.length, waiting]), [
      [core, 'Core', 'grunt', 1, 2], [core, 'Core', 'archer', 1, 0], [barracks, 'Barracks', 'grunt', 1, 0], [barracks, 'Barracks', 'archer', 0, 1],
    ])
    it.stand('barracks', it.spot(5, 0))
    check('told apart once there are two', trainingOf(it.match.view(BLUE)).slice(2).every(({ place }) => /^Barracks [12]$/.test(place)))
  },

  "the strip shows a teammate's at the Core beside yours, only while something is yours, and never the other Team's": () => {
    const it = yard([person(0), person(0), person(1)])
    const rows = (id: number) => trainingOf(it.match.view(id as PlayerId)).map(({ by, training, waiting }) => [by, training.length, waiting])
    it.ask({ type: 'train', kind: 'grunt' }, 0)
    it.ask({ type: 'train', kind: 'grunt' }, 2)
    same('not only a teammate', rows(1), [])
    it.ask({ type: 'train', kind: 'grunt' }, 1)
    same('why it waits', rows(1), [[0, 1, 0], [1, 0, 1]])
    const place = it.stand('barracks', it.spot(1, 0), 0, 0).id
    it.ask({ type: 'train', kind: 'grunt', at: place }, 0)
    same("nor what's in a teammate's Barracks", rows(1).length, 2)
    same('the other Team sees its own', rows(2), [[2, 1, 0]])
  },

  'the strip knows how far along a Unit is, with Drill as well': () => {
    for (const drilled of [false, true]) {
      const it = yard()
      if (drilled) it.learn(0, 'drill')
      it.ask({ type: 'train', kind: 'grunt' })
      const seen: number[] = []
      while (true) {
        const [row] = trainingOf(it.match.view(BLUE))
        if (!row) break
        seen.push(row.done)
        it.match.tick()
      }
      check('begins empty', seen[0]! < 0.2)
      check('only goes up', seen.every((done, i) => i === 0 || done >= seen[i - 1]!))
      same('ends full', seen.at(-1), 1)
      const half = seen[Math.floor(seen.length / 2)]!
      check(`half way at half time: ${half}`, half > 0.4 && half < 0.72)
    }
  },
}

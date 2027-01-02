import { createCamera, insideMap, lookAt, toScreen, toWorld, useMap, WIDEST, widestFor, zoomAt } from '../src/client/camera.ts'
import { createControls } from '../src/client/controls.ts'
import { ABILITY_ICONS } from '../src/client/ability-pictures.ts'
import { troopsOf } from '../src/client/army-panel.ts'
import { createMotion } from '../src/client/motion.ts'
import { DIRECTIONS, MOMENTS, momentOf, newPose, rowFor } from '../src/client/monster-moments.ts'
import { MONSTERS } from '../src/client/pictures/monsters-layout.ts'
import { hammer, no } from '../src/client/order-options/cursors.ts'
import { askedFor, createOrderMarks, ORDER_STYLES, orderStyle, USUAL_ORDERS } from '../src/client/order-options/index.ts'
import { createSelection } from '../src/client/selection.ts'
import { EDGE_BAND, edgePush } from '../src/client/edges.ts'
import { isSimple, onRestyle, useSimple } from '../src/client/stamps.ts'
import { whatsWrong } from '../src/client/stopped.ts'
import { waveClock } from '../src/client/wave-marks.ts'
import { shade } from '../src/client/paint.ts'
import { nextSteps } from '../src/client/next-steps.ts'
import { armyNumber, kindAt, numberOf, panelsFor } from '../src/client/panels.ts'
import { extendDrag, startPlacing } from '../src/client/placing.ts'
import { offersFor, queueOf } from '../src/client/commands.ts'
import { TALENT_ICONS } from '../src/client/talent-icons.ts'
import { TALENT_LABELS } from '../src/client/talent-labels.ts'
import { nextOut, placesToTrain } from '../src/client/training.ts'
import { lineOf, placesOf, TILE, TREE_WIDTH, treeHeight } from '../src/client/tree-shape.ts'
import { stateOf, talentByNumber } from '../src/client/tree.ts'
import { parseToServer } from '../src/protocol.ts'
import { distance, TICKS_PER_SECOND, type PlayerId } from '../src/sim/basics.ts'
import { HERO, HEROES } from '../src/sim/content/heroes.ts'
import { GOODS } from '../src/sim/content/items.ts'
import { BODY_KINDS, bodyOf, type BodyKind, PRODUCTS, recipeFor } from '../src/sim/content/kinds.ts'
import { BRANCHES, stepsOf } from '../src/sim/content/talents.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { worldSize } from '../src/sim/map/shape.ts'
import { matchFrom } from '../src/sim/match.ts'
import type { Order } from '../src/sim/orders.ts'
import { createRandom } from '../src/sim/random.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { whyNotBuy } from '../src/sim/shared/talents.ts'
import { putRelic } from '../src/sim/systems/relics.ts'
import { giveGear } from '../src/sim/systems/shop.ts'
import { addBody, createWorld, refreshTerrain } from '../src/sim/world.ts'
import { champion, check, openWorld, person, same, type Scenarios } from './harness.ts'
import { BLUE, yard } from './yard.ts'

/** Pointing at a yard with something of each kind in it. */
function pointing() {
  const it = yard()
  const { map } = it.world
  const middle = ({ x, y }: { x: number; y: number }) => ({ x: (x + 0.5) * map.tile, y: (y + 0.5) * map.tile })
  const hero = addBody(it.world, 'grunt', 0, BLUE, middle(it.spot(3, 3)))
  const more = [4, 5].map((dx) => addBody(it.world, 'grunt', 0, BLUE, middle(it.spot(dx, 4))))
  const builder = addBody(it.world, 'builder', 0, BLUE, middle(it.spot(2, 5)))
  const foe = addBody(it.world, 'brute', null, null, middle(it.spot(6, 1)))
  const hurt = it.stand('miniCore', it.spot(1, -5))
  hurt.health = hurt.maxHealth / 2
  it.world.map.rocks = [{ ...it.spot(8, 5), w: 3, h: 3 }]
  refreshTerrain(it.world)
  it.match.tick() // a Team only knows of a rock it has seen
  const camera = { ...createCamera(), width: 1280, height: 720 }
  useMap(camera, map)
  const sent: Order[] = []
  const selection = createSelection()
  const motion = createMotion()
  const known = () => knownFrom(it.match.view(BLUE), map)
  const said: string[] = []
  const controls = createControls({ known, camera, motion, selection, send: (order) => void sent.push(order), say: (text) => void said.push(text) })
  return { ...it, said, hero, more, builder, foe, hurt, camera, sent, selection, motion, known, controls, rock: middle(it.spot(9, 6)), open: middle(it.spot(4, 7)), on: (point: { x: number; y: number }) => toScreen(camera, point) }
}

const THREE_EACH = [person(0), person(0), person(0), person(1), person(1), person(1)]

export const client: Scenarios = {
  'with a Role you see only its own panel and talent tree, and without one all three': () => {
    for (const branch of BRANCHES) same(branch, panelsFor(branch), [branch])
    same('no Role', panelsFor(null), BRANCHES)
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
    const state = (id: Parameters<typeof stateOf>[1], step: number, points: number) => stateOf(picks, id, step, 1, whyNotBuy(it.player().hero, picks, points, id, null))
    same('states', [state('drill', 0, 1), state('spoils', 0, 1), state('giants', 1, 1), state('giants', 1, 0), state('outriders', 2, 9)], ['got', 'gone', 'can', 'next', 'far'])
  },

  'with Roles the other one of a pair can still be bought, and an ability you gave up cannot': () => {
    const picks = ['drill', 'skyward', 'giants'] as const
    const state = (id: Parameters<typeof stateOf>[1], step: number, points: number, both: boolean) => stateOf(picks, id, step, 3, whyNotBuy('champion', picks, points, id, 'army'), both)
    same('states', [state('drill', 0, 1, true), state('spoils', 0, 1, true), state('spoils', 0, 0, true), state('patchUp', 1, 9, false), state('standFast', 3, 1, false)], ['got', 'can', 'next', 'gone', 'can'])
  },

  '1, 2 and 3 are the next choice on the tree in view': () => {
    const it = yard()
    it.learn(BLUE, 'drill')
    const known = knownFrom(it.match.view(BLUE), it.world.map)
    same('Army', [1, 2, 3].map((choice) => talentByNumber(known, 'army', choice)), ['giants', null, null])
    same('Engineer', [1, 2].map((choice) => talentByNumber(known, 'engineer', choice)), ['woodAndStone', null])
    it.learn(BLUE, 'woodAndStone', 'bigCrew', 'ironAndWeapons', 'fastWorks', 'steelAndShells')
    const later = knownFrom(it.match.view(BLUE), it.world.map)
    same('a row of three', [1, 2, 3, 4].map((choice) => talentByNumber(later, 'engineer', choice)), ['strongWalls', 'salvageCrews', 'frostTowers', null])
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

  'nobody sees more than so many tiles however big their window, and the Hero player less than the others': () => {
    const { map } = createWorld(4, [person(0), person(1)])
    const seen = (role: 'hero' | 'army' | 'engineer' | null, width: number, height: number) => {
      const camera = { ...createCamera(), width, height, widest: widestFor(role) * map.tile }
      useMap(camera, map)
      for (let i = 0; i < 40; i++) zoomAt(camera, { x: width / 3, y: height / 3 }, 0.89)
      const [from, to] = [toWorld(camera, { x: 0, y: 0 }), toWorld(camera, { x: width, y: height })]
      return { across: (to.x - from.x) / map.tile, down: (to.y - from.y) / map.tile }
    }
    for (const [width, height] of [[1030, 458], [1280, 720], [2560, 1440], [3440, 1440]] as const) {
      const [hero, army] = [seen('hero', width, height), seen('army', width, height)]
      same(`the Hero player at ${width}`, Math.round(hero.across * 10) / 10, WIDEST.hero)
      same(`the Army player at ${width}`, Math.round(army.across * 10) / 10, WIDEST.others)
      same('and an Engineer, or anyone without a Role', [seen('engineer', width, height), seen(null, width, height)], [army, army])
      check('not the whole map', army.across < map.width * 0.6 && army.down < map.height)
    }
    check('a tall window sees no more', seen('army', 900, 1400).down <= WIDEST.others)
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

  'A and a left click sends a Hero to attack there, with it picked, nothing picked, or a monster picked': () => {
    const world = openWorld(([0, 1] as const).map((team) => ({ ...person(team), role: 'hero' as const })))
    const match = matchFrom(world)
    const hero = champion(world, 0)
    const foe = addBody(world, 'brute', null, null, { x: hero.x + 150, y: hero.y })
    match.tick()
    const camera = { ...createCamera(), width: 1280, height: 720 }
    useMap(camera, world.map)
    const sent: Order[] = []
    const selection = createSelection()
    const controls = createControls({ known: () => knownFrom(match.view(BLUE), world.map), camera, motion: createMotion(), selection, send: (order) => void sent.push(order), say: () => {} })
    const to = { x: hero.x, y: hero.y - 200 }
    for (const picked of [[hero.id], [], [foe.id]]) {
      selection.set(picked)
      controls.startAttackMove()
      controls.press(toScreen(camera, to), false)
      controls.release()
      const order = sent.pop()
      check('an attack-move', order?.type === 'attackMove' && distance(order.to, to) < 2)
      same('by the Hero', order?.type === 'attackMove' && order.units, [hero.id])
    }
  },

  'edge scrolling does nothing inside the edge band': () => {
    same('just inside', edgePush({ x: EDGE_BAND, y: EDGE_BAND }, 800, 600), { x: 0, y: 0 })
    same('middle', edgePush({ x: 400, y: 300 }, 800, 600), { x: 0, y: 0 })
  },

  'the Army menu trains without a Mini-Core, and at the Core if that is selected': () => {
    const it = yard()
    const known = () => knownFrom(it.match.view(BLUE), it.world.map)
    same('nothing in the way', offersFor(known()).find((offer) => offer.kind === 'grunt')?.short, null)
    const miniCore = it.stand('miniCore', it.spot(1, 0))
    const sent: Order[] = []
    const selection = createSelection()
    const controls = createControls({
      known, camera: createCamera(), motion: createMotion(), selection, send: (order) => void sent.push(order), say: () => {},
    })
    const core = it.world.teams[0].core
    for (const chosen of [[], [core], [miniCore.id], [it.world.teams[1].core]]) {
      selection.set(chosen)
      controls.train('grunt', false)
    }
    same('where', sent.map((order) => order.type === 'train' && (order.at ?? null)), [null, core, miniCore.id, null])
  },

  "Shift and a letter uses the Gear with that key, and means what it always did without one": () => {
    const it = yard()
    const known = () => knownFrom(it.match.view(BLUE), it.world.map)
    const sent: Order[] = []
    const said: string[] = []
    const controls = createControls({
      known, camera: createCamera(), motion: createMotion(), selection: createSelection(), send: (order) => void sent.push(order), say: (text) => void said.push(text),
    })
    const mouse = { x: 400, y: 300 }
    giveGear(it.world, it.player(), 'redGrip')
    same('not held', [controls.gearLetter('q', mouse), sent.length], [false, 0])
    giveGear(it.world, it.player(), 'stepBoots')
    same('held', [controls.gearLetter('q', mouse), controls.gearLetter('w', mouse)], [true, false])
    same('used', sent.map((order) => order.type === 'pressGear' && order.button), ['jump'])
    controls.castButton('jump')
    same('its button asks where', controls.mode(), { aim: 'cast', by: 'jump' })
    it.player().gearReady.jump = it.world.tick + 100
    controls.gearLetter('q', mouse)
    same('it has to wait', [sent.length, said.length], [1, 1])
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

  'Esc cancels the nearest thing, and with nothing to cancel it is left for the Menu': () => {
    const { controls, selection, world, more } = pointing()
    const champion = world.players.get(BLUE)!.champion!
    selection.set([])
    same('nothing open or picked', controls.cancel(), false)
    selection.set([champion])
    same('only your Champion picked, as it mostly is', [controls.cancel(), selection.ids()], [false, [champion]])
    controls.startAttackMove()
    same('an Order half given', [controls.cancel(), controls.mode()], [true, null])
    controls.toggleTree()
    same('the talent tree', [controls.cancel(), controls.treeOpen(), controls.cancel()], [true, false, false])
    selection.set(more.map(({ id }) => id))
    same('Units picked', [controls.cancel(), selection.ids(), controls.cancel()], [true, [], false])
  },

  'Arrows answers a right-click unless another was chosen, and the ring there used to be is Arrows now': () => {
    same('all five', ORDER_STYLES.map(({ name }) => name), ['Arrows', 'Quiet', 'Thread', 'Footprint', 'Brackets'])
    same('to start with', ORDER_STYLES[USUAL_ORDERS - 1]?.name, 'Arrows')
    same('remembered', [3, 0, 6, 1.5, '3', undefined, null].map((saved) => orderStyle(saved) ?? USUAL_ORDERS), [3, 1, 1, 1, 1, 1, 1])
  },

  'a click on your own Core opens the Shop, and one on theirs does not': () => {
    const it = yard()
    const known = knownFrom(it.match.view(BLUE), it.world.map)
    const camera = createCamera()
    useMap(camera, it.world.map)
    const controls = createControls({
      known: () => known, camera, motion: createMotion(), selection: createSelection(), send: () => {}, say: () => {},
    })
    for (const team of [1, 0] as const) {
      const { x, y } = it.world.entities.get(it.world.teams[team].core)!
      camera.x = x
      camera.y = y
      controls.selectAt(toScreen(camera, { x, y }), false)
      same(`Team ${team}`, controls.shopOpen(), team === 0)
    }
  },

  "a queue shows what's training, then what waits, with several in a row as one": () => {
    const [me, mate] = [0, 1] as PlayerId[]
    const job = (id: number, kind: BodyKind, by = me!, training = false) => ({ id, kind, by, left: 5, training })
    const { training, waiting } = queueOf([job(1, 'grunt', me, true), job(2, 'grunt'), job(3, 'grunt'), job(4, 'archer', me, true), job(5, 'grunt', mate), job(6, 'grunt')])
    same('training', training.map(({ id }) => id), [1, 4])
    same('waiting', waiting, [{ kind: 'grunt', by: me, ids: [2, 3] }, { kind: 'grunt', by: mate, ids: [5] }, { kind: 'grunt', by: me, ids: [6] }])
  },

  "with the army's panel up each kind of Unit has its number, and a saved group takes one over until it's gone": () => {
    const it = yard()
    const known = () => knownFrom(it.match.view(BLUE), it.world.map)
    const selection = createSelection()
    const controls = createControls({ known, camera: createCamera(), motion: createMotion(), selection, send: () => {}, say: () => {} })
    const mine = (kind: BodyKind) => known().view.entities.filter((e) => e.owner === known().view.you.player && e.kind === kind).map((e) => e.id).sort((a, b) => a - b)
    const picked = () => selection.ids().sort((a, b) => a - b)
    const numbers = BODY_KINDS.filter((kind) => bodyOf(kind).role === 'army').map((kind) => numberOf(null, kind))
    same('one each, clear of the Champion and the whole army', [new Set(numbers).size, numbers.length, numbers.some((n) => n === 1 || n === 2)], [8, 8, false])
    same("an Army player's start after 1", [armyNumber('army'), numberOf('army', 'grunt'), kindAt('army', 0)], [1, 2, null])
    for (const kind of ['grunt', 'grunt', 'archer'] as const) addBody(it.world, kind, 0, BLUE, it.world.entities.get(it.world.teams[0].core)!)
    it.match.tick()
    const [grunts, archers] = [mine('grunt'), mine('archer')]
    check('both kinds are there', grunts.length > 1 && archers.length > 0)
    same("not while another panel's up", controls.armyDigit(numberOf(null, 'archer')), false)
    controls.selectArmy()
    controls.armyDigit(numberOf(null, 'archer'))
    same('Archers', picked(), archers)
    controls.armyDigit(numberOf(null, 'grunt'))
    same('Grunts', picked(), grunts)
    same('no Trebuchets leaves them picked', [controls.armyDigit(numberOf(null, 'trebuchet')), picked()], [true, grunts])
    const digit = numberOf(null, 'archer')
    selection.set([grunts[0]!])
    controls.savedGroup(digit, true)
    controls.selectArmy()
    controls.armyDigit(digit)
    same('the group', picked(), [grunts[0]])
    selection.set([])
    controls.savedGroup(digit, true)
    controls.selectArmy()
    controls.armyDigit(digit)
    same('cleared, so Archers again', picked(), archers)
  },

  'the panel follows what you pick, and the keys that open a menu': () => {
    const it = yard()
    const known = () => knownFrom(it.match.view(BLUE), it.world.map)
    const camera = createCamera()
    const selection = createSelection()
    const controls = createControls({ known, camera, motion: createMotion(), selection, send: () => {}, say: () => {} })
    const now = () => [controls.panel(), controls.menu()]
    same('at first', now(), ['hero', null])
    controls.toggleMenu('factory')
    same('D', [...now(), controls.group()], ['engineer', 'factory', 'machines'])
    controls.showGroup('belts')
    controls.toggleMenu('factory')
    same('closing it leaves the panel', now(), ['engineer', null])
    controls.toggleMenu('factory')
    same('and the part of it you were at', controls.group(), 'belts')
    controls.toggleMenu('build')
    same('B', [...now(), controls.group()], ['engineer', 'build', 'homes'])
    controls.toggleMenu('army')
    same('V', now(), ['army', 'army'])
    controls.toggleMenu('items')
    same('what you carry opens beside it', now(), ['army', 'items'])
    controls.toggleMenu('build')
    controls.selectChampion()
    same('1 closes a menu that was the other panel\'s', now(), ['hero', null])

    const miniCore = it.stand('miniCore', it.spot(1, 0))
    const mine = it.stand('house', it.spot(5, 0))
    const enemy = it.stand('house', it.spot(1, 5), 1, 1)
    const click = (at: { id: number; x: number; y: number }) => {
      selection.set([])
      lookAt(camera, at)
      const spot = known().view.entities.find((e) => e.id === at.id)
      if (spot) controls.selectAt(toScreen(camera, spot), false)
    }
    click(miniCore)
    same('a Mini-Core', controls.panel(), 'army')
    click(mine)
    same('a House', controls.panel(), 'engineer')
    controls.showPanel('army')
    click(enemy)
    same("the other Team's changes nothing", controls.panel(), 'army')
  },

  'a place that trains opens the list for itself, and the same again closes it': () => {
    const it = yard()
    const known = () => knownFrom(it.match.view(BLUE), it.world.map)
    const miniCore = it.stand('miniCore', it.spot(1, 0)).id
    const { core } = it.world.teams[0]
    const selection = createSelection()
    const controls = createControls({ known, camera: createCamera(), motion: createMotion(), selection, send: () => {}, say: () => {} })
    const now = () => [controls.menu(), selection.has(core), selection.has(miniCore)]
    controls.openPlace(core)
    same('the Core', now(), ['army', true, false])
    controls.openPlace(miniCore)
    same('straight to the Mini-Core', now(), ['army', false, true])
    controls.openPlace(miniCore)
    same('closed', now(), [null, false, true])
  },

  'your army is a square for each kind, with how many, how many are picked and how hurt they are': () => {
    const it = yard()
    const troops = (has: (id: number) => boolean) => troopsOf(it.match.view(BLUE), has).map(({ kind, count, picked, health }) => [kind, count, picked, Math.round(health * 20) / 20])
    same('none', troops(() => true), [])
    const core = it.world.entities.get(it.world.teams[0].core)!
    const [first, second] = (['grunt', 'grunt', 'archer'] as const).map((kind) => addBody(it.world, kind, 0, BLUE, core))
    second!.health = second!.maxHealth / 2
    same('one Grunt picked, and the other hurt', troops((id) => id === first!.id), [['grunt', 2, 1, 0.75], ['archer', 1, 0, 1]])
  },

  'every ability has a picture, and no two of one hero look alike': () => {
    for (const hero of HEROES) {
      const { q, w, e, r } = HERO[hero]
      const own = [q, w, ...e, ...r].map((ability) => JSON.stringify(ABILITY_ICONS[ability as keyof typeof ABILITY_ICONS]))
      check(`${hero}: ${own}`, own.every(Boolean) && new Set(own).size === 6)
    }
    for (const good of GOODS) same(`who makes ${good}`, recipeFor(PRODUCTS.find((made) => made === good))?.item, good)
  },

  'the clock says when the next wave sets out, and which one is on its way': () => {
    const it = yard()
    const view = it.match.view(BLUE)
    const at = (seconds: number) => view.tick + seconds * TICKS_PER_SECOND
    same('later', waveClock({ ...view, wave: { ...view.wave, at: at(90), coming: null } }), { left: 90, soon: false })
    same('soon', waveClock({ ...view, wave: { ...view.wave, at: at(20), coming: { from: { x: 0, y: 0 }, at: at(20) } } }), { left: 20, soon: true })
  },

  'a building that stopped says why, and which of its places want something': () => {
    const it = yard()
    const smith = it.stand('weapons', it.spot(1, 0))
    const wrong = () => whatsWrong(it.match.view(BLUE).entities.find((e) => e.id === smith.id)!)
    same('everything', wrong(), { why: 'Waiting for planks and iron and something to burn', missing: ['planks', 'iron'], fire: true })
    smith.stock.planks = 4
    smith.stock.coal = 1
    same('one thing', wrong(), { why: 'Waiting for iron', missing: ['iron'] })
    const house = it.stand('house', it.spot(5, 0))
    same('a House never does', whatsWrong(it.match.view(BLUE).entities.find((e) => e.id === house.id)!), null)
  },

  'what to do next begins with gold, and says so when you can carry no more': () => {
    const it = yard()
    const steps = () => nextSteps(knownFrom(it.match.view(BLUE), it.world.map))
    same('a Collector', steps()[0]?.do, { place: 'collector', set: 'gold' })
    it.player().inventory.wall = TUNING.inventory.holds
    same('trouble first', [steps()[0]?.bad, steps()[1]?.do], [true, { place: 'collector', set: 'gold' }])
    it.player().inventory = {}
    it.stand('gold', it.spot(1, 0))
    same('then Units', steps()[0]?.do, { train: 'grunt' })
  },

  'every place you can train at is listed, idle or not, with a row for each kind and how many wait': () => {
    const it = yard()
    const core = it.world.teams[0].core
    const places = () => placesToTrain(it.match.view(BLUE))
    const next = () => places().map((place) => { const now = nextOut(place, it.player().id); return now && [now.entry.kind, now.more] })
    same('nothing yet', places().map(({ at, name, entries }) => [at, name, entries]), [[core, 'Core', []]])
    same('idle', next(), [null])
    const miniCore = it.stand('miniCore', it.spot(1, 0)).id
    it.stand('miniCore', it.spot(1, 5), 0, 1)
    for (const kind of ['grunt', 'grunt', 'archer', 'grunt'] as const) it.ask({ type: 'train', kind, at: core })
    for (const kind of ['grunt', 'archer'] as const) it.ask({ type: 'train', kind, at: miniCore })
    same('rows', places().map(({ at, name, entries }) => [at, name, entries.map(({ kind, training, waiting }) => [kind, training.length, waiting])]), [
      [core, 'Core', [['grunt', 1, 2], ['archer', 1, 0]]], [miniCore, 'Mini-Core', [['grunt', 1, 0], ['archer', 0, 1]]],
    ])
    same('the next out, and how many after', next(), [['grunt', 3], ['grunt', 1]])
    it.stand('miniCore', it.spot(5, 0))
    same('told apart once there are two', places().map(({ name }) => name), ['Core', 'Mini-Core 1', 'Mini-Core 2'])
  },

  "the Core says what a teammate trains beside yours, and it's idle while nothing is yours": () => {
    const it = yard([person(0), person(0), person(1)])
    const places = (id: number) => placesToTrain(it.match.view(id as PlayerId))
    const rows = (id: number) => places(id)[0]!.entries.map(({ by, training, waiting }) => [by, training.length, waiting])
    it.ask({ type: 'train', kind: 'grunt' }, 0)
    it.ask({ type: 'train', kind: 'grunt' }, 2)
    same('only a teammate', [rows(1), nextOut(places(1)[0]!, 1 as PlayerId)], [[[0, 1, 0]], null])
    it.ask({ type: 'train', kind: 'grunt' }, 1)
    same('why it waits', rows(1), [[0, 1, 0], [1, 0, 1]])
    const place = it.stand('miniCore', it.spot(1, 0), 0, 0).id
    it.ask({ type: 'train', kind: 'grunt', at: place }, 0)
    same("a teammate's Mini-Core too, and what trains there", places(1).map(({ name, entries }) => [name, entries.length]), [['Core', 2], ['Mini-Core', 1]])
    same('the other Team sees its own', rows(2), [[2, 1, 0]])
  },

  'a place knows how far along a Unit is, with Drill as well': () => {
    for (const drilled of [false, true]) {
      const it = yard()
      if (drilled) it.learn(0, 'drill')
      it.ask({ type: 'train', kind: 'grunt' })
      const seen: number[] = []
      while (true) {
        const [row] = placesToTrain(it.match.view(BLUE))[0]!.entries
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

  'a right-click says what it was: a walk, a fight, something to do, or nobody to go': () => {
    const { controls, selection, world, hero, builder, foe, hurt, rock, open, on } = pointing()
    const press = (at: { x: number; y: number }) => {
      controls.rightClick(on(at))
      controls.release()
      const { kind, cant, target, goes } = controls.mark()!
      return [kind, cant, target?.id ?? null, goes.length]
    }
    selection.set([hero.id])
    same('ground', press(open), ['move', false, null, 1])
    same('an enemy', press(foe), ['attack', false, foe.id, 1])
    check('a rock: they go beside it, and it says where', press(rock)[0] === 'move' && Math.hypot(controls.mark()!.at.x - rock.x, controls.mark()!.at.y - rock.y) > world.map.tile)
    selection.set([builder.id])
    same('a Builder at an enemy', press(foe), ['attack', true, foe.id, 0])
    selection.set([world.players.get(BLUE)!.champion!])
    same('a building that needs work', press(hurt), ['act', false, hurt.id, 1])
  },

  'a right-click on a chest opens it, and says so before: with whoever else is picked walking there, and not while its Camp stands': () => {
    const { controls, selection, hero, sent, camera, world, match, player } = pointing()
    const me = champion(world, 0)
    const at = { x: me.x + 120, y: me.y }
    const chest = putRelic(world, 'strong', at)
    match.tick()
    const pointer = toScreen(camera, { x: at.x, y: at.y - 10 })
    const click = (): Order[] => {
      sent.length = 0
      controls.rightClick(pointer)
      return sent.map((order) => ({ ...order }))
    }
    same('pointing', [controls.meaning(pointer)?.kind, controls.meaning(pointer)?.cant, controls.meaning(pointer)?.goes], ['open', false, [me.id]])
    same('opens', click(), [{ type: 'open', target: chest.id }])
    selection.set([me.id, hero.id])
    same('the Grunt walks', click().map(({ type }) => type), ['open', 'move'])
    selection.set([hero.id])
    same('without the Champion, a walk', click().map(({ type }) => type), ['move'])
    selection.set([])
    for (const gear of ['redGrip', 'twinBlade', 'guardPlate', 'stepBoots'] as const) giveGear(world, player(), gear)
    same('no place for the strong one', controls.meaning(pointer)?.cant, true)
    chest.kind = 'weak'
    match.tick()
    same('a weak one is kept', controls.meaning(pointer)?.cant, false)
    chest.guarded = true
    match.tick()
    same('guarded', controls.meaning(pointer)?.kind, 'move')
  },

  'a right-click with Builders picked repairs what is hurt, and says so when nothing is': () => {
    const { controls, selection, hero, builder, hurt, sent, on, world, said } = pointing()
    selection.set([builder.id])
    controls.rightClick(on(hurt))
    controls.release()
    same('the Builder mends it', sent, [{ type: 'work', target: hurt.id, units: [builder.id] }])
    same('nothing to say', said, [])
    sent.length = 0
    selection.set([hero.id, builder.id])
    controls.rightClick(on(hurt))
    controls.release()
    same('a Grunt picked with it walks', sent.map((order) => [order.type, 'units' in order ? order.units : null]), [['work', [builder.id]], ['move', [hero.id]]])
    world.entities.get(hurt.id)!.health = hurt.maxHealth
    sent.length = 0
    selection.set([builder.id])
    controls.rightClick(on(hurt))
    controls.release()
    same('whole, so no work', sent.map(({ type }) => type), ['move'])
    same('and why', said, ["The Mini-Core isn't damaged"])
  },

  'pointing promises just what the click then does': () => {
    const { controls, selection, world, hero, more, builder, camera, sent } = pointing()
    const random = createRandom(5)
    const champion = world.players.get(BLUE)!.champion!
    for (const chosen of [[], [champion], [hero.id], [builder.id], [champion, builder.id, ...more.map(({ id }) => id)]]) {
      selection.set(chosen)
      for (let i = 0; i < 40; i++) {
        const at = { x: random.whole(0, camera.width), y: random.whole(0, camera.height) }
        const { kind, cant, target, goes } = controls.meaning(at)!
        check('pointing asks for nothing', sent.length === 0)
        controls.rightClick(at)
        controls.release()
        const mark = controls.mark()!
        same('the same', [mark.kind, mark.cant, mark.target?.id, mark.goes], [kind, cant, target?.id, goes])
        sent.length = 0
      }
    }
  },

  'holding the button steers one Unit, a tap never does, and several draw a line as before': () => {
    const { controls, selection, hero, more, open, on, sent } = pointing()
    const wait = (ms: number): void => { for (const until = performance.now() + ms; performance.now() < until;); }
    const hold = { every: 50, shown: 'follows' } as const
    const held = (ms: number): number => {
      sent.length = 0
      controls.rightClick(on(open))
      wait(ms)
      controls.steer(on({ x: open.x + 60, y: open.y }), hold)
      controls.release()
      return sent.length
    }
    selection.set([hero.id])
    same('a tap', held(20), 1)
    same('held: the press, on the way, and where it was let go', held(200), 3)
    same('for that one', sent.every((order) => order.type === 'move' && (!order.units || order.units[0] === hero.id)), true)
    selection.set([hero.id, ...more.map(({ id }) => id)])
    same('several', held(200), 1)
  },

  "a line being drawn takes the place of where they'd have stood": () => {
    const { controls, selection, hero, more, open, on, known, motion } = pointing()
    selection.set([hero.id, ...more.map(({ id }) => id)])
    controls.rightClick(on(open))
    controls.release()
    const mark = controls.mark()!
    ORDER_STYLES.forEach((style, chosen) => {
      let drawn = 0
      const g = new Proxy({} as Record<string, unknown>, {
        get: (of, name) => of[String(name)] ?? (() => { if (name === 'stroke' || name === 'fill') drawn++ }),
        set: (of, name, value) => { of[String(name)] = value; return true },
      }) as unknown as CanvasRenderingContext2D
      const marks = createOrderMarks(() => chosen + 1, () => {})
      const around = { known: known(), motion, camera: { zoom: 1 }, now: mark.since + 5 }
      const draw = (): number => {
        drawn = 0
        for (const part of ['ground', 'above'] as const) marks[part](g, around)
        return drawn
      }
      marks.notice(mark, null, around.now)
      check(`${chosen}: the press`, draw() > 0)
      marks.notice(mark, null, around.now, true)
      same(`${chosen}: a line`, draw() > 0, !style.places)
    })
  },

  'every answer to a right-click draws every kind of Order in the frame of the press': () => {
    const it = pointing()
    const { controls, selection, hero, more, builder, foe, hurt, rock, open, on, motion, world } = it
    const champion = world.players.get(BLUE)!.champion!
    let drawn = 0
    const g = new Proxy({} as Record<string, unknown>, {
      get: (of, name) => of[String(name)] ?? (() => { if (name === 'stroke' || name === 'fill') drawn++ }),
      set: (of, name, value) => { of[String(name)] = value; return true },
    }) as unknown as CanvasRenderingContext2D
    ORDER_STYLES.forEach((style, chosen) => {
      let noises = 0
      const marks = createOrderMarks(() => chosen + 1, (played) => { noises += played.length })
      for (const [who, at] of [[[champion], open], [[champion], foe], [[champion], hurt], [[champion], rock], [[builder.id], foe], [[hero.id, ...more.map(({ id }) => id)], open], [[hero.id, ...more.map(({ id }) => id)], foe]] as const) {
        selection.set(who)
        const meaning = controls.meaning(on(at))!
        controls.rightClick(on(at))
        controls.release()
        const mark = controls.mark()!
        const around = { known: it.known(), motion, camera: { zoom: 1 }, now: mark.since - 5 }
        marks.clear()
        marks.notice(mark, meaning, around.now)
        drawn = 0
        for (const part of ['ground', 'above'] as const) marks[part](g, around)
        check(`${chosen} answers ${mark.kind}`, drawn > 0)
        check(`${chosen} has a pointer for it`, style.cursor(meaning).startsWith('url('))
        if (meaning.cant) same(`${chosen} says nobody can`, style.cursor(meaning), no())
        else if (chosen === USUAL_ORDERS - 1 && meaning.kind === 'act') same('the usual one shows the hammer', style.cursor(meaning), hammer())
        marks.notice(mark, null, mark.since + style.lasts + 1)
        drawn = 0
        marks.ground(g, { ...around, known: { ...around.known, view: { ...around.known.view, you: { ...around.known.view.you, destination: null } } } })
        same(`${chosen} is gone in time`, drawn, 0)
      }
      check(`${chosen} is heard, or is Quiet`, noises > 0 || style.name === 'Quiet')
    })
    same('asked for in the address', ['?orders=3', '?orders=0', '?orders=9', '?orders=x', ''].map(askedFor), [3, null, null, null, null])
  },
  "a monster's attack is seen coming"() {
    const pose = newPose(0, 0)
    const at = (now: number): number => momentOf(pose, now, 40, 1000)
    check('it stands until it fights', at(5000) < 4)
    pose.struckAt = 10_000
    same('a hit shows as it lands', [at(10_000), at(10_100)], [14, 15])
    check('then it stands again', at(10_450) < 4)
    same('before the next is due the claw goes up, and stays up', [at(10_600), at(10_800), at(11_000)], [12, 13, 13])
    check('with no hit it comes down again', at(11_400) < 4)
    pose.movedAt = 10_750
    check('and a monster on its way somewhere only walks', at(10_800) >= 4 && at(10_800) < 12)
    same('it turns once it is well past halfway to the next direction', [rowFor(-1, 0.3), rowFor(0, 0.45), rowFor(0, 0.5), rowFor(0, -0.5)], [0, 0, 1, 7])
    for (const [kind, { cells }] of Object.entries(MONSTERS)) same(`${kind} has a picture for each`, cells.length, DIRECTIONS * MOMENTS)
  },
}

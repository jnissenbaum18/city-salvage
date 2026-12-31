// Recall: a Hero stands still and is back at its Core.

import { createControls } from '../src/client/controls.ts'
import { createCamera } from '../src/client/camera.ts'
import { createMotion } from '../src/client/motion.ts'
import { createSelection } from '../src/client/selection.ts'
import { withComputers } from '../src/ai/computers.ts'
import { AI } from '../src/ai/tuning.ts'
import { distance, ticks, type PlayerId, type Point } from '../src/sim/basics.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { worldSize } from '../src/sim/map/shape.ts'
import { canStand } from '../src/sim/map/terrain.ts'
import { matchFrom } from '../src/sim/match.ts'
import type { Order } from '../src/sim/orders.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { champion, check, near, openWorld, person, put, same, type Scenarios } from './harness.ts'

const { lasts, wait } = TUNING.champion.recall
const me = 0 as PlayerId

/** A Hero a side, on flat ground, Blue's far from home. */
function playing(roles = true) {
  const world = openWorld(([0, 1] as const).map((team) => ({ ...person(team), ...(roles && { role: 'hero' as const }) })))
  const match = matchFrom(world)
  const hero = champion(world, 0)
  const core = world.entities.get(world.teams[0].core)!
  const { width, height } = worldSize(world.map)
  const far: Point = { x: width * 0.6, y: height * 0.3 }
  put(hero, far)
  put(champion(world, 1), { x: width - 80, y: height - 80 })
  return {
    world, match, hero, core, far,
    player: world.players.get(me)!,
    run: (seconds: number): void => { for (let i = 0; i < ticks(seconds); i++) match.tick() },
    order: (order: Order): void => match.send(me, order),
    isHome: (): boolean => distance(hero, core) < TUNING.champion.homeWithin,
    hurt: (amount: number): void => { world.hits.push({ victim: hero.id, amount, team: 1, player: null, by: hero.id, byKind: 'grunt' }) },
  }
}

export const recalling: Scenarios = {
  'standing still for 5 seconds takes it home, and the next one waits for 30': () => {
    const it = playing()
    const { gold } = it.player
    it.order({ type: 'recall' })
    it.run(lasts - 0.2)
    check('not yet', !it.isHome() && it.hero.task.do === 'recall')
    same('it stands still', [it.hero.x, it.hero.y], [it.far.x, it.far.y])
    it.run(0.4)
    check('home', it.isHome())
    check('on open ground', canStand(it.world.terrain, it.hero, 10))
    check('and free', it.player.gold >= gold)
    near('the wait', it.player.recallReady - it.world.tick, ticks(wait), 10)
    put(it.hero, it.far)
    it.order({ type: 'recall' })
    it.run(lasts + 0.5)
    check('not again yet', !it.isHome())
    it.run(wait - lasts)
    it.order({ type: 'recall' })
    it.run(lasts + 0.2)
    check('and then it can', it.isHome())
  },

  'losing health, a stun, moving, stopping or an ability stops it, and it can start again at once': () => {
    const stops: [string, (it: ReturnType<typeof playing>) => void][] = [
      ['hurt', (it) => it.hurt(5)],
      ['stunned', (it) => { it.hero.stunUntil = it.world.tick + 10 }],
      ['taunted', (it) => { it.hero.tauntUntil = it.world.tick + 10 }],
      ['moved', (it) => it.order({ type: 'move', to: { x: it.far.x + 200, y: it.far.y } })],
      ['stopped', (it) => it.order({ type: 'stop' })],
      ['cast', (it) => it.order({ type: 'cast', slot: 'q', to: { x: it.far.x + 100, y: it.far.y } })],
    ]
    for (const [name, stop] of stops) {
      const it = playing()
      it.order({ type: 'recall' })
      it.run(lasts - 1)
      stop(it)
      it.run(2)
      check(`${name}: still out there`, !it.isHome())
      check(`${name}: nothing to wait for`, it.player.recallReady <= it.world.tick)
      it.order({ type: 'recall' })
      it.run(lasts + 0.2)
      check(`${name}: and then home`, it.isHome())
    }
  },

  'damage that a barrier takes doesn’t stop it, and pressing again doesn’t start it over': () => {
    const it = playing()
    it.hero.barrier = 500
    it.hero.barrierUntil = Infinity
    it.order({ type: 'recall' })
    it.run(3)
    it.hurt(50)
    it.order({ type: 'recall' })
    it.run(lasts - 3 + 0.2)
    check('home', it.isHome())
  },

  'it doesn’t fight meanwhile, and not with the strong Relic': () => {
    const it = playing()
    it.player.relics = 1
    it.order({ type: 'recall' })
    it.run(0.1)
    check('says why', it.player.told.some(({ text }) => text.includes('strong Relic')))
    it.run(lasts)
    check('it has to be carried', !it.isHome())
    it.player.relics = 0
    put(champion(it.world, 1), { x: it.far.x + 40, y: it.far.y })
    champion(it.world, 1).readyAt = Infinity
    it.order({ type: 'recall' })
    it.run(lasts - 1)
    same('it left the other one alone', champion(it.world, 1).health, champion(it.world, 1).maxHealth)
  },

  'only with Roles': () => {
    const it = playing(false)
    it.order({ type: 'recall' })
    it.run(lasts + 1)
    check('stays', !it.isHome())
  },

  'whoever sees it sees how far it is, and nobody else is told': () => {
    const it = playing()
    it.order({ type: 'recall' })
    it.run(2)
    const seen = () => it.match.view(1 as PlayerId).entities.find(({ id }) => id === it.hero.id)
    check('out of sight', seen() === undefined)
    check('its own Player', it.match.view(me).entities.find(({ id }) => id === it.hero.id)?.recalling != null)
    put(champion(it.world, 1), { x: it.far.x + 150, y: it.far.y })
    champion(it.world, 1).readyAt = Infinity
    it.run(0.2)
    check('in sight', seen()?.recalling != null)
    check('never when it’s ready again', !JSON.stringify(it.match.view(1 as PlayerId).players).includes('recallReady'))
  },

  'B is a Hero’s key for it': () => {
    const it = playing()
    it.run(0.1)
    const sent: Order[] = []
    const said: string[] = []
    const controls = createControls({ known: () => knownFrom(it.match.view(me), it.world.map), camera: createCamera(), motion: createMotion(), selection: createSelection(), send: (order) => void sent.push(order), say: (text) => void said.push(text) })
    controls.letter('b', false)
    same('sent', sent, [{ type: 'recall' }])
    it.player.recallReady = it.world.tick + 60
    controls.letter('b', false)
    same('not while it waits', [sent.length, said], [1, ['Recall is ready in 2s']])
  },

  'a computer player’s Hero that’s hurt far from home recalls': () => {
    const setup = ([0, 1] as const).map((team) => ({ ...person(team), ai: team === 0, role: 'hero' as const }))
    const world = openWorld(setup)
    let recalls = 0
    const inner = matchFrom(world)
    const match = withComputers({ ...inner, send(id, order) {
      if (order.type === 'recall') recalls++
      inner.send(id, order)
    } }, setup, 'normal', 1)
    const { width, height } = worldSize(world.map)
    const mine = champion(world, 0)
    const core = world.entities.get(world.teams[0].core)!
    champion(world, 1).readyAt = Infinity
    put(champion(world, 1), { x: width - 80, y: height - 80 })
    put(mine, { x: width * 0.6, y: height * 0.3 })
    check('far enough', distance(mine, core) > AI.champion.recallFrom)
    mine.health = mine.maxHealth * 0.3
    for (let i = 0; i < ticks(lasts + 1); i++) match.tick()
    check('it recalled', recalls > 0 && distance(mine, core) < TUNING.champion.homeWithin)
  },

  'on the screen it’s at its Core at once, and doesn’t slide there': () => {
    const it = playing()
    it.order({ type: 'recall' })
    it.run(lasts - 0.1)
    const motion = createMotion()
    motion.update(it.match.view(me), 0)
    it.run(0.3)
    const view = it.match.view(me)
    motion.update(view, 100)
    const drawn = motion.position(view.entities.find(({ id }) => id === it.hero.id)!, 110)
    check('there', distance(drawn, it.hero) < 5)
  },
}

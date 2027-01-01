// Which noise is heard when: heard.ts, over real Views.

import { heardIn } from '../src/client/heard.ts'
import type { Point } from '../src/sim/basics.ts'
import type { View } from '../src/sim/view.ts'
import { addBody } from '../src/sim/world.ts'
import { champion, same, type Scenarios } from './harness.ts'
import { BLUE, yard } from './yard.ts'

const ANYWHERE = (): boolean => true
const at: Point = { x: 500, y: 500 }

/** A View, and what's heard once it has changed. */
function listening() {
  const it = yard()
  it.match.tick()
  const before = it.match.view(BLUE)
  const heard = (change: Partial<View>, onScreen: (at: Point) => boolean = ANYWHERE) => heardIn(before, { ...before, events: [], told: [], ...change }, onScreen)
  return { ...it, before, heard, events: (...events: View['events']) => heard({ events }) }
}

export const sounds: Scenarios = {
  'joining a match says nothing of what was already there': () => {
    const { before } = listening()
    same('joining', heardIn(null, { ...before, events: [], told: [] }, ANYWHERE), [])
    same('nothing new', heardIn(before, { ...before, events: [], told: [] }, ANYWHERE), [])
  },

  'your own new building and Unit are heard, and not a teammate\'s, an enemy\'s or a Champion coming back': () => {
    const it = listening()
    const hear = () => heardIn(it.before, { ...it.match.view(BLUE), events: [], told: [] }, ANYWHERE)
    addBody(it.world, 'grunt', 1, 1 as typeof BLUE, champion(it.world, 0))
    it.stand('barracks', it.spot(2, 2, 1, 4), 0, 1)
    same('theirs', hear(), [])
    addBody(it.world, 'grunt', 0, BLUE, champion(it.world, 0))
    same('a Unit', hear(), ['trained'])
    it.stand('barracks', it.spot(1, -5))
    same('both', hear(), ['building', 'trained'])
    const down = { ...it.before, entities: it.before.entities.filter(({ id }) => id !== it.before.you.champion) }
    same('back again', heardIn(down, { ...it.before, events: [], told: [] }, ANYWHERE), [])
  },

  'gold that comes in at once is heard, and a trickle or spending is not': () => {
    const { heard, before } = listening()
    const gold = (more: number) => heard({ you: { ...before.you, gold: before.you.gold + more } })
    same('a kill', gold(20), ['gold'])
    same('a mine', gold(5), [])
    same('spent', gold(-50), [])
  },

  'your own Level is heard, and nobody else\'s': () => {
    const { heard, before } = listening()
    const up = (who: number) => heard({ players: before.players.map((it) => (it.id === who ? { ...it, level: it.level + 1 } : it)) })
    same('yours', up(0), ['level'])
    same('theirs', up(1), [])
  },

  'a wave is heard once, as it is announced': () => {
    const { heard, before } = listening()
    const wave = { ...before.wave, coming: { from: at, at: 100 } }
    same('announced', heard({ wave }), ['wave'])
    same('still coming', heardIn({ ...before, wave }, { ...before, wave, events: [], told: [] }, ANYWHERE), [])
  },

  'a hit from close by clashes, and one from afar or out of the fog is an arrow': () => {
    const { events } = listening()
    same('close', events({ type: 'shot', from: at, to: at, by: 'grunt', team: 0 }), ['sword'])
    same('afar', events({ type: 'shot', from: at, to: at, by: 'archer', team: 0 }), ['arrow'])
    same('out of the fog', events({ type: 'shot', from: null, to: at, by: null, team: null }), ['arrow'])
  },

  'a building under attack sounds the alarm, and a Champion under attack only a small one': () => {
    const { events } = listening()
    same('the Core', events({ type: 'alarm', at, kind: 'core', team: 0, owner: null }), ['attack'])
    same('a Champion', events({ type: 'alarm', at, kind: 'champion', team: 0, owner: BLUE }), ['alarm'])
  },

  'a chest is heard as it opens, not when that is cancelled': () => {
    const { events } = listening()
    same('opened', events({ type: 'relic', what: 'opened', kind: 'weak', at, team: 0 }), ['chest'])
    same('cancelled', events({ type: 'relic', what: 'cancelled', kind: 'weak', at, team: 0 }), [])
  },

  'a fight off the screen is silent, and an alarm there is not': () => {
    const { heard } = listening()
    const far = (...events: View['events']) => heard({ events }, () => false)
    same('a fight', far({ type: 'shot', from: at, to: at, by: 'grunt', team: 0 }, { type: 'landed', at, team: 0 }), [])
    same('an alarm', far({ type: 'alarm', at, kind: 'core', team: 0, owner: null }), ['attack'])
  },
}

// One Unit of an Army player's with Roles goes ahead and looks, so that the rest don't walk into Camps in the dark.

import { distance } from '../sim/basics.ts'
import type { EntityId, Point } from '../sim/basics.ts'
import { worldSize } from '../sim/map/shape.ts'
import { placeToLook } from './explore.ts'
import { isOut } from './gates.ts'
import type { Look } from './mind.ts'
import { legTo } from './route.ts'
import { AI } from './tuning.ts'

const RULES = AI.strictArmy.scout

function middleOf({ known }: Look): Point {
  const { width, height } = worldSize(known.map)
  return { x: width / 2, y: height / 2 }
}

/** Whoever is out looking, or null. It never stops to fight. */
export function sendScout(look: Look): EntityId | null {
  const { mind, known, army, atlas, seconds, send } = look
  let scout = army.find(({ id }) => id === mind.scout)
  if (!scout) {
    if (mind.scout !== null) {
      mind.scout = null
      mind.scoutFrom = seconds + RULES.again
    }
    if (seconds < Math.max(mind.scoutFrom, RULES.from) || army.length < RULES.atLeast) return null
    const free = army.filter((unit) => unit.kind === 'grunt' && !mind.out.has(unit.id) && look.idle(unit))
    if (!free.length) return null
    scout = free.reduce((best, unit) => (atlas.before(unit, best) < 0 ? unit : best))
    mind.scoutFound = -1
  }
  // once there's a way out, it goes to see what lies between the bases
  const place = placeToLook(look, scout, isOut(look) ? middleOf(look) : atlas.core)
  if (!place) {
    // it goes home with the others, and looks again when more can be reached
    mind.scout = null
    mind.scoutFrom = seconds + RULES.again
    return null
  }
  mind.scout = scout.id
  const found = known.map.camps.length + mind.team.gates.length
  if (look.idle(scout) || found !== mind.scoutFound) {
    const to = legTo(look, scout, place)
    if (distance(scout, to) > 1) send({ type: 'move', to, units: [scout.id] })
  }
  mind.scoutFound = found
  return scout.id
}

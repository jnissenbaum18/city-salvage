// Where a computer player's Champion goes to see what nobody on its Team has: home's surroundings first, then the rest of its side.

import { distance, type Point } from '../sim/basics.ts'
import { worldSize } from '../sim/map/shape.ts'
import { staysHome, type Look } from './mind.ts'
import { AI } from './tuning.ts'

const SAME = 1e-6
const RULES = AI.explore

/** The best place to go and look, or null once its side is known. Teammates look in different places. */
export function placeToLook(look: Look, from: Point): Point | null {
  // whoever builds the base has enough to do, and there's somebody else to go
  if (staysHome(look)) return null
  const { mind, known, atlas, seconds } = look
  const { map } = known
  const { looks, hopeless } = mind.team
  const size = RULES.square * map.tile
  const was = looks.get(mind.id)
  // rocks can shut a place off, or a Camp keep it from one
  if (was && seconds - was.since > RULES.giveUpAfter) hopeless.add(was.square)
  const mates = [...looks].filter(([id]) => id !== mind.id).map(([, { at }]) => at)
  const middle = worldSize(map).width / 2

  let best: { square: number; at: Point } | null = null
  let bestScore = Infinity
  const across = Math.ceil(map.width / RULES.square)
  const down = Math.ceil(map.height / RULES.square)
  for (let square = 0; square < across * down; square++) {
    const [column, row] = [square % across, Math.floor(square / across)]
    const at = { x: (column + 0.5) * size, y: (row + 0.5) * size }
    if (hopeless.has(square) || (at.x - middle) * atlas.forward > middle * RULES.past) continue
    if (seen(look, column, row) >= RULES.enough) continue
    let score = distance(at, from) + distance(at, atlas.core) * RULES.homeFirst
    if (mates.some((mate) => distance(mate, at) < RULES.apart)) score += RULES.crowded
    if (score > bestScore + SAME || (best && score >= bestScore - SAME && atlas.before(at, best.at) >= 0)) continue
    best = { square, at }
    bestScore = score
  }
  if (!best) looks.delete(mind.id)
  else if (was?.square !== best.square) looks.set(mind.id, { ...best, since: seconds })
  return best && best.at
}

/** The share of a square that's been explored. */
function seen({ known }: Look, column: number, row: number): number {
  const { width, height } = known.map
  let tiles = 0
  let explored = 0
  for (let y = row * RULES.square; y < Math.min(height, (row + 1) * RULES.square); y++) {
    for (let x = column * RULES.square; x < Math.min(width, (column + 1) * RULES.square); x++) {
      tiles++
      if (known.explored(y * width + x)) explored++
    }
  }
  return explored / tiles
}

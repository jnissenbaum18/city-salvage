// Where a computer player's Champion, or with Roles its Engineer's Builder, goes to see what nobody on its Team has: home's surroundings first, then the rest of its side.

import { distance, type Point } from '../sim/basics.ts'
import { areaCentre, worldSize } from '../sim/map/shape.ts'
import { byGuards, mightGetTo } from './gates.ts'
import { staysHome, type Look } from './mind.ts'
import { AI } from './tuning.ts'

const SAME = 1e-6
const RULES = AI.explore

/** The best place to go and look, or null once its side is known. Teammates look in different places. Those near `first` come first, which is home unless it says otherwise. */
export function placeToLook(look: Look, from: Point, first: Point = look.atlas.core): Point | null {
  // whoever builds the base has enough to do, but somebody else may never go and find what it needs
  const builds = staysHome(look)
  if (builds && knowsHome(look)) return null
  const { mind, known, atlas, seconds } = look
  const { map } = known
  const { looks, hopeless } = mind.team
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
    const area = squareAt(look, column, row)
    const at = { x: ((area.left + area.right) / 2) * map.tile, y: ((area.top + area.bottom) / 2) * map.tile }
    if (hopeless.has(square) || (at.x - middle) * atlas.forward > middle * RULES.past) continue
    if (builds && distance(at, atlas.core) > RULES.byBuilder) continue
    if (seen(look, area) >= RULES.enough || !mightGetTo(look, at) || byGuards(look, at)) continue
    let score = distance(at, from) + distance(at, first) * RULES.homeFirst
    if (mates.some((mate) => distance(mate, at) < RULES.apart)) score += RULES.crowded
    if (score > bestScore + SAME || (best && score >= bestScore - SAME && atlas.before(at, best.at) >= 0)) continue
    best = { square, at }
    bestScore = score
  }
  if (!best) looks.delete(mind.id)
  else if (was?.square !== best.square) looks.set(mind.id, { ...best, since: seconds })
  return best && best.at
}

/** Whether everything to begin a factory with has been found near home. */
function knowsHome({ known: { map }, atlas }: Look): boolean {
  const near = map.nodes.filter((node) => !node.contested && distance(areaCentre(map, node), atlas.core) <= AI.build.nearNodes * map.tile)
  return near.filter(({ kind }) => kind === 'gold').length > 1 && (['rock', 'iron', 'coal'] as const).every((kind) => near.some((node) => node.kind === kind))
}

type Square = { left: number; right: number; top: number; bottom: number }

/** Counted from its own corner of the map, as its Team faces: a map needn't be a whole number of squares, and the last ones are smaller. */
function squareAt({ known: { map }, atlas }: Look, column: number, row: number): Square {
  const part = (at: number, all: number): [number, number] => {
    const [from, to] = [at * RULES.square, Math.min(all, (at + 1) * RULES.square)]
    return atlas.forward > 0 ? [from, to] : [all - to, all - from]
  }
  const [[left, right], [top, bottom]] = [part(column, map.width), part(row, map.height)]
  return { left, right, top, bottom }
}

/** The share of a square that's been explored. */
function seen({ known }: Look, { left, right, top, bottom }: Square): number {
  let explored = 0
  for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) if (known.explored(y * known.map.width + x)) explored++
  return explored / ((right - left) * (bottom - top))
}

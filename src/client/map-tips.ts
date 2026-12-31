// Tooltips for what's on the map, which is no element of its own: an unseen one goes where it is, and is told that the mouse is over it.
// It never takes a click.

import type { Point } from '../sim/basics.ts'
import { RELIC_NAMES } from '../sim/content/relics.ts'
import type { Known } from '../sim/shared/known.ts'
import { toScreen, toWorld, type Camera } from './camera.ts'
import { groundSays, patchOf, spotAt } from './details.ts'
import { el, type Child } from './dom.ts'
import { findName, findSays, findUnder } from './find-marks.ts'
import { flagName, flagSays, flagUnder } from './flag-marks.ts'
import { relicSays, relicUnder } from './relic-marks.ts'
import { tipped } from './tips.ts'

/** The mouse rests on a patch of ground this long first, or crossing the map would flash one after the other. */
const REST_MS = 250

type Under = { key: string; name: string; says: () => Child[]; left: number; top: number; width: number; height: number; rest: number }

/** The gold, iron, coal, rock, forest or boulders under the mouse, with the box round the whole patch. */
function groundUnder(known: Known, camera: Camera, mouse: Point): Under | null {
  const { map } = known
  const spot = spotAt(known, toWorld(camera, mouse))
  const said = spot && groundSays(spot.is)
  if (!said) return null
  const patch = [...patchOf(map, spot)]
  const xs = patch.map((tile) => tile % map.width)
  const ys = patch.map((tile) => Math.floor(tile / map.width))
  const from = toScreen(camera, { x: Math.min(...xs) * map.tile, y: Math.min(...ys) * map.tile })
  const to = toScreen(camera, { x: (Math.max(...xs) + 1) * map.tile, y: (Math.max(...ys) + 1) * map.tile })
  return {
    key: `${spot.is} ${Math.min(...patch)}`, name: said.name, says: () => said.lines.map((line) => el('span', '', line)),
    left: from.x, top: from.y, width: to.x - from.x, height: to.y - from.y, rest: REST_MS,
  }
}

function relicTip(known: Known, camera: Camera, mouse: Point): Under | null {
  const under = relicUnder(known, camera, mouse)
  if (!under) return null
  const { relic, left, top, size } = under
  return { key: `${relic.id} ${relic.guarded} ${relic.inSight}`, name: RELIC_NAMES[relic.kind], says: () => relicSays(relic), left, top, width: size, height: size, rest: 0 }
}

function findTip(known: Known, camera: Camera, mouse: Point): Under | null {
  const under = findUnder(known, camera, mouse)
  if (!under) return null
  const { find, left, top, size } = under
  return { key: `${find.id} ${find.count} ${find.inSight}`, name: findName(find), says: () => findSays(find, known), left, top, width: size, height: size, rest: 0 }
}

function flagTip(known: Known, camera: Camera, mouse: Point): Under | null {
  const under = flagUnder(known, camera, mouse)
  if (!under) return null
  const { flag, left, top, size } = under
  return { key: `flag ${flag.tile} ${flag.owner} ${flag.inSight}`, name: flagName(flag), says: () => flagSays(flag, known), left, top, width: size, height: size, rest: 0 }
}

export function createMapTips(canvas: HTMLCanvasElement, camera: Camera) {
  const spot = el('div', 'map-spot')
  document.body.append(spot)
  let mouse: Point | null = null
  let shown: string | null = null
  let waiting = { key: '', since: 0 }
  addEventListener('mousemove', (event) => { mouse = event.target === canvas ? { x: event.clientX, y: event.clientY } : null })

  const tell = (on: Element): void => { on.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })) }

  /** Called every frame. The ground says nothing while the mouse is busy placing, aiming or dragging. */
  return (known: Known, now: number, busy: boolean): void => {
    const under = mouse && (relicTip(known, camera, mouse) ?? findTip(known, camera, mouse) ?? flagTip(known, camera, mouse) ?? (busy ? null : groundUnder(known, camera, mouse)))
    if (under && under.key !== waiting.key) waiting = { key: under.key, since: now }
    if (!under) waiting = { key: '', since: 0 }
    const found = under && now - waiting.since >= under.rest ? under : null
    if (found) Object.assign(spot.style, { left: `${found.left}px`, top: `${found.top}px`, width: `${found.width}px`, height: `${found.height}px` })
    const next = found?.key ?? null
    if (next === shown) return
    const was = shown
    shown = next
    if (found) {
      tipped(spot, found.name, found.says)
      tell(spot)
    } else if (was && mouse) tell(canvas) // or it's over something else by now, that has said so itself
  }
}

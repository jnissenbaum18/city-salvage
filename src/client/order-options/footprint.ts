// 4. Footprint: the place they'll stand, as big as they are, there until your Champion arrives. After Company of Heroes.
// Holding the button moves it about, and letting go sends them.

import type { Point } from '../../sim/basics.ts'
import { STARTING_FORMATION } from '../../sim/content/formations.ts'
import { bodyOf, type BodyKind } from '../../sim/content/kinds.ts'
import { TUNING } from '../../sim/content/tuning.ts'
import { rowsFor } from '../../sim/shared/sending.ts'
import type { Mark } from '../controls.ts'
import type { G } from '../paint.ts'
import { arrow, hammer, key, no, reticle } from './cursors.ts'
import { circle, COLOR, colorOf, corners, edged, fade, flat, NO, placeOf, settle, type Look, type OrderStyle } from './style.ts'

const LASTS = 1100

type Place = { at: Point; radius: number }
const worked = new WeakMap<Mark, { places: Place[] | null }>()

/** Where each will stand in rows, or null if they go in a square: the rule the server uses, asked only once, at the press. */
export function placesFor({ known }: Pick<Look, 'known'>, mark: Mark): Place[] | null {
  let found = worked.get(mark)
  if (!found) {
    const members = mark.goes.flatMap((id) => {
      const seen = known.byId.get(id)
      return seen ? [{ kind: seen.kind as BodyKind, x: seen.x, y: seen.y, formation: seen.formation ?? STARTING_FORMATION, together: seen.together ?? true, ahead: seen.ahead ?? null }] : []
    })
    const core = known.map.cores.find(({ team }) => team === known.view.you.team)!
    const type = mark.kind === 'attackMove' ? 'attackMove' : 'move'
    const rows = rowsFor(known.ground(), members, { type, to: mark.at }, core.x < known.map.width / 2 ? 1 : -1)
    // one alone just stands there
    const at = rows?.places ?? (members.length < 2 ? members.map(() => mark.at) : null)
    found = { places: at && members.map(({ kind }, i) => ({ at: at[i]!, radius: bodyOf(kind).radius })) }
    worked.set(mark, found)
  }
  return found.places
}

function print(g: G, radius: number, color: string, filled: number): void {
  circle(g, radius)
  g.globalAlpha *= filled
  g.fillStyle = color
  g.fill()
  g.globalAlpha /= filled
  edged(g, color, 2)
}

export const footprint: OrderStyle = {
  name: 'Footprint',
  about: 'The place they will stand, until they get there',
  lasts: LASTS,
  ground(look, mark, age) {
    if (mark.cant) return
    const color = colorOf(mark)
    const grown = mark.held ? 1 : 1.35 - 0.35 * settle(age, 170)
    const { target, goes } = mark
    if (target) {
      flat(look, placeOf(look, mark), fade(age, 260, 620), 1, (g) => {
        if (mark.kind !== 'attack') {
          g.fillStyle = color
          g.globalAlpha *= 0.3
          g.fillRect(-target.half, -target.half, target.half * 2, target.half * 2)
          g.globalAlpha /= 0.3
          corners(g, (target.half + 2) * grown, target.half * 0.6)
          edged(g, color, 2.5)
          return
        }
        print(g, (target.half + 7) * grown, color, 0.3)
        g.beginPath()
        for (let i = 0; i < 4; i++) {
          const [x, y] = [Math.cos(Math.PI / 4 + (i * Math.PI) / 2), Math.sin(Math.PI / 4 + (i * Math.PI) / 2)]
          g.moveTo(x * (target.half + 3) * grown, y * (target.half + 3) * grown)
          g.lineTo(x * (target.half + 17) * grown, y * (target.half + 17) * grown)
        }
        edged(g, color, 3)
      })
      return
    }
    const alpha = mark.held ? 1 : fade(age, goes.length > 1 ? 650 : 260, goes.length > 1 ? LASTS : 520)
    const places = placesFor(look, mark)
    if (places) {
      for (const { at, radius } of places) flat(look, at, alpha, 1, (g) => print(g, (radius + 4) * grown, color, 0.25))
      return
    }
    // marching Free, a move ends in a square, and which of them stands where in it only the server works out
    const across = Math.ceil(Math.sqrt(goes.length))
    const deep = Math.ceil(goes.length / across)
    const half = { x: (across * TUNING.formation) / 2, y: (deep * TUNING.formation) / 2 }
    flat(look, { x: mark.at.x, y: mark.at.y - (across - deep) * TUNING.formation * 0.5 * wayOf(look) }, alpha, 1, (g) => {
      g.beginPath()
      g.roundRect(-half.x * grown, -half.y * grown, half.x * 2 * grown, half.y * 2 * grown, 14)
      g.fillStyle = color
      g.globalAlpha *= 0.2
      g.fill()
      g.globalAlpha /= 0.2
      edged(g, color, 2)
    })
  },
  destination(look, at) {
    const champion = look.known.champion
    if (champion) flat(look, at, 0.8, 1, (g) => print(g, bodyOf(champion.kind as BodyKind).radius + 4, COLOR.move, 0.12))
  },
  cursor(meaning) {
    if (!meaning) return arrow()
    if (meaning.cant) return no()
    if (meaning.kind === 'attack') return reticle('#fff2ef', true)
    if (meaning.kind === 'open') return key()
    return meaning.kind === 'act' ? hammer() : reticle('#eef2f6', false)
  },
  noise: ({ kind, cant }) => cant ? NO
    : kind === 'attack' || kind === 'attackMove' ? [{ pitch: 210, seconds: 0.08, wave: 'triangle', loud: 0.09, to: 110 }, { pitch: 210, seconds: 0.08, wave: 'triangle', loud: 0.07, to: 110, after: 0.07 }]
    : [{ pitch: 190, seconds: 0.08, wave: 'sine', loud: 0.1, to: 90 }],
  hold: { every: 'release', shown: 'follows' },
  leans: true,
  places: true,
}

/** Which side of its square a short last row is on: each Team's groups stand their own way round. */
function wayOf({ known }: Look): number {
  const core = known.map.cores.find(({ team }) => team === known.view.you.team)!
  return core.x < known.map.width / 2 ? 1 : -1
}

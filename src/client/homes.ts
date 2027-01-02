// Where your Champion can come back: the Core, and each Mini-Core of your Team's, numbered from the one nearest the Core.

import { distance, type EntityId } from '../sim/basics.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { Known } from '../sim/shared/known.ts'
import { hasChampion } from '../sim/shared/roles.ts'
import type { Order } from '../sim/orders.ts'
import type { View } from '../sim/view.ts'
import { buildingPicture } from './talent-icons.ts'
import { el, type Child } from './dom.ts'
import { ownerLook } from './look.ts'
import { label, type G } from './paint.ts'
import { picture, tile } from './pieces.ts'
import { doing, tipped } from './tips.ts'

/** Your Team's finished Mini-Cores, or none for whoever has no Champion. */
export function miniCoresOf(view: View): EntityId[] {
  const me = view.players.find((player) => player.id === view.you.player)
  const core = view.entities.find((it) => it.kind === 'core' && it.team === view.you.team)
  if (!core || !hasChampion(me?.role ?? null)) return []
  return view.entities.filter((it) => it.kind === 'miniCore' && it.team === view.you.team && (it.built ?? 1) >= 1)
    .sort((a, b) => distance(a, core) - distance(b, core) || a.id - b.id).map((it) => it.id)
}

/** What the buttons depend on. */
export const homesState = (known: Known): unknown => [miniCoresOf(known.view), known.view.you.home]

/** A button for each, or nothing while there's only the Core. */
export function homeTiles({ view, me }: Known, send: (order: Order) => void): Child[] {
  const miniCores = miniCoresOf(view)
  if (!miniCores.length) return []
  const look = ownerLook(view, view.you.team, me.id)
  const made = (kind: 'core' | 'miniCore', at: EntityId | null, number: number | null, name: string, about: string): HTMLElement => {
    const on = view.you.home === at
    const button = tile(`home ${on ? 'on' : ''}`, () => send(at === null ? { type: 'comeBack' } : { type: 'comeBack', at }), picture(buildingPicture(kind, look)), number !== null && el('b', 'count', String(number)))
    return tipped(button, name, () => [el('span', '', about), doing(on ? 'Your Champion comes back here' : 'Click to come back here')])
  }
  return [
    el('span', 'said', 'Come back at'),
    made('core', null, null, 'Your Core', 'The quickest place to come back'),
    ...miniCores.map((id, i) => made('miniCore', id, i + 1, `Mini-Core ${i + 1}`, `It takes ${TUNING.champion.respawn.atMiniCore}s longer than your Core. If it falls, you come back at your Core`)),
  ]
}

/** Over each on the map: its number, and which of them you chose. */
export function drawHome(g: G, view: View, id: EntityId, x: number, y: number): void {
  const number = miniCoresOf(view).indexOf(id) + 1
  if (number > 0) label(g, view.you.home === id ? `${number}: you come back here` : String(number), x, y, view.you.home === id ? '#ffe27a' : '#dfe8f2', 12)
}

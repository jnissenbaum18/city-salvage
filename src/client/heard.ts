// Which noises an update calls for: what this Team was told, or saw happen on screen.

import type { Point } from '../sim/basics.ts'
import { bodyOf, kindOf, type BodyKind, type Kind } from '../sim/content/kinds.ts'
import type { Seen, View } from '../sim/view.ts'
import type { MadeName } from './sound.ts'

/** The ones that are files, in sounds/. */
export const RECORDED = ['sword', 'arrow', 'explosion', 'building', 'trained', 'gold', 'level', 'chest', 'wave', 'attack'] as const
export type Recorded = (typeof RECORDED)[number]
export type Heard = Recorded | MadeName

/** What reaches further than this throws or shoots. */
export const SHOOTS_FROM = 100
/** Gold that comes in at once and is at least this much is heard. Less is a trickle, such as from a mine. */
const GOLD_HEARD = 8

const isChampion = (kind: Kind): boolean => kindOf(kind).shape === 'body' && bodyOf(kind as BodyKind).role === 'champion'
const levelOf = (view: View): number => view.players.find(({ id }) => id === view.you.player)?.level ?? 0
const isClose = (by: Kind | null): boolean => by !== null && (kindOf(by).attack?.reach ?? 0) <= SHOOTS_FROM

/** `before` is the last View, or null when there's nothing to compare with, such as on joining. */
export function heardIn(before: View | null, view: View, onScreen: (at: Point) => boolean): Heard[] {
  const heard: Heard[] = view.told.map(({ bad }) => (bad ? 'no' : 'good'))
  if (before) {
    if ((view.bigMonster.here && !before.bigMonster.here) || (view.lord?.little.here && !before.lord?.little.here)) heard.push('monster')
    if (view.wave.coming && !before.wave.coming) heard.push('wave')
    // a teammate asks for something, or signals. Your own you've just pressed
    const { player } = view.you
    if (view.requests.some(({ id, asks }) => asks.some(({ by }) => by !== player) && !before.requests.some((it) => it.id === id)) ||
      view.signals.some(({ id, by }) => by !== player && !before.signals.some((it) => it.id === id))) heard.push('asked')
    if (levelOf(view) > levelOf(before)) heard.push('level')
    if (view.you.gold - before.you.gold >= GOLD_HEARD) heard.push('gold')
    const known = new Set(before.entities.map(({ id }) => id))
    const added = (it: Seen): boolean => it.owner === player && !known.has(it.id)
    if (view.entities.some((it) => added(it) && kindOf(it.kind).shape === 'building')) heard.push('building')
    // a Champion coming back isn't trained
    if (view.entities.some((it) => added(it) && kindOf(it.kind).shape === 'body' && !isChampion(it.kind))) heard.push('trained')
  }
  for (const event of view.events) {
    // "base under attack" would be wrong for a Champion out on the map
    if (event.type === 'alarm') heard.push(isChampion(event.kind) ? 'alarm' : 'attack')
    else if (event.type === 'shot') {
      const at = event.to ?? event.from
      // what comes out of the fog flew here
      if (at && onScreen(at)) heard.push(isClose(event.by) ? 'sword' : 'arrow')
    } else if (event.type !== 'healed' && event.type !== 'find' && onScreen(event.at)) {
      if (event.type === 'cast') heard.push('cast')
      else if (event.type === 'recall') { if (event.what !== 'cancelled') heard.push('cast') }
      else if (event.type === 'flag') { if (event.what === 'taken') heard.push('cast') }
      else if (event.type === 'relic') { if (event.what === 'opened') heard.push('chest') }
      else if (event.type === 'burst' && event.ability === 'volley') heard.push('arrow')
      else if (event.type === 'landed' || event.type === 'burst' || event.kind === 'core') heard.push('explosion')
    }
  }
  return heard
}

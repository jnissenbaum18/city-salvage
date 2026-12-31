// What a computer player's Engineer does with its Builders where nobody but the Hero has a Champion. They build and repair by themselves.
// One goes to see where the next building is to stand, or what's near home, and what's carried goes home.

import { distance, type Point } from '../sim/basics.ts'
import { countOf, GOODS } from '../sim/content/items.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { Seen } from '../sim/view.ts'
import { fromHome } from './atlas.ts'
import { placeToLook } from './explore.ts'
import type { Look } from './mind.ts'
import { AI } from './tuning.ts'

export function commandBuilders(look: Look): void {
  const { mind, known, atlas, send } = look
  const { view, builders } = known
  if (builders.length === 0) return
  const { inventory } = view.you
  if (countOf(inventory) >= AI.build.handInAt && GOODS.some((good) => (inventory[good] ?? 0) > 0 && view.base[good] < view.base.room)) {
    send({ type: 'handIn', target: atlas.core.id })
    return
  }
  const sites = atlas.ours.filter((it) => !it.built && it.owner === view.you.player).length
  // with every one of them wanted at a site, looking round waits
  const to = mind.visit ?? (!look.threat && sites < builders.length ? placeToLook(look, atlas.core) : null)
  if (to) {
    const goes = builders.find((it) => it.id === mind.walks?.id) ?? nearest(look, builders, to)
    if (mind.walks?.id === goes.id && distance(mind.walks.to, to) < TUNING.formation && !look.idle(goes)) return
    mind.walks = { id: goes.id, to }
    if (distance(goes, to) > AI.champion.atPlace) send({ type: 'move', to, units: [goes.id] })
    return
  }
  const out = builders.find((it) => it.id === mind.walks?.id)
  mind.walks = null
  // it stays where it was sent, so it's sent home
  const { ahead, aside } = TUNING.spawnBuilders
  if (out) send({ type: 'move', to: fromHome(atlas, ahead, aside), units: [out.id] })
}

const nearest = ({ atlas }: Look, builders: readonly Seen[], to: Point): Seen =>
  builders.reduce((best, it) => {
    const by = distance(it, to) - distance(best, to)
    return by < -1e-6 || (by <= 1e-6 && atlas.before(it, best) < 0) ? it : best
  })

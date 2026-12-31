// What a computer player's Champion does about finds: takes one it knows of when that's near and safe, and walks to the big one when
// it isn't fighting. Whoever of its Team is nearest goes.

import { distance, type Point } from '../sim/basics.ts'
import { FINDS } from '../sim/content/finds.ts'
import { takesFinds } from '../sim/shared/roles.ts'
import type { Seen, SeenFind } from '../sim/view.ts'
import { byGuards, canGetTo, wayTo } from './gates.ts'
import { isChampion } from './heroes.ts'
import { staysHome, type Look } from './mind.ts'
import { goTo, outnumbered } from './relics.ts'
import { AI } from './tuning.ts'

const RULES = AI.finds
const SAME = 1e-6

/** Whether it's gone after one. */
export function seekFind(look: Look): boolean {
  const { known, enemies, send, mind, seconds } = look
  const { champion, view } = known
  if (!champion || enemies.some((it) => distance(it, champion) < AI.champion.nearby)) return false
  const find = worthGoing(look, champion)
  if (!find) {
    mind.find = null
    return false
  }
  if (mind.find?.id !== find.id) mind.find = { id: find.id, since: seconds }
  // shut off, or somebody is always in the way
  if (seconds - mind.find.since > (find.big ? RULES.giveUpBigAfter : RULES.giveUpAfter)) mind.team.findsLeft.set(find.id, seconds + RULES.leaveFor)
  goTo(view.you.destination, champion, find, FINDS.reach / 2, (to) => send({ type: 'move', to }))
  return true
}

function worthGoing(look: Look, champion: Seen): SeenFind | null {
  const { known, atlas, mind, seconds } = look
  const { view } = known
  const mates = view.players.filter((player) => player.team === view.you.team && player.id !== view.you.player && (player.ai || !player.connected) && takesFinds(player.role))
    .flatMap((player) => view.entities.find((it) => it.owner === player.id && isChampion(it)) ?? [])
  let best: SeenFind | null = null
  for (const find of view.finds) {
    const away = distance(find, champion)
    if (find.big ? staysHome(look) || wayTo(look, champion, find) !== 'free' : away > RULES.near || !canGetTo(look, find) || byGuards(look, find)) continue
    if ((mind.team.findsLeft.get(find.id) ?? 0) > seconds) continue
    if (find.holds !== 'boost' && view.base[find.holds] >= view.base.room) continue
    if (mates.some((mate) => distance(mate, find) < away - SAME || (distance(mate, find) <= away + SAME && atlas.before(mate, champion) < 0))) continue
    if (outnumbered(look, find) || guarded(look, find)) continue
    if (best) {
      const by = away - distance(best, champion)
      if (by > SAME || (by >= -SAME && atlas.before(find, best) >= 0)) continue
    }
    best = find
  }
  return best
}

/** Monsters it can see round it would be a fight, for a crate. */
const guarded = ({ known }: Look, at: Point): boolean => known.view.entities.some((it) => it.team === null && distance(it, at) < RULES.monstersWithin)

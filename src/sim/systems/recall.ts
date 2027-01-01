// Recall (Peter, 31 Dec): with Roles, a Hero's Champion stands still for a while and is back beside its Core, or at the flag of a big Camp
// that its Team owns (flags.ts). It's free, and has to wait before the next one, counted from when it gets there. Losing health, a stun,
// a throw, a taunt, an ability or another Order cancels it, as with a chest (relics.ts), and then there's nothing to wait for. Damage that
// a barrier takes doesn't.

import { ticks, type Point } from '../basics.ts'
import { FLAGS } from '../content/camps.ts'
import { bodyOf } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import { standingSpot } from '../map/paths.ts'
import { hasChampion } from '../shared/roles.ts'
import { championOf, homeSpot, type Body, type Player, type World } from '../world.ts'
import { championsWho } from './grabbing.ts'
import { halt } from './movement.ts'
import { tellPlayer } from './notices.ts'

/** A place to recall to: beside the Core, or at the flag on a tile, and not while that's being taken. */
type Place = { flag: number | null; taken: boolean; comesOut(): Point }

/** Where they may recall to, the first of them by itself. */
function recallPlaces(world: World, player: Player): Place[] {
  const { core, footing, forward } = world.teams[player.team]
  const flags = world.flags.filter(({ big, owner }) => big && owner === player.team).map((flag): Place => ({
    flag: flag.tile, taken: flag.taking !== null,
    comesOut: () => standingSpot(footing, { x: flag.x - forward * FLAGS.comesOut, y: flag.y }, bodyOf(player.hero).radius, flag),
  }))
  return [...(world.entities.has(core) ? [{ flag: null, taken: false, comesOut: () => homeSpot(world, player) }] : []), ...flags]
}

/** Returns why it can't, or null. */
export function recall(world: World, player: Player, flag?: number): string | null {
  const body = championOf(world, player.id)
  const places = recallPlaces(world, player)
  const to = flag === undefined ? places[0] : places.find((it) => it.flag === flag)
  if (!body || player.role === null) return null
  if (!to) return 'Your Team has no big flag there'
  if (to.taken) return 'The enemy is taking that flag'
  // pressed again it goes on, and doesn't start over. It may still go somewhere else
  if (body.task.do === 'recall') {
    if (flag !== undefined) body.task.flag = to.flag
    return null
  }
  if (player.recallReady > world.tick) return null
  if (player.relics > 0) return 'You can’t recall with the strong Relic: carry it home'
  if (body.stunUntil > world.tick || body.tauntUntil > world.tick) return null
  halt(body)
  body.target = null
  body.job = null
  body.chasing = null
  body.lookAt = 0
  body.post = { x: body.x, y: body.y }
  body.task = { do: 'recall', flag: to.flag, since: world.tick }
  return null
}

const goesOn = (world: World, { player, body }: { player: Player; body: Body }, since: number): boolean =>
  body.path.length === 0 && body.stunUntil <= world.tick && body.tauntUntil <= world.tick && body.disturbedAt <= since && player.relics === 0

export function tickRecalls(world: World): void {
  for (const it of championsWho(world, hasChampion)) {
    const { player, body } = it
    const { task } = body
    if (task.do !== 'recall') continue
    const there = goesOn(world, it, task.since) ? recallPlaces(world, player).find(({ flag }) => flag === task.flag) : undefined
    if (!there || there.taken) {
      body.task = { do: 'idle' }
      body.post = { x: body.x, y: body.y }
      world.happened.push({ type: 'recall', what: 'cancelled', at: { x: body.x, y: body.y }, team: player.team })
      tellPlayer(world, player.id, 'Recall interrupted')
      continue
    }
    if (world.tick - task.since < ticks(TUNING.champion.recall.lasts)) continue
    world.happened.push({ type: 'recall', what: 'left', at: { x: body.x, y: body.y }, team: player.team })
    const at = there.comesOut()
    halt(body)
    body.x = at.x
    body.y = at.y
    body.post = { x: at.x, y: at.y }
    body.task = { do: 'idle' }
    body.searchAt = 0
    player.recallReady = world.tick + ticks(TUNING.champion.recall.wait)
    world.happened.push({ type: 'recall', what: 'arrived', at, team: player.team })
  }
}

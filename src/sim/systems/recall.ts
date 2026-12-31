// Recall (Peter, 31 Dec): with Roles, a Hero's Champion stands still for a while and is back beside its Core. It's free, and has to wait
// before the next one, counted from when it gets there. Losing health, a stun, a throw, a taunt, an ability or another Order cancels it,
// as with a chest (relics.ts), and then there's nothing to wait for. Damage that a barrier takes doesn't.

import { ticks, type EntityId } from '../basics.ts'
import { TUNING } from '../content/tuning.ts'
import { hasChampion } from '../shared/roles.ts'
import { championOf, homeSpot, type Body, type Player, type World } from '../world.ts'
import { championsWho } from './grabbing.ts'
import { halt } from './movement.ts'
import { tellPlayer } from './notices.ts'

/** Where they may recall to, the first of them by itself. Outposts go here once there are any. */
const recallPlaces = (world: World, player: Player): EntityId[] => [world.teams[player.team].core]

/** Returns why it can't, or null. */
export function recall(world: World, player: Player): string | null {
  const body = championOf(world, player.id)
  const [to] = recallPlaces(world, player)
  if (!body || to === undefined || player.role === null) return null
  // pressed again: it goes on, and doesn't start over
  if (body.task.do === 'recall' || player.recallReady > world.tick) return null
  if (player.relics > 0) return 'You can’t recall with the strong Relic: carry it home'
  if (body.stunUntil > world.tick || body.tauntUntil > world.tick) return null
  halt(body)
  body.target = null
  body.job = null
  body.chasing = null
  body.lookAt = 0
  body.post = { x: body.x, y: body.y }
  body.task = { do: 'recall', to, since: world.tick }
  return null
}

const goesOn = (world: World, { player, body }: { player: Player; body: Body }, since: number): boolean =>
  body.path.length === 0 && body.stunUntil <= world.tick && body.tauntUntil <= world.tick && body.disturbedAt <= since && player.relics === 0

export function tickRecalls(world: World): void {
  for (const it of championsWho(world, hasChampion)) {
    const { player, body } = it
    const { task } = body
    if (task.do !== 'recall') continue
    const there = goesOn(world, it, task.since) ? world.entities.get(task.to) : undefined
    if (there?.shape !== 'building') {
      body.task = { do: 'idle' }
      body.post = { x: body.x, y: body.y }
      world.happened.push({ type: 'recall', what: 'cancelled', at: { x: body.x, y: body.y }, team: player.team })
      tellPlayer(world, player.id, 'Recall interrupted')
      continue
    }
    if (world.tick - task.since < ticks(TUNING.champion.recall.lasts)) continue
    world.happened.push({ type: 'recall', what: 'left', at: { x: body.x, y: body.y }, team: player.team })
    const at = homeSpot(world, player)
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

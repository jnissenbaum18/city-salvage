// How the team talks and points things out. Anyone can Ping.

import type { EntityId, Vec3 } from '../basics.ts'
import type { HandlersFor } from '../commands.ts'
import { BALANCE } from '../content/index.ts'
import { emit } from '../events.ts'
import type { PingMeaning, Player, World } from '../world.ts'
import { eyeOf, lookAlong, selfOf } from './aim.ts'

export function tickTeam(world: World): void {
  world.pings = world.pings.filter((ping) => world.tick < ping.expiresAt)
  for (const ping of world.pings) {
    // A Ping on something that moves follows it for as long as the team can see it.
    const target = ping.follows !== null && world.knowledge.observedEntities.has(ping.follows) ? world.entities.get(ping.follows) : undefined
    if (target) ping.at = target.position
  }
}

function addPing(world: World, player: Player, meaning: PingMeaning, at: Vec3, follows: EntityId | null): void {
  const mine = world.pings.filter((p) => p.by === player.id)
  if (mine.length >= BALANCE.pingsEach) world.pings.splice(world.pings.indexOf(mine[0]!), 1)
  world.pings.push({ by: player.id, meaning, at, follows, expiresAt: world.tick + BALANCE.pingLifetime })
}

export const teamCommands: HandlersFor<'chat' | 'pingMap' | 'pingAim'> = {
  chat(world, player, { text }) {
    emit(world, { type: 'chat', from: player.id, text })
    return null
  },
  pingMap(world, player, { meaning, at, follows }) {
    addPing(world, player, meaning, at, follows)
    return null
  },
  pingAim(world, player, { meaning }) {
    const look = eyeOf(world, player)
    if (!look) return 'You have to be on foot or at a turret'
    const { at, target, hit } = lookAlong(world, look.eye, look.direction, BALANCE.pingRange, selfOf(player), false)
    if (!hit) return 'Nothing there to Ping'
    addPing(world, player, meaning, at, target?.kind === 'entity' ? target.id : null)
    return null
  },
}

// What's said to one Player alone.

import type { PlayerId } from '../basics.ts'
import type { World } from '../world.ts'

/** Most kept for one update. */
const MOST = 6

export function tellPlayer(world: World, id: PlayerId, text: string, bad = true): void {
  const player = world.players.get(id)
  if (!player || player.told.length >= MOST || player.told.some((said) => said.text === text)) return
  player.told.push({ text, bad })
}

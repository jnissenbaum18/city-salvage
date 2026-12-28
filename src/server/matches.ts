// A match as the real server starts it: the rules, with computer players in the AI seats.

import { levelFor, withComputers, type Difficulty } from '../ai/computers.ts'
import { DIFFICULTY } from '../ai/tuning.ts'
import type { CombatTest } from '../sim/content/combat-test.ts'
import type { Branch } from '../sim/content/talents.ts'
import { createMatch, type Match } from '../sim/match.ts'
import type { PlayerSetup, Secret } from '../sim/world.ts'

export type MatchPlayer = PlayerSetup & { lean?: Branch | null }
export type MatchOptions = { test: CombatTest; difficulty: Difficulty; roles: boolean }

export function setUpPlayers(players: readonly MatchPlayer[], difficulty: Difficulty): MatchPlayer[] {
  return players.map((player) =>
    player.ai ? { ...player, income: DIFFICULTY[levelFor(players, player.team, difficulty)].income } : player)
}

/** `aiSeed` is apart from the map's, which a map can give away. */
export function startMatch(seed: number, aiSeed: number, players: readonly MatchPlayer[], options: MatchOptions, secret?: Secret): Match {
  const setup = setUpPlayers(players, options.difficulty)
  return withComputers(createMatch(seed, setup, secret, options.test), setup, options.difficulty, aiSeed, false, options.roles)
}

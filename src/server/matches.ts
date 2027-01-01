// A match as the real server starts it: the rules, with computer players in the AI seats.

import { levelFor, withComputers, type Difficulty } from '../ai/computers.ts'
import { pickHeroes } from '../ai/heroes.ts'
import { DIFFICULTY } from '../ai/tuning.ts'
import type { CombatTest } from '../sim/content/combat-test.ts'
import type { HeroKind } from '../sim/content/heroes.ts'
import type { Branch } from '../sim/content/talents.ts'
import type { MapKind } from '../sim/map/types.ts'
import { createRandom } from '../sim/random.ts'
import { createWorld, type PlayerSetup, type Secret } from '../sim/world.ts'
import { devMatch, type DevMatch } from './dev/match.ts'

/** A computer player without a hero is given one that suits it. */
export type MatchPlayer = Omit<PlayerSetup, 'hero'> & { hero?: HeroKind | null; lean?: Branch | null }
export type MatchOptions = { test: CombatTest; difficulty: Difficulty; roles: boolean; /** Rivers and mountains unless it says otherwise. */ land?: MapKind }

export function setUpPlayers(players: readonly MatchPlayer[], difficulty: Difficulty): MatchPlayer[] {
  return players.map((player) =>
    player.ai ? { ...player, income: DIFFICULTY[levelFor(players, player.team, difficulty)].income } : player)
}

const castFor = (aiSeed: number, players: readonly MatchPlayer[], { difficulty }: MatchOptions) =>
  pickHeroes(setUpPlayers(players, difficulty), createRandom(aiSeed ^ 0x51f15e))

/** Anyone playing may turn it into anything with dev mode, and until they do it's as if that weren't there. `aiSeed` is apart from the map's, which a map can give away. */
export function startMatch(seed: number, aiSeed: number, players: readonly MatchPlayer[], options: MatchOptions, secret?: Secret): DevMatch {
  const setup = castFor(aiSeed, players, options)
  return devMatch(createWorld(seed, setup, secret, options.test, options.land), (match) => withComputers(match, setup, options.difficulty, aiSeed, false, options.roles))
}

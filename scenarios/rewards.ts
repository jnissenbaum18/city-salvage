// XP: the one split, what pays it and when, and who is told.

import { TEAMS, type EntityId, type PlayerId, type TeamId } from '../src/sim/basics.ts'
import { BODIES, BUILDINGS, type BodyKind } from '../src/sim/content/kinds.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { landHits } from '../src/sim/systems/combat.ts'
import { toNextLevel } from '../src/sim/shared/levels.ts'
import { rewardMade, teamLevelOf } from '../src/sim/systems/rewards.ts'
import { addBody, addBuilding, type Entity, type World } from '../src/sim/world.ts'
import { MIDDLE, near, openWorld, person, same, startServer, type Scenarios } from './harness.ts'

const A = 0 as PlayerId
const B = 1 as PlayerId
const teamOfThree = (): World => openWorld([person(0), person(0), person(0), person(1)])
const prey = (world: World, kind: BodyKind = 'beast'): Entity => addBody(world, kind, null, null, MIDDLE)

function hit(world: World, victim: Entity, amount: number, team: TeamId | null, player: PlayerId | null, byKind: 'champion' | 'core' | 'beast' = 'champion'): void {
  world.hits.push({ victim: victim.id, amount, team, player, by: 1 as EntityId, byKind })
  landHits(world)
}

function shares(world: World, expected: number[]): void {
  const players = [...world.players.values()]
  same('Players', players.length, expected.length)
  players.forEach((player, i) => near(`Player ${i}`, player.xp, expected[i]!, 1e-9))
}

export const rewards: Scenarios = {
  'an item made pays 5 XP: half kept, half divided over the Team, maker included': () => {
    const world = teamOfThree()
    rewardMade(world, B, 1)
    shares(world, [2.5 / 3, 2.5 + 2.5 / 3, 2.5 / 3, 0])
  },

  'alone, the maker gets all of it': () => {
    const world = openWorld()
    rewardMade(world, A, 1)
    shares(world, [5, 0])
  },

  'two items at once, as from a Fletcher, pay twice, by the same split': () => {
    const world = teamOfThree()
    rewardMade(world, A, 2)
    shares(world, [5 + 5 / 3, 5 / 3, 5 / 3, 0])
  },

  'every step of a chain pays its own maker': () => {
    const world = openWorld([person(0), person(0), person(1)])
    rewardMade(world, A, 1) // rock
    rewardMade(world, B, 1) // the stone made from it
    shares(world, [5, 5, 0])
  },

  "a kill pays 1.8 times the victim's value, by the same split": () => {
    const world = teamOfThree()
    hit(world, prey(world), 1e6, 0, A)
    const all = BODIES.beast.value * 1.8
    shares(world, [all / 2 + all / 6, all / 6, all / 6, 0])
  },

  'destroying a building is split the same way': () => {
    const world = teamOfThree()
    hit(world, addBuilding(world, 'tower', 1, null, MIDDLE), 1e6, 0, B)
    const all = BUILDINGS.tower.value * 1.8
    shares(world, [all / 6, all / 2 + all / 6, all / 6, 0])
  },

  "a Core's kill is divided evenly": () => {
    const world = teamOfThree()
    hit(world, prey(world), 1e6, 0, null, 'core')
    const each = (BODIES.beast.value * 1.8) / 3
    shares(world, [each, each, each, 0])
  },

  'hits that kill nothing pay nothing': () => {
    const world = teamOfThree()
    const victim = prey(world, 'brute')
    for (let i = 0; i < 5; i++) hit(world, victim, 10, 0, A)
    shares(world, [0, 0, 0, 0])
  },

  'what a monster kills pays nobody': () => {
    const world = teamOfThree()
    hit(world, addBody(world, 'grunt', 0, A, MIDDLE), 1e6, null, null, 'beast')
    shares(world, [0, 0, 0, 0])
  },

  'XP adds up to Levels, carries the rest over, and stops at 14': () => {
    const world = openWorld()
    const player = world.players.get(A)!
    rewardMade(world, A, 175) // 875 XP, and Level 2 is at 870
    same('Level', player.level, 2)
    near('left over', player.xp, 5, 1e-9)
    rewardMade(world, A, 100_000)
    same('highest', player.level, TUNING.xp.level.most)
    same('nothing after it', toNextLevel(player.level, null), null)
  },

  'Team levels need more from a bigger Team, and neither Team is special': () => {
    const world = openWorld([person(0), person(0), person(1), person(1)])
    for (const id of TEAMS) {
      const team = world.teams[id]
      team.xp = 7999
      same('just short', teamLevelOf(team), 1)
      team.xp = 8000
      same('level 2', teamLevelOf(team), 2)
      team.xp = 39000
      same('level 4', teamLevelOf(team), 4)
      team.xp = 62000
      same('level 5, the highest', teamLevelOf(team), 5)
    }
  },

  "everyone is told Levels and Team levels, and never the other Team's XP": () => {
    const game = startServer()
    const { blue, red, world } = game.duel()
    const maker = blue.view.you.player
    rewardMade(world, maker, 20)
    game.update()
    same('own XP', blue.view.you.xp, 100)
    same('not theirs', red.view.you.xp, 0)
    same('not one message to Red has it', red.wire.some((text) => /"xp":[1-9]/.test(text)), false)
    rewardMade(world, maker, 1000)
    game.update()
    same('Level is public', red.view.players.find((p) => p.id === maker)?.level, world.players.get(maker)!.level)
    same('Team level is public', red.view.teamLevels[0], 2)
  },
}

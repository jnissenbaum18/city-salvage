// The army a Team starts with: who gets which of it, where it stands, and that it can't end a match early.

import { TEAMS, ticks, type PlayerId, type TeamId } from '../src/sim/basics.ts'
import { withComputers } from '../src/ai/computers.ts'
import { bodyOf } from '../src/sim/content/kinds.ts'
import { stepsOf } from '../src/sim/content/talents.ts'
import { WAVES } from '../src/sim/content/waves.ts'
import { matchFrom, type Match } from '../src/sim/match.ts'
import { priceOf } from '../src/sim/shared/prices.ts'
import { startingRoom, startingUnits } from '../src/sim/shared/starting.ts'
import { whyUntrainable } from '../src/sim/shared/talents.ts'
import { populationRoom } from '../src/sim/systems/stats.ts'
import { createWorld, type Body, type Building, type World } from '../src/sim/world.ts'
import { twins } from './fairness.ts'
import { away, check, person, same, type Scenarios } from './harness.ts'

const SIZES = [1, 2, 3, 4, 5]
const teams = (size: number) => TEAMS.flatMap((team) => Array.from({ length: size }, () => person(team)))
const armyOf = (world: World, team?: TeamId): Body[] =>
  [...world.entities.values()].filter((it): it is Body => it.shape === 'body' && it.team !== null && (team === undefined || it.team === team) && bodyOf(it.kind).role === 'army')
const coreOf = (world: World, team: TeamId): Building => world.entities.get(world.teams[team].core) as Building
const run = (world: World, match: Match, seconds: number): void => { for (let i = 0; i < ticks(seconds) && world.winner === null; i++) match.tick() }

const living = (world: World, camp: World['camps'][number]): number => camp.monsters.filter((id) => world.entities.has(id)).length

/** Blue sends all it has at Red's Core and keeps sending it, for four minutes. */
function rush(world: World, champions: boolean): void {
  const match = matchFrom(world)
  const core = coreOf(world, 1)
  for (let i = 0; i < 120 && world.winner === null; i++) {
    for (const { id, team, champion } of world.players.values()) {
      const units = [...world.entities.values()].filter((it) => it.owner === id && (champions || it.id !== champion)).map((it) => it.id)
      if (team === 0 && units.length) match.send(id, { type: 'attackMove', to: { x: core.x, y: core.y }, units })
    }
    run(world, match, 2)
  }
}

export const starting: Scenarios = {
  'a Team starts with 6 Grunts and 4 Archers in all, whatever its size, and nobody with more than one Unit more than another': () => {
    for (const size of SIZES) {
      const world = createWorld(4, [...teams(size)])
      for (const team of TEAMS) {
        const army = armyOf(world, team)
        same(`${size} a side`, ['grunt', 'archer'].map((kind) => army.filter((it) => it.kind === kind).length), [6, 4])
        const each = [...world.players.values()].filter((player) => player.team === team).map(({ id }) => army.filter((it) => it.owner === id).length)
        check(`${size} a side: ${each}`, Math.max(...each) - Math.min(...each) <= 1)
      }
    }
  },

  'someone alone has all of it and room for 16, and each of three has 2 Grunts, an Archer or two, and room for 8': () => {
    const world = createWorld(4, [person(0), person(0), person(0), person(1)])
    const has = [...world.players.values()].map((player) => [
      ...['grunt', 'archer'].map((kind) => armyOf(world).filter((it) => it.owner === player.id && it.kind === kind).length), populationRoom(world, player),
    ])
    same('Grunts, Archers and room', has, [[2, 2, 8], [2, 1, 8], [2, 1, 8], [6, 4, 16]])
  },

  'shared by one, as it will be with an Army player, it is all theirs in a Team of any size': () => {
    same('all', [startingUnits(1, 0).length, startingRoom(1)], [10, 16])
  },

  'they start in rows, Grunts in front, clear of the Core, trees, rock and each other on every map, and the same turned round': () => {
    for (const size of SIZES) {
      for (let seed = 0; seed < 60; seed++) {
        const world = createWorld(seed, teams(size))
        const where = `map ${seed}, ${size} a side`
        const { tile, nodes, rocks, cores } = world.map
        const twin = twins(world)
        for (const it of armyOf(world)) {
          const { radius } = bodyOf(it.kind)
          for (const { x, y, w, h } of [...nodes, ...rocks, ...cores]) {
            const to = { x: Math.max(x * tile, Math.min(it.x, (x + w) * tile)), y: Math.max(y * tile, Math.min(it.y, (y + h) * tile)) }
            check(`${where}: clear of what's at ${x},${y}`, away(it, to) >= radius)
          }
          for (const other of world.entities.values())
            if (other !== it && other.shape === 'body') check(`${where}: clear of the ${other.kind}`, away(it, other) >= radius + bodyOf(other.kind).radius)
          same(`${where}: a twin`, twin(it), null)
        }
        for (const team of TEAMS) {
          const ahead = (kind: string): number[] => armyOf(world, team).filter((it) => it.kind === kind).map((it) => (it.x - coreOf(world, team).x) * world.teams[team].forward)
          check(`${where}: Grunts in front`, Math.min(...ahead('grunt')) > Math.max(...ahead('archer')) + 20)
          same(`${where}: one row each`, [new Set(ahead('grunt')).size, new Set(ahead('archer')).size], [1, 1])
        }
      }
    }
  },

  'an Archer needs no talent and costs only gold, and that Step of the Army Branch is Giants alone': () => {
    same('no talent', whyUntrainable([], 'archer', null), null)
    const { gold, ...goods } = priceOf([], 'archer')
    same('gold', gold, 45)
    check('no goods', Object.values(goods).every((many) => many === 0))
    same('the Step', stepsOf('champion', 'army')[1]!.options.map(({ id }) => id), ['giants'])
  },

  'by itself the starting army cannot take a Core, even with nobody there to defend it': () => {
    // maps on which it gets there: on many, the Camps on the way are the end of it
    for (const [size, seed] of [[1, 2], [3, 3]] as const) {
      const world = createWorld(seed, teams(size))
      world.waves.nextAt = Infinity
      for (const it of world.entities.values()) if (it.shape === 'body' && it.team === 1) world.entities.delete(it.id)
      for (const player of world.players.values()) player.respawnAt = player.team === 1 ? Infinity : null
      rush(world, false)
      const core = coreOf(world, 1)
      check(`${size} a side: it hurt the Core, so this tested something`, core.health < core.maxHealth)
      check(`${size} a side: over half is left`, core.health > core.maxHealth * 0.5)
      same(`${size} a side: and the army is gone`, armyOf(world, 0).length, 0)
    }
  },

  'nor with every Champion along, against a Team that gives no Orders at all': () => {
    for (const size of [1, 3]) {
      const world = createWorld(2, teams(size))
      world.waves.nextAt = Infinity
      rush(world, true)
      const core = coreOf(world, 1)
      check(`${size} a side: hardly touched`, core.health > core.maxHealth * 0.8)
    }
  },

  'left alone it stays home and leaves Camps be, and with the Core beats the first wave': () => {
    for (const size of [1, 3]) {
      const world = createWorld(5, teams(size))
      world.bigMonster.backAt = Infinity
      const match = matchFrom(world)
      const camps = world.camps.map((camp) => living(world, camp))
      run(world, match, WAVES.first - 1)
      same(`${size} a side: nobody lost`, armyOf(world).length, 20)
      same(`${size} a side: every Camp as it was`, world.camps.map((camp) => living(world, camp)), camps)
      run(world, match, 90)
      same(`${size} a side: the wave is beaten`, [...world.entities.values()].filter((it) => it.shape === 'body' && it.wave !== null).length, 0)
      for (const team of TEAMS) check('and the Core unhurt', coreOf(world, team).health === coreOf(world, team).maxHealth)
    }
  },

  'it can clear a Camp near home from the start': () => {
    const world = createWorld(5, teams(1))
    const match = matchFrom(world)
    const camp = world.camps.filter(({ kind }) => kind !== 'brute').sort((a, b) => away(a.at, coreOf(world, 0)) - away(b.at, coreOf(world, 0)))[0]!
    check('there are monsters', living(world, camp) > 0)
    match.send(0 as PlayerId, { type: 'attackMove', to: camp.at, units: armyOf(world, 0).map((it) => it.id) })
    for (let i = 0; i < 40 && living(world, camp); i++) run(world, match, 1)
    same('cleared', living(world, camp), 0)
    check('without losing much', armyOf(world, 0).length >= 8)
  },

  'computer players keep it for their first two minutes, and have a Gold Mine and a Barracks by then': () => {
    for (const size of [1, 3]) {
      for (const seed of [1, 2]) {
        const setup = teams(size).map((player) => ({ ...player, ai: true }))
        const world = createWorld(seed, setup)
        const army = armyOf(world).map((it) => it.id)
        const match = withComputers(matchFrom(world), setup, 'normal', seed)
        run(world, match, 120)
        same(`map ${seed}, ${size} a side: all alive`, army.filter((id) => !world.entities.has(id)).length, 0)
        for (const team of TEAMS)
          for (const kind of ['goldMine', 'barracks']) check(`map ${seed}, ${size} a side: a ${kind}`, [...world.entities.values()].some((it) => it.team === team && it.kind === kind && it.shape === 'building' && it.built >= 1))
      }
    }
  },
}

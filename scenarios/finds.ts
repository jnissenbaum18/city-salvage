// Finds: where crates lie, when more come, who takes them and what that gives.

import { withComputers } from '../src/ai/computers.ts'
import { distance, TEAMS, ticks, type PlayerId, type Point, type TeamId } from '../src/sim/basics.ts'
import { FINDS, type FindHolds } from '../src/sim/content/finds.ts'
import { HEROES } from '../src/sim/content/heroes.ts'
import { bodyOf } from '../src/sim/content/kinds.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { worldSize } from '../src/sim/map/shape.ts'
import { canStand } from '../src/sim/map/terrain.ts'
import { matchFrom } from '../src/sim/match.ts'
import type { Role } from '../src/sim/shared/roles.ts'
import { putFind } from '../src/sim/systems/finds.ts'
import { roomFor, speedOf } from '../src/sim/systems/stats.ts'
import { addBody, addBuilding, createWorld, type Find, type PlayerSetup, type World } from '../src/sim/world.ts'
import { champion, check, MIDDLE, near, openWorld, person, put, same, type Scenarios } from './harness.ts'

const BLUE = 0 as PlayerId
const RED = 1 as PlayerId
const WIDEST = Math.max(...HEROES.map((hero) => bodyOf(hero).radius))
const THREE: PlayerSetup[] = TEAMS.flatMap((team) => [person(team), person(team), person(team)])

function playing(world: World = openWorld()) {
  const match = matchFrom(world)
  return {
    world, match,
    player: (id: number) => world.players.get(id as PlayerId)!,
    run: (seconds: number): void => { for (let i = 0; i < ticks(seconds); i++) match.tick() },
  }
}

/** Champions out of the way that hurt nobody, and one find. */
function standing(holds: FindHolds, players: PlayerSetup[] = [person(0), person(1)], at: Point = MIDDLE) {
  const it = playing(openWorld(players))
  for (const { id, champion: has } of it.world.players.values()) {
    if (has === null) continue
    champion(it.world, id).readyAt = Infinity
    put(champion(it.world, id), { x: MIDDLE.x, y: 150 + id * 60 })
  }
  return { ...it, find: putFind(it.world, holds, at) }
}

/** On to the tick before this one, without playing what comes between. */
const skipTo = (world: World, seconds: number): void => { world.tick = ticks(seconds) - 1 }

export const finds: Scenarios = {
  'three lie on each side at the start, and four on the bigger map, the same for both Teams, on open ground, away from Cores, Camps and the edge, and nobody is told': () => {
    const kinds = new Set<string>()
    const places = new Set<string>()
    for (const players of [[person(0), person(1)], THREE]) {
      for (let seed = 0; seed < 12; seed++) {
        const world = createWorld(seed, players)
        const { width, height } = worldSize(world.map)
        same(`map ${seed}: how many`, world.finds.length, players === THREE ? 8 : 6)
        const cores = TEAMS.map((team) => world.entities.get(world.teams[team].core)!)
        for (let i = 0; i < world.finds.length; i += 2) {
          const [one, twin] = [world.finds[i]!, world.finds[i + 1]!]
          same('turned half round', [twin.x, twin.y], [width - one.x, height - one.y])
          same('with the same in it', [twin.holds, twin.count], [one.holds, one.count])
          near('as far from either Core', distance(one, cores[0]!), distance(twin, cores[1]!), 1e-6)
          same('one on each side', [one, twin].map((it) => distance(it, cores[0]!) < distance(it, cores[1]!)).sort(), [false, true])
          kinds.add(one.holds)
          places.add(`${one.x} ${one.y}`)
        }
        for (const find of world.finds) {
          check('open ground', canStand(world.terrain, find, WIDEST))
          check('away from Cores', cores.every((core) => distance(core, find) >= FINDS.places.fromCores))
          check('away from the edge', Math.min(find.x, find.y, width - find.x, height - find.y) >= FINDS.places.fromEdge)
          check('away from Camps', world.camps.every((camp) => distance(camp.at, find) >= FINDS.places.fromCamps))
        }
        const match = matchFrom(world)
        for (const id of world.players.keys()) same(`map ${seed}: nobody knows`, match.view(id).finds, [])
      }
    }
    check('in many places', places.size > 60)
    same('early kinds and boosts', [...kinds].sort(), [...FINDS.goods.early, 'boost'].sort())
  },

  'a Champion that stands still on one for a second brings its goods into Team storage, and earns nothing by it': () => {
    const it = standing('iron')
    const team = it.world.teams[0]
    const [had, gold, other, xp, teamXp] = [team.goods.iron, it.player(0).gold, it.player(1).gold, it.player(0).xp, team.xp]
    put(champion(it.world, 0), { x: MIDDLE.x + FINDS.reach - 2, y: MIDDLE.y })
    it.run(FINDS.grab)
    same('not yet', [it.world.finds.length, team.goods.iron], [1, had])
    it.match.tick()
    same('there', [it.world.finds.length, team.goods.iron], [0, had + FINDS.amount])
    same('no XP', [it.player(0).xp, team.xp], [xp, teamXp])
    same('no more gold than the other Team has', it.player(0).gold - gold, it.player(1).gold - other)
    same('nothing in the Backpack', it.player(0).inventory, {})
    check('its Team is told', it.player(0).told.some(({ text }) => text.includes(`found ${FINDS.amount} iron`)))
    same('the other is not', it.player(1).told, [])
  },

  'walking starts it over, and Units and Builders never take one': () => {
    const it = standing('planks')
    const me = champion(it.world, 0)
    put(me, MIDDLE)
    it.run(FINDS.grab * 0.8)
    me.x += 5
    it.run(FINDS.grab * 0.8)
    same('started over', it.world.finds.length, 1)
    put(me, { x: MIDDLE.x, y: 150 })
    for (const kind of ['grunt', 'builder'] as const) {
      const body = addBody(it.world, kind, 0, BLUE, MIDDLE)
      body.task = { do: 'hold' }
      it.run(3)
      same(kind, it.world.finds.length, 1)
      it.world.entities.delete(body.id)
    }
  },

  'a boost heals a third and makes that Champion a quarter faster for 20 seconds, and takes no place for Gear': () => {
    const it = standing('boost')
    const me = champion(it.world, 0)
    const usual = speedOf(it.world, me)
    me.health = me.maxHealth * 0.2
    put(me, MIDDLE)
    it.run(FINDS.grab + 0.1)
    same('taken', it.world.finds, [])
    near('healed', me.health / me.maxHealth, 0.2 + FINDS.boost.heals, 0.05)
    near('faster', speedOf(it.world, me), usual * FINDS.boost.faster, 1e-6)
    check('which shows', it.match.view(BLUE).entities.find(({ id }) => id === me.id)!.hasted)
    same('no Gear', [it.player(0).gear, it.world.teams[0].goods.iron], [[], openWorld().teams[0].goods.iron])
    it.run(FINDS.boost.lasts)
    near('and then not', speedOf(it.world, me), usual, 1e-6)
  },

  'what Team storage has no room for stays in the crate, and it says why once': () => {
    const it = standing('iron')
    const team = it.world.teams[0]
    const room = roomFor(it.world, team)
    team.goods.iron = room - 4
    put(champion(it.world, 0), MIDDLE)
    it.run(FINDS.grab + 0.1)
    same('four went in', [team.goods.iron, it.world.finds.map(({ count }) => count)], [room, [FINDS.amount - 4]])
    it.match.updateSent()
    it.run(3)
    same('no more', [team.goods.iron, it.world.finds.length], [room, 1])
    const why = (): number => it.player(0).told.filter(({ text }) => text.includes('no room')).length
    check('told at most once', why() <= 1)
    same('and shown with what is left', it.match.view(BLUE).finds.map(({ count }) => count), [FINDS.amount - 4])
    team.goods.iron = 0
    it.run(FINDS.grab + 0.1)
    same('with room, the rest', [team.goods.iron, it.world.finds.length], [FINDS.amount - 4, 0])
  },

  'either Team takes any of them, and with both on it nobody does until one has gone': () => {
    const it = standing('planks')
    put(champion(it.world, 0), { x: MIDDLE.x - 18, y: MIDDLE.y })
    put(champion(it.world, 1), { x: MIDDLE.x + 18, y: MIDDLE.y })
    const had = it.world.teams[1].goods.planks
    it.run(4)
    same('nobody', [it.world.finds.length, it.world.finds[0]!.grab], [1, null])
    put(champion(it.world, 0), { x: MIDDLE.x - 300, y: MIDDLE.y })
    it.run(FINDS.grab + 0.1)
    same('then the one who stayed', [it.world.finds.length, it.world.teams[1].goods.planks], [0, had + FINDS.amount])
  },

  'of two teammates as near, which one gets a boost is mirrored for the other Team': () => {
    const got = TEAMS.map((team) => {
      const it = standing('boost', [person(0), person(0), person(1), person(1)])
      const mine = [...it.world.players.values()].filter((player) => player.team === team)
      mine.forEach((player, i) => put(champion(it.world, player.id), { x: MIDDLE.x + (i ? 20 : -20), y: MIDDLE.y }))
      it.run(FINDS.grab + 0.1)
      const one = mine.find((player) => champion(it.world, player.id).boostUntil > it.world.tick)!
      return (champion(it.world, one.id).x - MIDDLE.x) * it.world.teams[team as TeamId].forward > 0
    })
    same('the same as each faces', got[1], got[0])
  },

  'with Roles only the Hero takes them, and in the open game everyone with a Champion does': () => {
    const roles = ([0, 1] as const).flatMap((team) => (['hero', 'army', 'engineer'] as Role[]).map((role) => ({ ...person(team), role })))
    const it = standing('planks', roles)
    for (const thing of [...it.world.entities.values()]) if (thing.shape === 'body' && bodyOf(thing.kind).role !== 'champion') it.world.entities.delete(thing.id)
    for (const [i, kind] of (['grunt', 'builder'] as const).entries()) {
      const body = addBody(it.world, kind, 0, (i + 1) as PlayerId, { x: MIDDLE.x + i * 20 - 10, y: MIDDLE.y })
      body.task = { do: 'hold' }
    }
    it.run(3)
    same('not the Army or the Engineer', it.world.finds.length, 1)
    for (const thing of [...it.world.entities.values()]) if (thing.shape === 'body' && bodyOf(thing.kind).role !== 'champion') it.world.entities.delete(thing.id)
    put(champion(it.world, 0), MIDDLE)
    it.run(FINDS.grab + 0.1)
    same('the Hero', it.world.finds.length, 0)
    for (const id of [0, 1, 2]) {
      const open = standing('planks', THREE)
      put(champion(open.world, id), MIDDLE)
      open.run(FINDS.grab + 0.1)
      same(`Player ${id}`, open.world.finds.length, 0)
    }
  },

  'one more comes on each side every 3 minutes, unannounced, until too many lie there: 10, or 14 on the bigger map': () => {
    for (const [players, most] of [[[person(0), person(1)], 10], [THREE, 14]] as const) {
      const world = createWorld(4, [...players])
      world.waves.nextAt = world.bigMonster.backAt = world.bigFind.landsAt = Infinity
      const it = playing(world)
      for (const id of world.players.keys()) Object.assign(champion(world, id), { maxHealth: 1e9, health: 1e9, readyAt: Infinity })
      let had = world.finds.length
      for (let time = 1; time < 6; time++) {
        skipTo(world, FINDS.every * time)
        it.match.updateSent()
        it.match.tick()
        const now = Math.min(most, had + 2)
        same(`after ${time * FINDS.every} s`, world.finds.length, now)
        if (now > had) {
          const [one, twin] = world.finds.slice(-2) as [Find, Find]
          const { width, height } = worldSize(world.map)
          same('turned half round', [twin.x, twin.y], [width - one.x, height - one.y])
          for (const id of [BLUE, RED]) check('out of sight', it.match.view(id).finds.every(({ x, y }) => x !== one.x || y !== one.y))
        }
        for (const id of [0, 1]) same('nobody is told', it.player(id).told.filter(({ text }) => text.includes('find')), [])
        had = now
      }
      same('as many as may be', had, most)
      world.finds = world.finds.slice(2)
      skipTo(world, FINDS.every * 6)
      it.match.tick()
      same('and more once some are taken', world.finds.length, most)
    }
  },

  'from 10 minutes on they hold steel and weapons, and what lay there before keeps what it held': () => {
    const world = createWorld(2, [person(0), person(1)])
    const it = playing(world)
    const before = world.finds.map(({ holds }) => holds)
    world.nextFinds = world.bigFind.landsAt = 0
    skipTo(world, FINDS.lateAfter)
    world.waves.nextAt = Infinity
    it.match.tick()
    same('as it was', world.finds.slice(0, before.length).map(({ holds }) => holds), before)
    const late: readonly FindHolds[] = [...FINDS.goods.late, 'boost']
    const come = world.finds.slice(before.length)
    same('a pair and the big one', come.length, 3)
    check('late kinds', come.every(({ holds }) => late.includes(holds)))
  },

  'a big one lands near the middle every 6 minutes, as far from either Core, and both Teams are told where 30 seconds before': () => {
    for (const players of [[person(0), person(1)], THREE]) for (let seed = 0; seed < 6; seed++) {
      const world = createWorld(seed, players)
      world.waves.nextAt = world.nextFinds = Infinity
      const it = playing(world)
      const views = () => [...world.players.keys()].map((id) => it.match.view(id))
      const cores = TEAMS.map((team) => world.entities.get(world.teams[team].core)!)
      const middle = { x: worldSize(world.map).width / 2, y: worldSize(world.map).height / 2 }
      const sides: number[] = []
      // later where crossings are shut
      const first = players === THREE ? TUNING.gates.firstBigFind : FINDS.big.every
      for (const time of [first, first + FINDS.big.every]) {
        skipTo(world, time - FINDS.big.warning)
        same('nothing before', views().map(({ bigFind }) => bigFind), views().map(() => null))
        it.match.tick()
        const [one, ...rest] = views()
        check('told', one!.bigFind !== null && one!.bigFind.landsAt === ticks(time) && one!.told.some(({ text }) => text.includes('big find')))
        for (const view of rest) same('the same for everyone', view.bigFind, one!.bigFind)
        skipTo(world, time)
        it.match.tick()
        const big = world.finds.filter((find) => find.big)
        same('one, with three times as much', big.map(({ count }) => count), [FINDS.amount * FINDS.big.times])
        for (const view of views()) check('shown to both', view.bigFind === null && view.finds.some((find) => find.big && find.id === big[0]!.id))
        near('as far from either Core', distance(big[0]!, cores[0]!), distance(big[0]!, cores[1]!), 1e-6)
        check('clear of the big monster', distance(big[0]!, middle) > TUNING.bigMonster.leash)
        check('open ground', canStand(world.terrain, big[0]!, WIDEST))
        sides.push(Math.sign((big[0]!.y - middle.y) || big[0]!.x - middle.x))
      }
      same('on the other side of the middle next time', sides[1], -sides[0]!)
    }
  },

  'the next big one takes the place of the last, so its news never says whether anyone took that': () => {
    const told = [false, true].map((taken) => {
      const it = standing('planks')
      const { world } = it
      world.finds = []
      world.bigFind.landsAt = 1
      it.match.tick()
      it.match.tick()
      same('there', world.finds.length, 1)
      if (taken) world.finds = []
      world.bigFind.landsAt = world.tick + 1
      it.match.tick()
      return it.match.view(RED).finds.map(({ x, y, big }) => [x, y, big])
    })
    same('one, either way', told[0]!.length, 1)
    same('the same', told[1], told[0])
  },

  'one that is built on moves to the nearest open ground': () => {
    const it = standing('planks', [person(0), person(1)], { x: 900, y: 700 })
    const { tile } = it.world.map
    const { x, y } = it.find
    addBuilding(it.world, 'house', 0, BLUE, { x: Math.floor(x / tile) * tile, y: Math.floor(y / tile) * tile })
    it.match.tick()
    check('open', canStand(it.world.terrain, it.find, WIDEST))
    check('and near', distance(it.find, { x, y }) < tile * 5 && distance(it.find, { x, y }) > 0)
    put(champion(it.world, 0), it.find)
    it.run(FINDS.grab + 0.1)
    same('and can be taken', it.world.finds.length, 0)
  },

  'a Team sees one when it looks there, and then it stays marked as last seen until the Team sees it gone': () => {
    const at = { x: 700, y: 640 }
    const it = standing('iron', [person(0), person(1)], at)
    const shown = () => it.match.view(BLUE).finds.map(({ holds, x, y, inSight }) => [holds, x, y, inSight])
    it.match.tick()
    same('nobody is told', [shown(), it.match.view(RED).finds], [[], []])
    put(champion(it.world, 0), { x: at.x + 150, y: at.y })
    it.match.tick()
    same('in sight', shown(), [['iron', at.x, at.y, true]])
    put(champion(it.world, 0), { x: MIDDLE.x, y: 150 })
    it.match.tick()
    same('remembered', shown(), [['iron', at.x, at.y, false]])
    put(champion(it.world, 1), at)
    it.run(FINDS.grab + 0.1)
    same('taken, which it has not seen', [it.world.finds.length, shown()], [0, [['iron', at.x, at.y, false]]])
    put(champion(it.world, 1), { x: MIDDLE.x, y: 60 })
    put(champion(it.world, 0), { x: at.x + 150, y: at.y })
    it.match.tick()
    same('until it looks', shown(), [])
  },

  'a computer Hero takes one it knows of near by, for its Team, and goes to the big one': () => {
    const setup = [{ ...person(0), ai: true, role: 'hero' as const }, { ...person(0), role: 'army' as const }, { ...person(0), role: 'engineer' as const }, person(1)]
    const world = openWorld(setup)
    const match = withComputers(matchFrom(world), setup, 'normal', 3)
    champion(world, 3).readyAt = Infinity
    const core = world.entities.get(world.teams[0].core)!
    const { forward } = world.teams[0]
    const had = world.teams[0].goods.planks
    putFind(world, 'planks', { x: core.x + 420 * forward, y: core.y })
    for (let i = 0; i < ticks(30) && world.finds.length; i++) match.tick()
    same('taken', [world.finds.length, world.teams[0].goods.planks], [0, had + FINDS.amount])
    world.bigFind.landsAt = world.tick + 1
    match.tick()
    match.tick()
    same('the big one is there', world.finds.length, 1)
    put(champion(world, 3), { x: 60, y: 60 })
    for (let i = 0; i < ticks(60) && world.finds.length; i++) match.tick()
    same('and taken too', world.finds.length, 0)
  },

  'computer players that choose alike are as good at finds on either side': () => {
    // on some maps their factory planning isn't mirrored, finds or not: a known bug in HANDOFF.md
    for (const seed of [4, 5]) {
      const setup = TEAMS.map((team) => ({ ...person(team), ai: true, lean: 'hero' as const }))
      const world = createWorld(seed, setup)
      world.bigMonster.backAt = Infinity
      const match = withComputers(matchFrom(world), setup, 'normal', seed, true)
      const { width, height } = worldSize(world.map)
      const where = (team: TeamId): string[] => [...world.entities.values()].filter((e) => e.team === team)
        .map((e) => `${e.kind} ${(team ? width - e.x : e.x).toFixed(2)} ${(team ? height - e.y : e.y).toFixed(2)}`).sort()
      let least = world.finds.length
      for (let i = 0; i < 200; i++) {
        for (let j = 0; j < ticks(1); j++) match.tick()
        least = Math.min(least, world.finds.length)
        same(`map ${seed}, mirrored after ${i + 1} s`, where(1), where(0))
      }
      check('and they took some, so this tested something', least < FINDS.eachSide * 2)
    }
  },
}

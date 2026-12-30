// Neither Team is favored: mirrored Orders give a mirrored match, whoever is listed first.

import type { PlayerId, Point, TeamId } from '../src/sim/basics.ts'
import { HEROES, type HeroKind } from '../src/sim/content/heroes.ts'
import { worldSize } from '../src/sim/map/shape.ts'
import { RELICS, RELIC_IDS } from '../src/sim/content/relics.ts'
import { giveRelic } from '../src/sim/systems/shop.ts'
import { matchFrom } from '../src/sim/match.ts'
import type { Order } from '../src/sim/orders.ts'
import { createRandom } from '../src/sim/random.ts'
import { createWorld, type Entity, type World } from '../src/sim/world.ts'
import { check, person, same, type Scenarios } from './harness.ts'

/** The entity that is this one turned half round. */
export function twins(world: World): (entity: Entity) => string | null {
  const { width, height } = worldSize(world.map)
  const others = [...world.entities.values()]
  return (it) => {
    const to = { x: width - it.x, y: height - it.y }
    const team = it.team === null ? null : 1 - it.team
    const twin = others.find((o) => o.kind === it.kind && o.team === team && o.x === to.x && o.y === to.y && Math.abs(o.health - it.health) < 1e-4)
    return twin ? null : `${it.kind} of Team ${it.team} at ${it.x.toFixed(2)},${it.y.toFixed(2)} with ${it.health.toFixed(2)}`
  }
}

export function mirroredMatch(seed: number, size: number, test: 'off' | 'dash' | 'warCry', seconds: number, heroes: readonly HeroKind[] = ['champion'], prepare: (world: World) => void = () => {}): World {
  const setup = ([0, 1] as const).flatMap((team) => Array.from({ length: size }, (_, i) => ({ ...person(team), hero: heroes[(seed + i) % heroes.length]! })))
  const world = createWorld(seed, setup, undefined, test)
  prepare(world)
  const abilities = RELIC_IDS.filter((relic) => RELICS[relic].ability && world.players.get(0 as PlayerId)!.relics.some((held) => held.relic === relic))
  const match = matchFrom(world)
  const random = createRandom(seed + 400)
  const { width, height } = worldSize(world.map)
  const turn = ({ x, y }: Point): Point => ({ x: width - x, y: height - y })
  const unitsOf = (player: number) => [...world.entities.values()].filter((e) => e.owner === player).map((e) => e.id)

  for (let tick = 0; tick < seconds * 30; tick++) {
    for (let i = 0; i < size; i++) {
      if (tick % 150 !== i * 20 % 150 && tick % 37 !== i) continue
      const blue = i as PlayerId
      const red = (i + size) as PlayerId
      const to = random.next() < 0.75
        ? { x: width / 2 + random.whole(-150, 150), y: height / 2 + random.whole(-150, 150) }
        : { x: random.whole(60, width - 60), y: random.whole(60, height - 60) }
      let make: (p: PlayerId, at: Point) => Order
      if (tick % 37 === i) {
        const slot = random.pick(['q', 'w', 'e', 'r'] as const)
        const near = world.players.get(blue)!
        const champion = world.entities.get(near.champion)
        const aim = champion ? { x: champion.x + random.whole(-250, 250), y: champion.y + random.whole(-250, 250) } : to
        match.send(blue, { type: 'cast', slot, to: aim })
        match.send(red, { type: 'cast', slot, to: turn(aim) })
        if (abilities.length) {
          const relic = random.pick(abilities)
          match.send(blue, { type: 'useRelic', relic, to: aim })
          match.send(red, { type: 'useRelic', relic, to: turn(aim) })
        }
        continue
      } else {
        const how = random.next() < 0.8 ? 'attackMove' : 'move'
        make = (p, at) => ({ type: how, to: at, units: unitsOf(p) })
      }
      match.send(blue, make(blue, to))
      match.send(red, make(red, turn(to)))
    }
    match.tick()
    if (tick % 60 === 59 || world.winner !== null) {
      const twin = twins(world)
      for (const entity of world.entities.values()) {
        const odd = twin(entity)
        if (odd) throw new Error(`map ${seed}, tick ${tick}: no twin for ${odd}`)
      }
      if (world.winner !== null) break
    }
  }
  return world
}

export const fairness: Scenarios = {
  'mirrored Orders give a mirrored battle, to the pixel': () => {
    let fights = 0
    for (let seed = 0; seed < 6; seed++) {
      const world = mirroredMatch(seed, 1 + (seed % 3), seed % 2 ? 'warCry' : 'dash', 70)
      const totals = [0, 1].map((team) => {
        const players = [...world.players.values()].filter((p) => p.team === (team as TeamId))
        return players.reduce((sum, p) => sum + p.stats.lost + p.stats.deaths, 0)
      })
      same(`map ${seed}: the same losses`, totals[1], totals[0])
      fights += totals[0]!
    }
    check('they fought, so this tested something', fights > 20)
  },

  'and with every hero, using everything they have': () => {
    // on maps of both sizes
    let used = 0
    for (let seed = 0; seed < 10; seed++) {
      const world = mirroredMatch(seed, 2 + (seed >> 1) % 2, seed % 2 ? 'warCry' : 'dash', 60, HEROES)
      for (const player of world.players.values()) used += player.stats.kills
    }
    check('they fought, so this tested something', used > 50)
  },

  'and with Relics, using their abilities': () => {
    let used = 0
    for (let seed = 40; seed < 45; seed++) {
      const world = mirroredMatch(seed, 2, seed % 2 ? 'warCry' : 'dash', 60, HEROES, (world) => {
        for (const player of world.players.values()) for (const relic of ['flask', 'wardStone', 'blinkStone', 'boots', 'bracers', 'hourglass'] as const) giveRelic(world, player, relic, 0)
      })
      for (const player of world.players.values()) used += Object.keys(player.relicReady).length
    }
    check('they used them, so this tested something', used > 20)
  },

  'and in a normal match': () => {
    for (let seed = 20; seed < 24; seed++) mirroredMatch(seed, 2, 'off', 60)
  },

  'and with waves on both bases, small and big': () => {
    for (let seed = 30; seed < 36; seed++) {
      const world = mirroredMatch(seed, 1 + (seed % 3), seed % 2 ? 'dash' : 'off', 70, HEROES, (it) => { it.waves = { nextAt: 5 * 30, sent: seed - 30 } })
      same(`map ${seed}: it came`, world.waves.sent, seed - 29)
      check(`map ${seed}: and did something`, [...world.entities.values()].some((it) => it.shape === 'building' && it.hitBy !== null) || world.winner !== null)
    }
  },
}

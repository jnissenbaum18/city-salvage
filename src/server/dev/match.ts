// A match in dev mode: the same rules, with a way in from outside. `npm run dev-mode` is the only thing that starts one (main.ts).
//
// It wraps the match and never changes the rules: its numbers are put in place just before anything runs and taken out right
// after, so a normal match can't tell.

import { withComputers } from '../../ai/computers.ts'
import type { Dev, DevAct, DevAnswer, DevSpeed, Setup } from '../../dev-messages.ts'
import { allowed, numberAt, withNumbers, type Numbers } from '../../dev-numbers.ts'
import { TEAMS, ticks, type PlayerId, type Point } from '../../sim/basics.ts'
import { bodyOf, type BodyKind } from '../../sim/content/kinds.ts'
import { GOODS } from '../../sim/content/items.ts'
import { matchFrom, type Match } from '../../sim/match.ts'
import { refreshHealth } from '../../sim/systems/stats.ts'
import { tickVision } from '../../sim/systems/vision.ts'
import { createWorld, type Player, type Secret, type World } from '../../sim/world.ts'
import { castFor, type MatchOptions, type MatchPlayer } from '../matches.ts'
import { actOn, attackFrom } from './acts.ts'
import { createMeter } from './meter.ts'
import { createPractice } from './practice.ts'
import { bigBase, lateMatch, twoArmies } from './setups.ts'
import { seeAll, seesAll, shut } from './sight.ts'

export type DevMatch = Match & { dev: Dev }

/** Long enough for the first items to have come down every line. */
const WARM_UP = ticks(40)
const LEFT_IN_STORE = 60

export function startDevMatch(seed: number, aiSeed: number, players: readonly MatchPlayer[], options: MatchOptions, secret?: Secret): DevMatch {
  const setup = castFor(aiSeed, players, options)
  const world = createWorld(seed, setup, secret, options.test)
  return devMatch(world, (match) => withComputers(match, setup, options.difficulty, aiSeed, false, options.roles))
}

/** `play` adds the computer players, who are left out while they're frozen. */
export function devMatch(world: World, play: (match: Match) => Match = (match) => match): DevMatch {
  const alone = matchFrom(world)
  const played = play(alone)
  let numbers: Numbers = {}
  let frozen = false
  let speed: DevSpeed = 1
  let due = 0
  const meter = createMeter(world)
  const practice = createPractice(world)
  const asTuned = <T>(run: () => T): T => withNumbers(numbers, run)

  const whoOf = (ids: readonly PlayerId[]): Player[] => ids.flatMap((id) => world.players.get(id) ?? [])

  function freeze(on: boolean): void {
    if (on && !frozen) {
      // they stop where they are
      for (const player of world.players.values()) {
        const units = [...world.entities.values()].filter((it) => it.shape === 'body' && it.owner === player.id && bodyOf(it.kind).role !== 'turret').map((it) => it.id)
        if (player.ai && units.length) alone.send(player.id, { type: 'stop', units })
      }
    }
    frozen = on
  }

  function tune(next: Numbers): void {
    const healthOf = (kind: BodyKind, of: Numbers): number => withNumbers(of, () => bodyOf(kind).health)
    for (const thing of world.entities.values()) {
      // a monster's health is worked out as it comes, so it grows by as much as its kind's does
      if (thing.shape !== 'body' || thing.team !== null) continue
      const times = healthOf(thing.kind, next) / healthOf(thing.kind, numbers)
      thing.maxHealth *= times
      thing.health *= times
    }
    numbers = next
    asTuned(() => refreshHealth(world))
  }

  function setNumbers(to: readonly { path: string; value: number | null }[]): void {
    const next: Record<string, number> = { ...numbers }
    for (const { path, value } of to) {
      const known = numberAt(path)
      if (!known) continue
      const wanted = value === null ? known.usual : allowed(known, value)
      if (wanted === known.usual) delete next[path]
      else next[path] = wanted
    }
    tune(next)
  }

  /** Gives where to look. */
  function setUp(setup: Setup, by: Player): Point {
    const lit = TEAMS.filter((team) => seesAll(world.teams[team]))
    let at: Point = world.entities.get(world.teams[by.team].core)!
    if (setup === 'armies') {
      freeze(true)
      at = twoArmies(world, by)
    } else {
      if (setup === 'base') bigBase(world, by)
      else lateMatch(world)
      for (let i = 0; i < WARM_UP; i++) alone.tick()
      alone.updateSent() // nobody needs to hear of it
      // with a full store every line stops
      for (const { goods } of Object.values(world.teams)) for (const good of GOODS) goods[good] = Math.min(goods[good], LEFT_IN_STORE)
    }
    for (const team of lit) seeAll(world.teams[team])
    return { x: at.x, y: at.y }
  }

  function act(by: PlayerId, it: DevAct): DevAnswer {
    const player = world.players.get(by)
    if (!player || world.winner !== null) return { why: null }
    const team = world.teams[player.team]
    let why: string | null = null
    let look: Point | null = null
    switch (it.type) {
      case 'numbers': setNumbers(it.to); break
      case 'usualNumbers': tune({}); break
      case 'practice':
        if (it.target) {
          freeze(true) // or they'd walk off
          why = asTuned(() => practice.put(player, it.target!))
        } else practice.release()
        break
      case 'ready': for (const each of whoOf(it.who)) practice.ready(each); break
      case 'quick': for (const each of whoOf(it.who)) practice.quick(each, it.on); break
      case 'free': for (const each of whoOf(it.who)) practice.free(each, it.on); break
      case 'clearMeter': meter.clear(by); break
      case 'speed': speed = it.speed; break
      case 'freeze': freeze(it.frozen); break
      case 'sight':
        if (it.all) seeAll(team)
        else asTuned(() => shut(world, team))
        break
      case 'attack':
        for (const { player: owner, units, to } of attackFrom(world, whoOf(it.who))) alone.send(owner, { type: 'attackMove', to, units })
        break
      case 'setup': look = asTuned(() => setUp(it.setup, player)); break
      default: why = asTuned(() => actOn(world, it))
    }
    asTuned(() => {
      practice.keep()
      tickVision(world)
    })
    return look ? { why, look } : { why }
  }

  return {
    grid: alone.grid,
    mapFor: alone.mapFor,
    send: (player, order) => asTuned(() => played.send(player, order)),
    setConnected: (player, connected) => asTuned(() => played.setConnected(player, connected)),
    tick() {
      asTuned(() => {
        for (due += speed; due >= 1; due--) {
          meter.watch(() => (frozen ? alone : played).tick())
          practice.keep()
        }
      })
    },
    view: (player) => asTuned(() => alone.view(player)),
    updateSent: () => alone.updateSent(),
    dev: {
      state: (player) => {
        const everyone = [...world.players.values()]
        return {
          numbers, frozen, speed, seesAll: TEAMS.filter((team) => seesAll(world.teams[team])),
          quick: everyone.filter(practice.isQuick).map(({ id }) => id), free: everyone.filter(practice.isFree).map(({ id }) => id),
          targets: practice.targets(), meter: meter.read(player),
        }
      },
      act,
    },
  }
}

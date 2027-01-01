// Dev mode, in any match. Until somebody uses it a match only passes everything on, and runs and sends exactly what it would
// without this. From then on it's the same rules, with a way in from outside.
//
// It wraps the match and never changes the rules: a match's own numbers are put in place just before anything of it runs, and
// the usual ones put back right after, so no other match on the server ever sees them.
//
// Several matches share a server, so none may hold up the rest: a match that takes too long skips ticks until it has made up for
// it, and what takes seconds to set up is done in slices, a few ms in each tick.

import type { Dev, DevAct, DevAnswer, DevSpeed, DevState, Setup } from '../../dev-messages.ts'
import { allowed, numberAt, withNumbers, type Numbers } from '../../dev-numbers.ts'
import { TEAMS, TICKS_PER_SECOND, ticks, type PlayerId, type Point } from '../../sim/basics.ts'
import { GOODS } from '../../sim/content/items.ts'
import { bodyOf } from '../../sim/content/kinds.ts'
import { matchFrom, type Match } from '../../sim/match.ts'
import { guardTimes } from '../../sim/shared/strength.ts'
import { refreshHealth } from '../../sim/systems/stats.ts'
import { tickVision } from '../../sim/systems/vision.ts'
import type { View } from '../../sim/view.ts'
import type { Body, Player, World } from '../../sim/world.ts'
import { actOn, attackFrom } from './acts.ts'
import { createMeter } from './meter.ts'
import { createPractice } from './practice.ts'
import { said, SETUP_NAMES } from './said.ts'
import { bigBase, lateMatch, twoArmies, type Steps } from './setups.ts'
import { seeAll, seesAll, shut } from './sight.ts'

export type DevMatch = Match & { dev: Dev }

/** Long enough for the first items to have come down every line. */
const WARM_UP = ticks(40)
const LEFT_IN_STORE = 60
/** Of the 33 ms between two ticks, what a match in dev mode may use. */
const SHARE_MS = Math.round((1000 / TICKS_PER_SECOND) * 0.6)
/** More for a few seconds of setting up, which everyone in it is waiting for. */
const SLICE_MS = Math.round((1000 / TICKS_PER_SECOND) * 0.8)
/** With more than this to make up for, it takes nothing new. */
const MOST_OWED_MS = 1000

/** `play` adds the computer players, who are left out while they're frozen. `clock` is in ms, and scenarios stop it. */
export function devMatch(world: World, play: (match: Match) => Match = (match) => match, clock: () => number = () => performance.now()): DevMatch {
  const alone = matchFrom(world)
  const played = play(alone)
  /** Made when somebody first uses it, as the meter listens in on the World. */
  let tools: { meter: ReturnType<typeof createMeter>; practice: ReturnType<typeof createPractice> } | null = null
  let last: DevState['last'] = null
  let numbers: Numbers = {}
  let frozen = false
  let speed: DevSpeed = 1
  let due = 0
  /** ms used beyond its share, which it makes up for by skipping ticks. */
  let owed = 0
  /** What everyone is shown meanwhile: the match as it was. A base is laid out with the whole map in sight. */
  let job: { name: string; steps: Steps; shown: Map<PlayerId, View> } | null = null

  function asTuned<T>(run: () => T): T {
    if (!tools) return run()
    const from = clock()
    try {
      return withNumbers(numbers, run)
    } finally {
      owed += clock() - from
    }
  }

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
    const healthOf = ({ kind, tough }: Body, of: Numbers): number => withNumbers(of, () => bodyOf(kind).health * (tough ? guardTimes(kind).health : 1))
    for (const thing of world.entities.values()) {
      // a monster's health is worked out as it comes, so it grows by as much as its kind's does
      if (thing.shape !== 'body' || thing.team !== null) continue
      const times = healthOf(thing, next) / healthOf(thing, numbers)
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

  function* prepare(setup: Exclude<Setup, 'armies'>, by: Player): Steps {
    const lit = TEAMS.filter((team) => seesAll(world.teams[team]))
    yield* setup === 'base' ? bigBase(world, by) : lateMatch(world)
    for (let i = 0; i < WARM_UP; i++) {
      alone.tick()
      alone.updateSent() // nobody needs to hear of it
      yield
    }
    // with a full store every line stops
    for (const { goods } of Object.values(world.teams)) for (const good of GOODS) goods[good] = Math.min(goods[good], LEFT_IN_STORE)
    for (const team of lit) seeAll(world.teams[team])
    tickVision(world)
  }

  /** A slice of what's being set up. */
  function goOn({ steps }: NonNullable<typeof job>): void {
    const from = clock()
    try {
      while (!steps.next().done) if (clock() - from >= SLICE_MS) return
    } catch (error) {
      job = null // what there is of it stays, and the match goes on
      throw error
    }
    job = null
  }

  /** What a Player last saw, with nothing in it that happens again each time it's sent. */
  function still(id: PlayerId): View {
    return { ...alone.view(id), events: [], told: [] }
  }

  /** Gives where to look. */
  function setUp(setup: Setup, by: Player): Point {
    if (setup === 'armies') {
      freeze(true)
      const { x, y } = twoArmies(world, by)
      return { x, y }
    }
    job = { name: SETUP_NAMES[setup], steps: prepare(setup, by), shown: new Map([...world.players.keys()].map((id) => [id, still(id)])) }
    const { x, y } = world.entities.get(world.teams[by.team].core)!
    return { x, y }
  }

  function act(by: PlayerId, it: DevAct): DevAnswer {
    const player = world.players.get(by)
    if (!player || world.winner !== null) return { why: null }
    if (job) return { why: `Wait: ${job.name} is being set up` }
    if (owed > MOST_OWED_MS) return { why: "The match can't keep up. Try again in a moment" }
    const { meter, practice } = (tools ??= { meter: createMeter(world), practice: createPractice(world) })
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
    if (!why) last = { by: player.name, what: said(it) }
    if (!job) asTuned(() => {
      practice.keep()
      tickVision(world)
    })
    return look ? { why, look } : { why }
  }

  return {
    grid: alone.grid,
    mapFor: alone.mapFor,
    send: (player, order) => { if (!job) asTuned(() => played.send(player, order)) },
    setConnected: (player, connected) => asTuned(() => played.setConnected(player, connected)),
    tick() {
      if (!tools) return played.tick()
      const { meter, practice } = tools
      owed = Math.max(0, owed - (job ? SLICE_MS : SHARE_MS))
      if (owed > SHARE_MS) return // a step of the setting up may run a little over
      asTuned(() => {
        if (job) return goOn(job)
        const from = clock()
        for (due += speed; due >= 1; due--) {
          meter.watch(() => (frozen ? alone : played).tick())
          practice.keep()
          if (clock() - from < SHARE_MS) continue
          due = 0 // as fast as it can go
          return
        }
      })
    },
    view: (player) => job?.shown.get(player) ?? asTuned(() => alone.view(player)),
    updateSent: () => alone.updateSent(),
    dev: {
      state(player) {
        if (!tools) return null
        const { meter, practice } = tools
        const everyone = [...world.players.values()]
        return {
          last, busy: job?.name ?? null, numbers, frozen, speed, seesAll: TEAMS.filter((team) => seesAll(world.teams[team])),
          quick: everyone.filter(practice.isQuick).map(({ id }) => id), free: everyone.filter(practice.isFree).map(({ id }) => id),
          targets: practice.targets(), meter: meter.read(player),
        }
      },
      busy: () => job !== null,
      act,
    },
  }
}

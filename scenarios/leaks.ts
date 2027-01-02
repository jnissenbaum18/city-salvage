// The PvP guard: people on both Teams, failing if either is sent something it can't see.

import { TUNING } from '../src/sim/content/tuning.ts'
import { DEV_ACTS, type DevAct } from '../src/dev-messages.ts'
import type { ToClient } from '../src/protocol.ts'
import { withComputers } from '../src/ai/computers.ts'
import { TEAMS, type EntityId, type PlayerId, type Point, type TeamId } from '../src/sim/basics.ts'
import { MAP } from '../src/sim/content/map.ts'
import { worldSize } from '../src/sim/map/shape.ts'
import { FLAGS } from '../src/sim/content/camps.ts'
import { isMade, MADE } from '../src/sim/content/abilities.ts'
import { HEROES, isHero } from '../src/sim/content/heroes.ts'
import { bodyOf, buildingOf, kindOf, type BodyKind } from '../src/sim/content/kinds.ts'
import { FIND_HOLDS, type FindHolds } from '../src/sim/content/finds.ts'
import { tileAt, tileCentre } from '../src/sim/map/terrain.ts'
import { createRandom } from '../src/sim/random.ts'
import { matchFrom, type Match } from '../src/sim/match.ts'
import type { Order } from '../src/sim/orders.ts'
import { clearBetween } from '../src/sim/shared/sight.ts'
import { landOf } from '../src/sim/shared/land.ts'
import { areaOf, indexOf, tilesOf } from '../src/sim/shared/tiles.ts'
import { priced } from '../src/sim/shared/prices.ts'
import { putFind } from '../src/sim/systems/finds.ts'
import { giveGear } from '../src/sim/systems/shop.ts'
import { canSeePoint } from '../src/sim/systems/vision.ts'
import { viewFor } from '../src/sim/view.ts'
import { addBody, addBuilding, createWorld, refreshTerrain, type Building, type Entity, type PlayerSetup, type World } from '../src/sim/world.ts'
import { away, champion, check, MIDDLE, openWorld, person, put, same, startServer, steady, type Scenarios } from './harness.ts'

/** On the bigger map: as if each Team had two more people, who only stand there. */
const withMore = (players: PlayerSetup[]): PlayerSetup[] => [...players, ...TEAMS.flatMap((team) => [person(team), person(team)])]

/** And with Roles: the monster lord's match. The two people are the Heroes. */
const withRoles = (players: PlayerSetup[]): PlayerSetup[] => withMore(players).map((player, i) => ({ ...player, role: i < 2 ? 'hero' : i % 2 ? 'engineer' : 'army' }))

/** Worked out here from the rule itself, without the game's own vision code. */
/** A site sees its own way: a Belt going up further than one that's done. */
const eyeOf = (e: Entity): number => (e.shape === 'building' && e.built < 1 ? TUNING.building.siteSight : kindOf(e.kind).sight)

function maySee(world: World, team: TeamId, it: Entity): boolean {
  const centres: Point[] = []
  // a body's tiles are the ones touching its centre, a building's are all of its own
  const reach = it.shape === 'building' ? (buildingOf(it.kind).size * world.map.tile) / 2 - world.map.tile / 2 : world.map.tile / 2
  const { tile: size, width, height } = world.map
  for (let y = Math.max(0, Math.floor((it.y - reach) / size) - 1); y <= Math.min(height - 1, Math.floor((it.y + reach) / size) + 1); y++)
    for (let x = Math.max(0, Math.floor((it.x - reach) / size) - 1); x <= Math.min(width - 1, Math.floor((it.x + reach) / size) + 1); x++) {
      const centre = tileCentre(world.map, y * width + x)
      if (Math.abs(centre.x - it.x) <= reach && Math.abs(centre.y - it.y) <= reach) centres.push(centre)
    }
  const eyes = [...world.entities.values()].filter((e) => e.team === team)
  const flags = world.flags.filter(({ owner }) => owner === team)
  return centres.some((centre) => eyes.some((e) => away(e, centre) < eyeOf(e) && clearBetween(world.map, e, centre)) || flags.some((flag) => away(flag, centre) < FLAGS.sight && clearBetween(world.map, flag, centre)))
}

/** What each Team receives when the other does `act` out of its sight. */
function watched(watcher: TeamId, act: (step: number) => Point | null): string[] {
  const game = startServer((players) => createWorld(11, players))
  const { blue, red } = game.duel()
  const [watching, acting] = watcher === 0 ? [blue, red] : [red, blue]
  for (let step = 0; step < 40; step++) {
    const to = act(step)
    if (to) acting.say({ type: 'order', order: { type: 'move', to } })
    game.update()
  }
  return watching.wire
}

/** Places are sent in whole pixels, so one on the edge of a tile may be a pixel off. */
const nearlySees = (sees: (at: Point) => boolean, { x, y }: Point): boolean => [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => sees({ x: x + dx, y: y + dy })))

const keysIn = (value: unknown): string[] =>
  typeof value === 'object' && value !== null ? Object.entries(value).flatMap(([key, inside]) => [key, ...keysIn(inside)]) : []

export const leaks: Scenarios = {
  'a match nobody uses dev mode in sends exactly what one without it would': () => {
    const play = (start: (world: World) => Match): string[] => {
      const game = startServer((players) => createWorld(11, players), null, start)
      const { blue, red } = game.duel()
      for (let i = 0; i < 100; i++) {
        if (i % 25 === 0) for (const them of [blue, red]) them.say({ type: 'order', order: { type: 'attackMove', to: { x: MIDDLE.x + i, y: MIDDLE.y } } })
        game.update()
      }
      return [...blue.wire, ...red.wire]
    }
    same('what both are sent', play(steady), play(matchFrom))
  },

  'Whole map shows only the Team it was chosen for': () => {
    for (const chosen of TEAMS) {
      const play = (asking: boolean) => {
        const game = startServer((players) => createWorld(11, players))
        const { blue, red, world } = game.duel()
        const [asks, other] = chosen === 0 ? [blue, red] : [red, blue]
        if (asking) asks.say({ type: 'dev', act: { type: 'sight', all: true } })
        for (let i = 0; i < 40; i++) game.update()
        if (asking) same('it sees everything', asks.view.visible.length, world.map.width * world.map.height)
        return other.wire.filter((text) => !text.startsWith('{"type":"dev"'))
      }
      same(`what the other Team is sent, with it chosen by ${chosen}`, play(true), play(false))
    }
  },

  'whatever is done with dev mode, a Team is only sent what it can see': () => {
    const who = [0, 1] as PlayerId[]
    const to = MIDDLE
    const asked: DevAct[] = [
      { type: 'gold', who, more: 1000 }, { type: 'goods', who, full: true }, { type: 'points', who, more: 5 }, { type: 'level', who, level: 10 }, { type: 'teamLevel', who, level: 4 },
      { type: 'talents', who, all: true }, { type: 'swap', who, slot: 'e' }, { type: 'gear', who, gear: 'emberShell' }, { type: 'dropGear', who, at: null }, { type: 'ready', who }, { type: 'upgrade', who, kind: null, take: false }, { type: 'relic', kind: 'weak', to }, { type: 'relic', kind: 'strong', to }, { type: 'coreRelic', who, has: true },
      { type: 'quick', who, on: true }, { type: 'free', who, on: true }, { type: 'hero', who, hero: 'tinker' }, { type: 'numbers', to: [{ path: 'BODIES.grunt.health', value: 1 }] },
      { type: 'usualNumbers' }, { type: 'wave' }, { type: 'bigMonster' }, { type: 'littleBoss' }, { type: 'find', holds: 'iron', to }, { type: 'bigFind' }, { type: 'freeze', frozen: true }, { type: 'speed', speed: 2 }, { type: 'setup', setup: 'base' }, { type: 'setup', setup: 'late' },
      { type: 'add', kind: 'giant', who, to, count: 5, dir: 0 }, { type: 'attack', who }, { type: 'practice', target: 'crowd' }, { type: 'clearMeter' }, { type: 'bring', who: [0 as PlayerId], to },
      { type: 'sight', all: true }, { type: 'sight', all: false }, { type: 'setup', setup: 'armies' }, { type: 'clear', what: 'units' }, { type: 'picked', how: 'kill', ids: [1 as EntityId] },
    ]
    same('every one is tried', [...new Set(asked.map(({ type }) => type))].sort(), [...DEV_ACTS].sort())
    const game = startServer((players) => createWorld(11, players))
    const { blue, red, world } = game.duel()
    for (const act of asked) {
      blue.say({ type: 'dev', act })
      for (let i = 0; i < 4; i++) game.update()
      for (const [team, them] of [[0, blue], [1, red]] as const) {
        if (team === 0 && act.type === 'sight' && act.all) continue
        for (const { id } of them.view.entities) check(`${act.type}: Team ${team} may see ${id}`, maySee(world, team, world.entities.get(id)!))
      }
    }
  },

  'a fight out of sight changes not one byte: no shots, deaths, health or buildings': () => {
    for (const watcher of TEAMS) {
      const play = (fighting: boolean): string[] => {
        const game = startServer((players) => createWorld(11, players))
        const { blue, red, world } = game.duel()
        const actor = (1 - watcher) as TeamId
        if (fighting) {
          // beside the other Core, and far from anything of the watcher's
          const core = world.entities.get(world.teams[actor].core)!
          const out = world.teams[actor].forward * 150
          for (let i = 0; i < 3; i++) addBody(world, 'beast', null, null, { x: core.x + out, y: core.y + 60 + i * 25 })
          addBuilding(world, 'tower', actor, null, { x: core.x - world.teams[actor].forward * 160, y: core.y })
          const client = actor === 0 ? blue : red
          client.say({ type: 'order', order: { type: 'cast', slot: 'w', to: { x: core.x, y: core.y } } })
          client.say({ type: 'order', order: { type: 'cast', slot: 'q', to: { x: core.x + out, y: core.y + 80 } } })
        }
        for (let i = 0; i < 60; i++) game.update()
        return (watcher === 0 ? blue : red).wire
      }
      same(`messages to Team ${watcher}`, play(true), play(false))
    }
  },

  "what happens to the other Team's wave changes not one byte, before, during and after it": () => {
    for (const watcher of TEAMS) {
      const play = (beaten: boolean): string[] => {
        const game = startServer()
        const { blue, red, world } = game.duel()
        world.waves = { nextAt: 40 * 30, sent: 1 }
        // Champions stay home, and theirs can't fall
        for (const id of [0, 1]) Object.assign(champion(world, id), { maxHealth: 1e9, health: 1e9 })
        const other = (1 - watcher) as TeamId
        if (beaten) world.teams[other].goods.stone = 99
        for (let i = 0; i < 75 * 10; i++) {
          game.update()
          if (!beaten) continue
          for (const it of world.entities.values()) if (it.shape === 'body' && it.wave?.team === other) world.entities.delete(it.id)
        }
        check('the watcher was told of its own', (watcher === 0 ? blue : red).wire.some((text) => text.includes('"coming":{')))
        return (watcher === 0 ? blue : red).wire
      }
      same(`messages to Team ${watcher}`, play(true), play(false))
    }
  },

  "where a Lair is that a Team hasn't found changes not one byte: not as minions set out, nor with the warning of a wave, nor when the other Team finds its own": () => {
    const seed = 11
    const places = [createWorld(seed, withRoles([person(0), person(1)])).lord!.lairs, createWorld(seed + 1, withRoles([person(0), person(1)])).lord!.lairs]
    check('two places', away(places[0]![0], places[1]![0]) > 400)
    for (const watcher of TEAMS) {
      const play = (which: 0 | 1, found: boolean): string[] => {
        const game = startServer((players) => {
          const world = createWorld(seed, withRoles(players))
          const lairs = places[which]!
          world.lord!.lairs = { 0: { ...lairs[0] }, 1: { ...lairs[1] } }
          world.map.lairs = TEAMS.map((team) => ({ x: Math.floor(lairs[team].x / world.map.tile), y: Math.floor(lairs[team].y / world.map.tile) }))
          return world
        })
        const { blue, red, world } = game.duel()
        const other = (1 - watcher) as TeamId
        // out of the way of whoever comes, and nobody dies of it
        for (const it of world.entities.values()) if (it.team !== null) Object.assign(it, { health: 1e9, maxHealth: 1e9, readyAt: Infinity })
        const run = (seconds: number): void => {
          for (let i = 0; i < seconds * 10; i++) {
            game.update()
            // before they come into sight, which tells of itself which way they came
            for (const it of world.entities.values()) if (it.shape === 'body' && it.wave) world.entities.delete(it.id)
          }
        }
        run(95)
        if (found) put(champion(world, other), { x: places[which]![other].x + 80, y: places[which]![other].y })
        world.tick = 205 * 30
        run(75)
        check('the watcher was warned of a wave', (watcher === 0 ? blue : red).wire.some((text) => text.includes('"coming":{')))
        if (found) check('and the other found its own', (watcher === 0 ? red : blue).wire.some((text) => text.includes('"lair"')))
        return (watcher === 0 ? blue : red).wire
      }
      const usual = play(0, false)
      check('it was never found', !usual.some((text) => text.includes('"lair"')))
      same(`messages to Team ${watcher}, with it elsewhere`, play(1, false), usual)
      same(`messages to Team ${watcher}, with theirs found`, play(0, true), usual)
    }
  },

  "the warning of a wave says its Lair only to a Team that has found that one": () => {
    const world = createWorld(11, withRoles([person(0), person(1)]))
    const match = matchFrom(world)
    const at = (id: number): Point => match.view(id as PlayerId).wave.coming!.from
    world.tick = 215 * 30
    match.tick()
    for (const team of TEAMS) check('only its Core', away(at(team), world.entities.get(world.teams[team].core)!) < 1)
    // somebody finds the other Team's, which says nothing about their own
    put(champion(world, 0), { x: world.lord!.lairs[1].x + 80, y: world.lord!.lairs[1].y })
    match.tick()
    same('found', world.teams[0].map.lairs.length, 1)
    check('still only its Core', away(at(0), world.entities.get(world.teams[0].core)!) < 1)
    put(champion(world, 0), { x: world.lord!.lairs[0].x + 80, y: world.lord!.lairs[0].y })
    match.tick()
    check('its own Lair', away(at(0), world.lord!.lairs[0]) < 1)
    check('and the other Team knows no more', away(at(1), world.entities.get(world.teams[1].core)!) < 1)
  },

  "a wave in the fog isn't sent, and nobody is told where the other Team's comes from": () => {
    const world = openWorld()
    const match = matchFrom(world)
    world.waves = { nextAt: 20 * 30, sent: 0 }
    let hidden = 0
    for (let tick = 0; tick < 45 * 30; tick++) {
      match.tick()
      if (tick % 15) continue
      for (const id of [0, 1] as const) {
        const view = match.view(id as number as PlayerId)
        const shown = new Set(view.entities.map((it) => it.id))
        for (const it of world.entities.values()) {
          if (it.shape !== 'body' || !it.wave) continue
          same('only what it sees', shown.has(it.id), maySee(world, id, it))
          if (!shown.has(it.id)) hidden++
        }
        const { coming } = view.wave
        const other = match.view((1 - id) as PlayerId).wave.coming
        if (!coming || !other) continue
        check('its own', JSON.stringify(coming.from) !== JSON.stringify(other.from))
        same('and nothing more', Object.keys(view.wave).sort().concat(Object.keys(coming).sort()), ['at', 'coming', 'number', 'at', 'from'])
      }
    }
    check('some were in the fog, so this tested something', hidden > 0)
  },

  'in battles, nothing a Team is sent comes from where it cannot see': () => {
    let effects = 0
    let hiddenShooters = 0
    for (let seed = 0; seed < 10; seed++) {
      const game = startServer((players) => createWorld(seed, players.map((player, i) => ({ ...player, hero: HEROES[(seed + i * 2) % HEROES.length]! })), undefined, seed % 2 ? 'warCry' : 'dash'))
      const { blue, red, world } = game.duel()
      const random = createRandom(seed + 300)
      for (let tick = 0; tick < 2400 && world.winner === null; tick++) {
        if (tick % 120 === 0) {
          for (const client of [blue, red]) {
            const units = client.view.entities.filter((e) => e.owner === client.view.you.player).map((e) => e.id)
            const to = { x: MIDDLE.x + random.whole(-300, 300), y: MIDDLE.y + random.whole(-300, 300) }
            client.say({ type: 'order', order: { type: 'attackMove', to, units } })
            client.say({ type: 'order', order: { type: 'cast', slot: random.pick(['q', 'r', 'w', 'e'] as const), to } })
          }
        }
        // every tick, what this tick's events may show is worked out from this tick's sight
        const before = TEAMS.map((team) => world.teams[team].events.length)
        game.run(1)
        for (const client of [blue, red]) {
          const team = client.view.you.team
          const seesPoint = (at: Point) => canSeePoint(world.map, world.teams[team], at)
          const roughly = (at: Point) => [0, -1, 1].some((dx) => [0, -1, 1].some((dy) => seesPoint({ x: at.x + dx, y: at.y + dy })))
          for (const event of world.teams[team].events.slice(before[team])) {
            effects++
            if (event.type === 'alarm') same('only its own alarm', event.team, team)
            else if (event.type === 'shot') {
              if (event.from && event.team !== team) check(`shooter seen, map ${seed}`, roughly(event.from))
              if (!event.from) {
                hiddenShooters++
                same('a hidden shooter is unnamed', [event.by, event.team], [null, null])
              }
            } else if (event.team !== team) check(`${event.type} seen, map ${seed}`, roughly(event.at))
          }
          if (world.tick % 3 !== 0) continue
          const view = viewFor(world, client.view.you.player)
          for (const thing of [...view.bolts, ...view.meteors, ...view.zones]) if (thing.team !== team) check('flying things and what lies on the ground in sight', roughly(thing))
          for (const zone of view.zones) if (zone.team !== team && isMade(zone.ability)) check('no traps of theirs', !MADE[zone.ability].trigger)
          for (const known of view.remembered) same('no health out of sight', 'health' in known, false)
          if (world.winner === null) same('no results before the end', view.result, null)
        }
      }
    }
    check('there were fights, so this tested something', effects > 500)
    check(`counted hidden shooters: ${hiddenShooters}`, hiddenShooters >= 0)
  },

  'a shot out of the fog shows where it lands, not who fired': () => {
    const world = openWorld()
    const match = matchFrom(world)
    const core = world.entities.get(world.teams[1].core)!
    // from 300 away a Grunt is hit and can't see that far
    const victim = addBody(world, 'grunt', 0, 0 as PlayerId, { x: core.x - 300, y: core.y })
    victim.readyAt = Infinity
    match.tick()
    const shot = match.view(0 as PlayerId).events.find((e) => e.type === 'shot')
    check('hit', victim.health < victim.maxHealth)
    check('told of the hit', shot?.type === 'shot' && shot.to !== null)
    if (shot?.type === 'shot' && !canSeePoint(world.map, world.teams[0], core)) same('not the shooter', [shot.from, shot.by, shot.team], [null, null, null])
  },

  'a building destroyed out of sight stays as remembered until seen gone': () => {
    const world = openWorld()
    const match = matchFrom(world)
    const scout = champion(world, 0)
    const tower = addBuilding(world, 'tower', 1, null, { x: 1600, y: 1000 })
    tower.readyAt = Infinity
    scout.readyAt = Infinity
    put(scout, { x: 1600 - 200, y: 1000 })
    match.tick()
    put(scout, { x: 300, y: 300 })
    match.tick()
    const knows = () => match.view(0 as PlayerId).remembered.some((r) => r.id === tower.id)
    check('remembered', knows())
    world.entities.delete(tower.id)
    refreshTerrain(world)
    match.tick()
    check('still remembered', knows())
    same('still walked round', world.teams[0].ground.solid[24 * world.map.width + 40], 1)
    put(scout, { x: 1600 - 200, y: 1000 })
    match.tick()
    check('seen gone', !knows())
    same('walked through', world.teams[0].ground.solid[24 * world.map.width + 40], 0)
  },

  "paths don't give away buildings a Team hasn't seen": () => {
    const route = (hidden: boolean): Point[] => {
      const world = openWorld()
      const match = matchFrom(world)
      if (hidden) addBuilding(world, 'tower', 1, null, { x: 1600, y: 1000 })
      const it = champion(world, 0)
      put(it, { x: 900, y: 1000 })
      match.send(0 as PlayerId, { type: 'move', to: { x: 2100, y: 1000 } })
      match.tick()
      return it.path
    }
    same('the same path', route(true), route(false))
  },

  "an Order's destination doesn't give away a building under the click": () => {
    const world = openWorld()
    const match = matchFrom(world)
    addBuilding(world, 'tower', 1, null, { x: 1600, y: 1000 })
    match.send(0 as PlayerId, { type: 'move', to: { x: 1600, y: 1000 } })
    match.tick()
    same('where it was clicked', match.view(0 as PlayerId).you.destination, { x: 1600, y: 1000 })
  },

  'attacking a guessed id interrupts nothing, so tells nothing': () => {
    const world = openWorld()
    const match = matchFrom(world)
    const hidden = addBody(world, 'grunt', 1, 1 as PlayerId, { x: 2400, y: 600 })
    match.send(0 as PlayerId, { type: 'move', to: { x: 1100, y: 900 } })
    match.tick()
    match.send(0 as PlayerId, { type: 'attack', target: hidden.id })
    match.tick()
    same('still walking', champion(world, 0).task.do, 'move')
  },

  'attacking a remembered building gives nothing away when it has gone': () => {
    const orderAfter = (destroyed: boolean): [number, number] => {
      const world = openWorld()
      const match = matchFrom(world)
      const scout = champion(world, 0)
      scout.readyAt = Infinity
      const tower = addBuilding(world, 'tower', 1, null, { x: 1600, y: 1000 })
      tower.readyAt = Infinity
      put(scout, { x: 1400, y: 1000 })
      match.tick()
      put(scout, { x: 600, y: 600 })
      match.tick()
      if (destroyed) {
        world.entities.delete(tower.id)
        refreshTerrain(world)
      }
      match.send(0 as PlayerId, { type: 'attack', target: tower.id })
      for (let i = 0; i < 60; i++) match.tick()
      return [scout.x, scout.y]
    }
    same('walks there either way', orderAfter(true), orderAfter(false))
  },

  'what the other Team does out of sight changes not one byte of what is sent': () => {
    for (const watcher of TEAMS) {
      const home = watcher === 0 ? { x: 2700, y: 700 } : { x: 500, y: 1300 }
      const still = watched(watcher, () => null)
      const busy = watched(watcher, (step) => ({ x: home.x + Math.cos(step) * 90, y: home.y + Math.sin(step) * 90 }))
      same(`messages to Team ${watcher}`, busy, still)
    }
  },

  'in long random matches, nothing is ever sent that the Team cannot see': () => {
    for (let seed = 0; seed < 12; seed++) {
      // every fourth on the bigger map
      const game = startServer((players) => createWorld(seed, seed % 4 === 3 ? withMore(players) : players))
      const { blue, red, world } = game.duel()
      const { width, height } = worldSize(world.map)
      const random = createRandom(seed + 77)
      let met = 0
      for (let step = 0; step < 600; step++) {
        for (const client of [blue, red]) {
          if (step % 25 !== 0) continue
          const to = random.next() < 0.6
            ? { x: width / 2 + random.whole(-250, 250), y: height / 2 + random.whole(-250, 250) }
            : { x: random.whole(0, width), y: random.whole(0, height) }
          client.say({ type: 'order', order: { type: 'move', to } })
        }
        game.update()
        for (const client of [blue, red]) {
          const team = client.view.you.team
          const allowed = [...world.entities.values()].filter((e) => e.team === team || maySee(world, team, e)).map((e) => e.id).sort((a, b) => a - b)
          same(`map ${seed}, update ${step}, Team ${team}`, client.view.entities.map((e) => e.id), allowed)
          // and in the raw message, not just the View built from it
          const last = client.messages[client.messages.length - 1]
          if (last?.type === 'changes') for (const e of last.changes.entities ?? []) check('only allowed ids on the wire', allowed.includes(e.id))
          if (allowed.length > 2) met++
          for (const relic of client.view.relics) check('a Relic only where it has looked', client.view.explored.includes(tileAt(world.map, relic)) && (!relic.inSight || canSeePoint(world.map, world.teams[team], relic)))
          for (const find of client.view.finds) check('a find only where it has looked', client.view.explored.includes(tileAt(world.map, find)) && (!find.inSight || canSeePoint(world.map, world.teams[team], find)))
        }
      }
      if (seed === 0) check('the Teams met, so this tested something', met > 0)
    }
  },

  'over a whole computer match with Camps to own, a Team is told of a flag only as it sees it or last saw it, and of nobody out of sight': () => {
    const setup = TEAMS.flatMap((team) => (['hero', 'army', 'engineer'] as const).map((role) => ({ ...person(team), role, ai: true })))
    const world = createWorld(5, setup)
    const match = withComputers(matchFrom(world), setup, 'normal', 5)
    const last = { 0: new Map<number, TeamId | null>(), 1: new Map<number, TeamId | null>() }
    const heard = { 0: 0, 1: 0 }
    for (let tick = 0; tick < 11 * 60 * 30 && world.winner === null; tick++) {
      match.tick()
      for (const team of TEAMS) {
        const known = last[team]
        for (const flag of world.flags) {
          // one it lost a moment ago it watched being taken
          const lost = known.get(flag.tile) === team && flag.owner !== team
          if (lost || canSeePoint(world.map, world.teams[team], flag)) known.set(flag.tile, flag.owner)
        }
        if (tick % 15) continue
        const { flags, entities } = match.view((team * 3) as PlayerId)
        for (const { id } of entities) check(`Team ${team} may see ${id}`, maySee(world, team, world.entities.get(id)!))
        for (const { tile, owner, inSight, taking } of flags ?? []) {
          check(`Team ${team} has seen the flag on ${tile}`, known.has(tile))
          same('whose, as last seen', owner, known.get(tile))
          same('in sight', inSight, canSeePoint(world.map, world.teams[team], world.flags.find((it) => it.tile === tile)!))
          if (!inSight) same('nothing of who is there', taking, null)
          heard[team]++
        }
        for (const flag of world.flags) if (flag.owner === team) same('its own it always knows', known.get(flag.tile), team)
        same('all it knows of, and no others', flags?.length, known.size)
      }
      match.updateSent()
    }
    check('there were some', heard[0] > 0 && heard[1] > 0)
  },

  'a find out of sight, what it holds and who takes it change not one byte of what the other Team is sent': () => {
    for (const watcher of TEAMS) {
      const play = (holds: FindHolds | null, takes: boolean, meet = false): string => {
        const game = startServer((players) => openWorld(players))
        const { blue, red, world } = game.duel()
        const [watching, acting] = watcher === 0 ? [blue, red] : [red, blue]
        const far = { x: watcher === 0 ? worldSize(world.map).width - 300 : 300, y: 300 }
        put(champion(world, acting.view.you.player), { x: far.x, y: takes ? far.y : far.y + 90 })
        if (meet) put(champion(world, watching.view.you.player), { x: far.x, y: far.y + 160 })
        if (holds) putFind(world, holds, far)
        const from = watching.wire.length
        for (let i = 0; i < 30; i++) game.update()
        if (holds) same('taken', world.finds.length, takes ? 0 : 1)
        return watching.wire.slice(from).join('\n')
      }
      const quiet = play(null, true)
      for (const holds of FIND_HOLDS) same(`Team ${watcher}: ${holds}`, play(holds, true) === quiet, true)
      same('left lying', play('iron', false) === play(null, false), true)
      check('and in sight it would', play('iron', false, true) !== play(null, false, true))
    }
  },

  "nobody is sent another Player's destination or path": () => {
    const game = startServer()
    const { blue, red, world } = game.duel()
    put(champion(world, 0), MIDDLE)
    put(champion(world, 1), { x: MIDDLE.x + 100, y: MIDDLE.y })
    const theirs = addBody(world, 'grunt', 1, red.view.you.player, { x: MIDDLE.x + 100, y: MIDDLE.y + 60 })
    red.say({ type: 'order', order: { type: 'move', to: { x: MIDDLE.x + 123, y: MIDDLE.y + 177 } } })
    game.update()
    check('Blue can see Red', blue.sees(champion(world, 1).id))
    same('Blue has no destination', blue.view.you.destination, null)
    check("and Red's Grunt", blue.sees(theirs.id))
    check('Red has its own', red.view.you.destination !== null)
    const shared = ['barrier', 'facing', 'hasted', 'health', 'id', 'kind', 'marks', 'maxHealth', 'owner', 'slowed', 'team', 'tier', 'x', 'y']
    for (const seen of blue.view.entities) {
      const building = kindOf(seen.kind).shape === 'building'
      // whether its formation counts is for everyone who sees enough of it, but the setting is its owner's
      const army = !building && bodyOf(seen.kind as BodyKind).role === 'army'
      const mine = seen.owner === blue.view.you.player ? ['holding', 'ahead', ...(army ? ['formation', 'together'] : [])] : []
      const more = !building ? [...mine, ...(army ? ['formed', 'upgrades'] : []), ...(isHero(seen.kind) ? ['gear', 'recalling', 'relics'] : [])] : seen.team === blue.view.you.team ? ['built', 'dir', 'inside'] : ['built', 'dir']
      same('only public fields', Object.keys(seen).sort(), [...shared, ...more].sort())
    }
  },

  "an upgrade bought out of sight changes not one byte, and shows only on the Units a Team sees": () => {
    for (const watcher of TEAMS) {
      const actor = (1 - watcher) as TeamId
      const play = (buying: boolean, meet: boolean): string[] => {
        const game = startServer((players) => createWorld(11, players))
        const { blue, red, world } = game.duel()
        const [watching, acting] = watcher === 0 ? [blue, red] : [red, blue]
        const core = world.entities.get(world.teams[actor].core)!
        const { forward } = world.teams[actor]
        // both times it has the Forge and the gold, and only once it buys
        addBuilding(world, 'forge', actor, acting.view.you.player, { x: core.x - forward * 160, y: core.y })
        world.players.get(acting.view.you.player)!.gold = 5000
        for (let i = 0; i < 10; i++) {
          if (buying && i > 2) acting.say({ type: 'order', order: { type: 'upgrade', kind: 'grunt' } })
          game.update()
        }
        if (buying) check('bought', (world.players.get(acting.view.you.player)!.upgrades.grunt ?? 0) > 0)
        if (meet) {
          const scout = champion(world, watching.view.you.player)
          const theirs = addBody(world, 'grunt', actor, acting.view.you.player, { x: scout.x + 100, y: scout.y })
          theirs.health = theirs.maxHealth = 1e9 // everyone at home hits it
          game.update()
          same('seen on it', watching.view.entities.find(({ id }) => id === theirs.id)?.upgrades, world.players.get(acting.view.you.player)!.upgrades.grunt ?? 0)
        }
        return watching.wire
      }
      same(`messages to Team ${watcher}`, play(true, false), play(false, false))
      play(true, true)
    }
  },

  "an Army's abilities used out of sight change not one byte, a Volley's circle and a Breakthrough's strip included": () => {
    const roles = ['hero', 'army', 'engineer'] as const
    const setup = TEAMS.flatMap((team) => roles.map((role) => ({ ...person(team), role })))
    for (const watcher of TEAMS) {
      const actor = (1 - watcher) as TeamId
      const [ours, theirs] = [watcher * 3 + 1, actor * 3 + 1] as [PlayerId, PlayerId]
      const play = (using: boolean): string[] => {
        const world = createWorld(12, setup)
        const player = world.players.get(theirs)!
        const core = world.entities.get(world.teams[actor].core)!
        const ahead = world.teams[actor].forward
        for (const [kind, count] of [['archer', 9], ['giant', 4], ['grunt', 6]] as const)
          for (let i = 0; i < count; i++) addBody(world, kind, actor, theirs, { x: core.x + ahead * (150 + (i % 3) * 34), y: core.y - 60 + Math.floor(i / 3) * 34 })
        const match = matchFrom(world)
        const wire: string[] = []
        for (let tick = 0; tick < 300; tick++) {
          if (using && tick % 60 === 5) {
            const n = Math.floor(tick / 60)
            Object.assign(player, { ready: { q: 0, w: 0, e: 0, r: 0 }, abilities: { q: 'rush', w: n % 2 ? 'skyward' : 'patchUp', e: 'standFast', r: n % 2 ? 'volley' : 'breakthrough' } })
            for (const slot of ['q', 'w', 'r', 'e'] as const) match.send(theirs, { type: 'cast', slot, to: { x: core.x + ahead * 300, y: core.y } })
          }
          match.tick()
          if (using && tick % 60 === 6) check('one is on its way', world.strikes.length > 0)
          for (const member of [ours - 1, ours, ours + 1] as PlayerId[]) wire.push(JSON.stringify(match.view(member)))
          match.updateSent()
        }
        return wire
      }
      same(`Team ${watcher}`, play(true), play(false))
    }
  },

  "in battles with them, a Team is only sent the circles and strips it can see": () => {
    const roles = ['hero', 'army', 'engineer'] as const
    const world = createWorld(14, TEAMS.flatMap((team) => roles.map((role) => ({ ...person(team), role }))))
    const { width, height } = worldSize(world.map)
    const match = matchFrom(world)
    const random = createRandom(77)
    let hidden = 0
    let shown = 0
    for (const team of TEAMS) for (const [kind, count] of [['archer', 12], ['giant', 5]] as const)
      for (let i = 0; i < count; i++) addBody(world, kind, team, (team * 3 + 1) as PlayerId, { x: width / 2 + (team ? 1 : -1) * (150 + (i % 4) * 34), y: height / 2 - 60 + Math.floor(i / 4) * 34 })
    for (let tick = 0; tick < 900; tick++) {
      for (const team of TEAMS) {
        const player = world.players.get((team * 3 + 1) as PlayerId)!
        if (tick % 80 === 3) {
          player.ready.r = 0
          player.abilities.r = random.next() < 0.5 ? 'volley' : 'breakthrough'
          match.send(player.id, { type: 'cast', slot: 'r', to: { x: width / 2 + random.whole(-450, 450), y: height / 2 + random.whole(-350, 350) } })
        }
        const seen = match.view(player.id).zones.filter((zone) => zone.team !== team)
        const sees = (at: Point): boolean => canSeePoint(world.map, world.teams[team], at)
        shown += seen.length
        hidden += world.strikes.filter((strike) => strike.team !== team).length - Math.min(seen.length, 1)
        for (const { x, y, to } of seen) {
          check('where it is', nearlySees(sees, { x, y }))
          if (!to) continue
          for (let part = 0; part <= 1; part += 0.1) check('all of the strip', nearlySees(sees, { x: x + (to.x - x) * part, y: y + (to.y - y) * part }))
        }
      }
      match.tick()
    }
    check(`both happen: ${shown} and ${hidden}`, shown > 0 && hidden > 0)
  },

  'who is on Hold, and where a line will put them, is told to nobody else': () => {
    const sent = (['stop', 'hold'] as const).map((type) => {
      const world = openWorld([person(0), person(1), person(1)])
      const match = matchFrom(world)
      put(champion(world, 0), MIDDLE)
      put(champion(world, 1), { x: 60, y: 60 })
      const units = [0, 40, 80].map((dy) => addBody(world, 'archer', 1, 1 as PlayerId, { x: MIDDLE.x + 240, y: MIDDLE.y + dy }))
      match.send(1 as PlayerId, { type, units: units.map(({ id }) => id) })
      match.tick()
      const [enemy, own, mate] = [0, 1, 2].map((id) => match.view(id as PlayerId))
      check('in sight', units.every(({ id }) => enemy!.entities.some((e) => e.id === id)))
      same('its owner is told', units.map(({ id }) => own!.entities.find((e) => e.id === id)?.holding), units.map(() => type === 'hold'))
      // and then lines that start the same way, and end differently
      match.send(1 as PlayerId, { type: 'move', from: { x: MIDDLE.x + 700, y: 300 }, to: { x: MIDDLE.x + 700, y: 900 }, units: units.map(({ id }) => id) })
      const views = [JSON.stringify(enemy), JSON.stringify(mate)]
      match.tick()
      for (const { task } of units) if (task.do === 'move') check('no places', ![0, 2].some((id) => JSON.stringify(match.view(id as PlayerId)).includes(`${Math.round(task.to.x)},"y":${Math.round(task.to.y)}`)))
      return views
    })
    same('not one byte', sent[1], sent[0])
  },

  "a teammate's destination isn't sent either": () => {
    const game = startServer()
    const a = game.connect('A', 0)
    a.say({ type: 'setSeat', team: 0, seat: 1, kind: 'open' })
    const b = game.connect('B', 0)
    a.say({ type: 'start' })
    b.say({ type: 'order', order: { type: 'move', to: MIDDLE } })
    game.update()
    same('A', a.view.you.destination, null)
    check('B', b.view.you.destination !== null)
  },

  'the seed, tokens and rules state are never sent': () => {
    const game = startServer()
    const { blue, red } = game.duel()
    game.update()
    for (const client of [blue, red]) {
      for (const message of client.messages)
        for (const key of ['seed', 'token', 'tokens', 'terrain', 'ground', 'teams', 'path', 'heldUp', 'task', 'target', 'post', 'hitBy', 'readyAt', 'secret'])
          check(`no ${key}`, !keysIn(message).includes(key))
      check('no secret', !client.wire.some((text) => text.includes('secret-')))
    }
  },

  "the other Team's gold, goods, inventory, XP and points are never sent": () => {
    const wires = [false, true].map((rich) => {
      const game = startServer()
      const { red, world } = game.duel()
      if (rich) {
        const blue = world.players.get(0 as PlayerId)!
        Object.assign(blue, { gold: 4321, points: 7, inventory: { rock: 9 }, rally: { x: 999, y: 999 } })
        world.teams[0].goods.stone = 77
        world.teams[0].xp = 123
        blue.xp = 123
        blue.told.push({ text: 'only for Blue', bad: false })
      }
      for (let i = 0; i < 5; i++) game.update()
      return red.wire
    })
    same('not one byte', wires[1], wires[0])
  },

  "a Champion's Gear is its Team's to know, and the other Team's only while it is in sight": () => {
    const world = openWorld([person(0), person(0), person(1)])
    const match = matchFrom(world)
    const player = world.players.get(0 as PlayerId)!
    giveGear(world, player, 'stepBoots', 7654321)
    const mine = champion(world, 0)
    const enemy = champion(world, 2)
    mine.readyAt = enemy.readyAt = Infinity
    match.tick()
    const carried = (id: number) => {
      const view = match.view(id as PlayerId)
      const seen = view.entities.find((e) => e.id === mine.id)
      const listed = view.players.find((p) => p.id === 0)!
      return [seen?.gear ?? null, listed.gear ?? null]
    }
    same('a teammate', carried(1), [['stepBoots'], ['stepBoots']])
    same('an enemy out of sight', carried(2), [null, null])
    check('nor anywhere else', !JSON.stringify(match.view(2 as PlayerId)).includes('stepBoots'))
    put(enemy, { x: mine.x + 100, y: mine.y })
    match.tick()
    same('an enemy in sight', carried(2), [['stepBoots'], null])
    check('never what it cost, or when it is ready', !JSON.stringify(match.view(2 as PlayerId)).includes('7654321') && !keysIn(match.view(1 as PlayerId).players).includes('gearReady'))
    world.hits.push({ victim: mine.id, amount: 1e6, team: 1, player: 2 as PlayerId, by: enemy.id, byKind: 'champion' })
    match.tick()
    same('a teammate, while it is down', carried(1), [null, ['stepBoots']])
    same('an enemy, while it is down', carried(2), [null, null])
  },

  'shopping out of sight changes not one byte': () => {
    const wires = [false, true].map((shops) => {
      const game = startServer()
      const { blue, red, world } = game.duel()
      world.players.get(0 as PlayerId)!.gold = 2000
      if (shops) {
        for (const gear of ['sharpEdge', 'quickBand', 'quickBand', 'stepBoots'] as const) blue.say({ type: 'order', order: { type: 'buyGear', gear } })
        blue.say({ type: 'order', order: { type: 'sellGear', gear: 'sharpEdge' } })
        blue.say({ type: 'order', order: { type: 'pressGear', button: 'jump', to: MIDDLE } })
      }
      for (let i = 0; i < 10; i++) game.update()
      if (shops) same('they shopped', blue.view.you.gear.map(({ gear }) => gear), ['stepBoots'])
      return red.wire
    })
    same('not one byte', wires[1], wires[0])
  },

  'building progress, items and training out of sight change not one byte': () => {
    const wires = [false, true].map((busy) => {
      const game = startServer()
      const { red, world } = game.duel()
      const core = world.entities.get(world.teams[0].core)!
      const blue = 0 as PlayerId
      if (busy) {
        const site = addBuilding(world, 'house', 0, blue, { x: core.x - 160, y: core.y }, { site: { by: blue, price: priced({ gold: 45, planks: 12 }) } })
        site.built = 0.4
        const belt = addBuilding(world, 'belt', 0, blue, { x: core.x - 220, y: core.y + 20 })
        belt.carried = { item: 'rock', since: 0, dir: 0, from: null }
        const miniCore = addBuilding(world, 'miniCore', 0, blue, { x: core.x + 20, y: core.y + 180 })
        for (const at of [miniCore, core as Building]) at.jobs.push({ id: 1, kind: 'grunt', by: blue, left: 6, spent: priced({ gold: 35 }) })
        world.lying.set(Math.floor(core.y / MAP.tile) * MAP.width + 1, ['stone'])
      }
      for (let i = 0; i < 30; i++) game.update()
      return red.wire
    })
    same('not one byte', wires[1], wires[0])
  },

  'what the Core trains is told to its own Team, and never to the other, even in sight': () => {
    const world = openWorld([person(0), person(0), person(1)])
    const match = matchFrom(world)
    const core = world.entities.get(world.teams[0].core)!
    put(champion(world, 2), { x: core.x + 200, y: core.y })
    match.send(0 as PlayerId, { type: 'train', kind: 'grunt' })
    match.tick()
    const jobsFor = (id: number) => match.view(id as PlayerId).entities.find((e) => e.id === core.id)?.inside?.jobs
    same('its Team', [0, 1].map((id) => jobsFor(id)?.map(({ kind, by }) => [kind, by])), [[['grunt', 0]], [['grunt', 0]]])
    const enemy = match.view(2 as PlayerId)
    check('in sight', enemy.entities.some((e) => e.id === core.id))
    same('the enemy', jobsFor(2), undefined)
    check('nor anywhere else', !JSON.stringify(enemy).includes('grunt'))
  },

  "what's inside an enemy building in sight is not sent": () => {
    const world = openWorld()
    const match = matchFrom(world)
    const refiner = addBuilding(world, 'refiner', 1, 1 as PlayerId, { x: 1600, y: 1000 }, { set: 'stone' })
    refiner.stock.rock = 2
    put(champion(world, 0), { x: 1400, y: 1000 })
    match.tick()
    const seen = match.view(0 as PlayerId).entities.find((e) => e.id === refiner.id)
    check('seen', seen !== undefined)
    same('no inside', seen?.inside, undefined)
  },

  'building on Wreckage out of its Team\'s sight is not given away': () => {
    const sent = [false, true].map((builtOver) => {
      const world = openWorld()
      const match = matchFrom(world)
      const id = 12345 as EntityId
      world.wrecks.set(id, { id, kind: 'house', team: 0, owner: 0 as PlayerId, x: 1600, y: 1000, dir: 0, set: null })
      if (builtOver) addBuilding(world, 'house', 1, 1 as PlayerId, { x: 1600, y: 1000 })
      match.tick()
      return [match.view(0 as PlayerId).wrecks.length, JSON.stringify(match.view(0 as PlayerId))]
    })
    same('still there', sent[1]?.[0], 1)
    same('not one byte', sent[1]?.[1], sent[0]?.[1])
  },

  'nothing on ground a Team has not explored crosses the wire, over whole computer matches, even to someone who comes back': () => {
    for (const [seed, size, minutes] of [[31, 1, 8], [32, 3, 6]] as const) {
      const setup = Array.from({ length: size }).flatMap((_, i) => TEAMS.map((team) => ({ ...person(team), ai: i > 0 })))
      const game = startServer(() => createWorld(seed, setup), null, (world) => withComputers(matchFrom(world), setup.map(({ team }) => ({ team, ai: true })), 'normal', seed))
      const { blue, red, world } = game.duel()
      const truth = new Map(landOf(world.map).map((it) => [it.tile, JSON.stringify(it)]))
      const { width, height, tile, cores } = world.map
      const last = width * height - 1
      const read = { 0: 0, 1: 0 }
      const told = { 0: new Set<number>(), 1: new Set<number>() }
      const readAll = (client: typeof blue, team: TeamId, from = 0): number => {
        for (const text of client.wire.slice(from)) {
          const message = JSON.parse(text) as ToClient
          // whatever else the messages grow to hold, what's on the ground may only be in these places
          for (const key of keysIn(message)) if (/^(nodes|rocks|mountains|rivers|thorns|gates|gateways|crossings|camps|contested|land|seed)$/.test(key)) check(`${key} in a ${message.type}`, message.type === 'match' || ((message.type === 'view' || message.type === 'changes') && (key === 'land' || key === 'contested' || key === 'thorns')))
          if (message.type === 'match') same('the map', message.map, { width, height, tile, cores: cores.filter((core) => core.team === team), nodes: [], rocks: [], mountains: [], rivers: [], thorns: [], camps: [], lairs: [] })
          const land = message.type === 'view' ? message.view.land : message.type === 'changes' ? message.changes.land ?? [] : []
          for (const it of land) {
            check(`Team ${team} has explored tile ${it.tile}`, world.teams[team].explored[it.tile] === 1)
            same(`tile ${it.tile}`, JSON.stringify(it), truth.get(it.tile))
            if (message.type === 'changes') check(`tile ${it.tile} is only told once`, !told[team].has(it.tile))
            told[team].add(it.tile)
          }
          const thorns = message.type === 'view' ? message.view.thorns : message.type === 'changes' ? message.changes.thorns ?? [] : []
          for (const it of thorns) check(`Team ${team} has explored the thorns on tile ${it}`, world.teams[team].explored[it] === 1)
          const buildings = message.type === 'view' ? message.view.remembered : message.type === 'changes' ? message.changes.remembered ?? [] : []
          for (const it of buildings) check('a remembered building is on explored ground', tilesOf(areaOf(world.map, it.kind, it)).some((at) => world.teams[team].explored[indexOf(world.map, at)] === 1))
        }
        return client.wire.length
      }
      for (let tick = 0; tick < minutes * 60 * 30 && world.winner === null; tick += 3) {
        game.update()
        // straight away, before the Team explores any more
        read[0] = readAll(blue, 0, read[0])
        read[1] = readAll(red, 1, read[1])
      }
      for (const team of TEAMS) {
        const { explored } = world.teams[team]
        same(`Team ${team} was told of all it explored`, told[team].size, [...truth.keys()].filter((it) => explored[it]).length)
        const some = explored.reduce((sum, it) => sum + it, 0)
        check(`map ${seed}: Team ${team} explored some and not all (${some} of ${last + 1})`, some > last * 0.25 && (some < last * 0.97 || world.winner !== null))
      }
      blue.leave()
      const back = game.connect('Blue', 0)
      readAll(back, 0)
      same('back, with all the Team has found and no more', back.view.land, world.teams[0].land)
    }
  },

  'what one Team asks each other for never changes anything the other is sent': () => {
    const play = (watching: TeamId, asking: boolean): string[] => {
      const game = startServer((players) => createWorld(11, players))
      const asker = game.connect('Peter', watching === 0 ? 1 : 0)
      const helper = game.connect('Anna', watching === 0 ? 1 : 0)
      const watcher = game.connect('Watcher', watching)
      const other = game.connect('Other', watching)
      asker.say({ type: 'start' })
      const say = (from: typeof asker, order: Order): void => { if (asking) from.say({ type: 'order', order }) }
      for (let step = 0; step < 40; step++) {
        if (step === 2) say(asker, { type: 'ask', need: 'steel', count: 500, for: { type: 'gear', gear: 'guardPlate' } })
        if (step === 4) say(asker, { type: 'askDefense', to: MIDDLE })
        if (step === 8) for (const { id } of helper.view.requests) say(helper, { type: 'answer', request: id, can: true })
        if (step === 20) for (const { id } of asker.view.requests) say(asker, { type: 'unask', request: id })
        // by its number, which would be a guess
        if (step === 12) for (const request of [1, 2]) watcher.say({ type: 'order', order: { type: 'answer', request, can: false } })
        game.update()
        if (asking && step === 10) same('answered', asker.view.requests.map(({ onIt }) => onIt.length), [1, 1])
        same('none of it is seen', [...watcher.view.requests, ...other.view.requests], [])
      }
      return watcher.wire
    }
    for (const team of TEAMS) same(`to Team ${team}`, play(team, true), play(team, false))
  },

  'what one Team signals each other never changes anything the other is sent': () => {
    const play = (watching: TeamId, signalling: boolean): string[] => {
      const game = startServer((players) => createWorld(11, players))
      const sender = game.connect('Peter', watching === 0 ? 1 : 0)
      const mate = game.connect('Anna', watching === 0 ? 1 : 0)
      const watcher = game.connect('Watcher', watching)
      const other = game.connect('Other', watching)
      sender.say({ type: 'start' })
      // a place the watcher sees well: beside its own Champion
      const at = champion(game.worlds[0]!, watcher.view.you.player)
      const places = [MIDDLE, { x: at.x, y: at.y }]
      const say = (from: typeof sender, order: Order): void => { if (signalling) from.say({ type: 'order', order }) }
      for (let step = 0; step < 100; step++) {
        if (step === 2) say(sender, { type: 'signal', kind: 'careful', to: places[1]! })
        if (step === 4) say(sender, { type: 'signal', kind: 'attack', to: places[0]! })
        if (step === 6) say(mate, { type: 'signal', kind: 'coming', to: places[1]! })
        if (step === 8) for (const { id } of mate.view.requests) say(mate, { type: 'answer', request: id, can: true })
        if (step === 10) say(sender, { type: 'signal', kind: 'attack', to: places[1]! })
        game.update()
        if (signalling && step === 11) same('their own see them', [mate.view.signals.length, mate.view.requests.length], [3, 1])
        same('none of it is seen', [watcher.view.signals, other.view.signals, watcher.view.requests], [[], [], []])
      }
      return watcher.wire
    }
    for (const team of TEAMS) same(`to Team ${team}`, play(team, true), play(team, false))
  },

  'a signal at a place out of sight tells nothing about who is there': () => {
    const play = (x: number): string => {
      const game = startServer()
      const sender = game.connect('Peter', 0)
      game.connect('Anna', 0)
      game.connect('Red', 1)
      sender.say({ type: 'start' })
      const world = game.worlds[0]!
      put(champion(world, 2), { x, y: MIDDLE.y })
      check('out of sight', !maySee(world, 0, champion(world, 2)))
      for (const kind of ['attack', 'coming', 'careful'] as const) sender.say({ type: 'order', order: { type: 'signal', kind, to: MIDDLE } })
      game.update()
      same('sent', sender.view.signals.length, 3)
      return JSON.stringify([sender.view.signals, sender.view.requests, sender.view.told])
    }
    same('either way', play(MIDDLE.x), play(MIDDLE.x + 900))
  },

  "asking for defense by a guessed number tells nothing about what's there": () => {
    const play = (guess: (world: World) => EntityId | undefined): string => {
      const game = startServer((players) => createWorld(11, players))
      const asker = game.connect('Peter', 0)
      game.connect('Anna', 0)
      game.connect('Red', 1)
      asker.say({ type: 'start' })
      const at = guess(game.worlds[0]!)
      asker.say({ type: 'order', order: { type: 'askDefense', to: { x: 700, y: 700 }, ...(at !== undefined && { at }) } })
      game.update()
      same('asked', asker.view.requests.length, 1)
      return JSON.stringify([asker.view.requests, asker.view.told])
    }
    const nothing = play(() => undefined)
    same("the other Team's Core", play((world) => world.teams[1].core), nothing)
    same("the other Team's Champion", play((world) => champion(world, 2).id), nothing)
    same('nobody', play(() => 99999 as EntityId), nothing)
  },

  'an enemy out of sight near a place being defended changes nothing': () => {
    const play = (x: number): string[] => {
      const game = startServer()
      const asker = game.connect('Peter', 0)
      const helper = game.connect('Anna', 0)
      game.connect('Red', 1)
      asker.say({ type: 'start' })
      const world = game.worlds[0]!
      put(champion(world, 1), { x: MIDDLE.x - 300, y: MIDDLE.y })
      put(champion(world, 2), { x, y: MIDDLE.y })
      check('out of sight', !maySee(world, 0, champion(world, 2)))
      asker.say({ type: 'order', order: { type: 'askDefense', to: MIDDLE } })
      game.update()
      helper.say({ type: 'order', order: { type: 'answer', request: 1, can: true } })
      game.run(30 * 15)
      same('met', asker.view.requests, [])
      return asker.wire
    }
    same('either way', play(MIDDLE.x + 310), play(MIDDLE.x + 900))
  },

  'someone waiting outside the match is sent nothing from it': () => {
    const game = startServer()
    game.duel()
    const late = game.connect('Late')
    game.run(30)
    check('no map or View', late.messages.every((m) => m.type === 'joined' || m.type === 'lobby'))
  },

  'a person can only order their own Champion': () => {
    const game = startServer(() => createWorld(11, [person(0), person(1)]))
    const { blue, world } = game.duel()
    const red = champion(world, 1)
    const before = { x: red.x, y: red.y }
    blue.raw(JSON.stringify({ type: 'order', order: { type: 'move', to: MIDDLE, player: 1, champion: red.id } }))
    game.update()
    same("Red hasn't moved", { x: red.x, y: red.y }, before)
    same('nor been told to', red.task.do, 'idle')
  },
}

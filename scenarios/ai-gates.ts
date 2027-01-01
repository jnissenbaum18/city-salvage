// How computer players deal with guarded crossings, and what a computer Army player with Roles spends its Units on.

import { distance, TEAMS, ticks, type PlayerId, type Point } from '../src/sim/basics.ts'
import { withComputers } from '../src/ai/computers.ts'
import { AI } from '../src/ai/tuning.ts'
import type { Order } from '../src/sim/orders.ts'
import { bodyOf } from '../src/sim/content/kinds.ts'
import { matchFrom, type Match } from '../src/sim/match.ts'
import { tickVision } from '../src/sim/systems/vision.ts'
import { addBody, addBuilding, createWorld, refreshTerrain, type Body, type World } from '../src/sim/world.ts'
import { champion, check, noFinds, noGates, same, type Scenarios } from './harness.ts'

const ROLES = ['hero', 'army', 'engineer'] as const
const HERO = 0 as PlayerId
const ARMY = 1 as PlayerId
const setup = TEAMS.flatMap((team) => ROLES.map((role) => ({ name: 'AI', team, role, ai: true })))
const armyOf = (world: World, team: 0 | 1): Body[] => [...world.entities.values()].filter((it): it is Body => it.shape === 'body' && it.team === team && bodyOf(it.kind).role === 'army')

type Sent = { player: PlayerId; order: Order; at: number }
/** A 3v3 with Roles on the bigger map, without waves unless they're what it's about. */
function game(seed: number, change: (world: World) => void = () => {}) {
  const world = createWorld(seed, setup)
  world.waves.nextAt = Infinity
  world.bigMonster.backAt = Infinity
  world.lord = null
  noFinds(world)
  const inner = matchFrom(world)
  change(world)
  tickVision(world)
  const sent: Sent[] = []
  const recording: Match = { ...inner, send(player, order) { sent.push({ player, order, at: world.tick }); inner.send(player, order) } }
  const match = withComputers(recording, setup, 'normal', seed)
  return { world, sent, run: (seconds: number, every = () => {}) => { for (let i = 0; i < ticks(seconds); i++) { match.tick(); if (i % 15 === 0) every() } } }
}
const later = (world: World, seconds: number): void => { world.tick = ticks(seconds) }

export const aiGates: Scenarios = {
  'with Roles a computer army leaves Camps to the Hero while it builds up, and one Unit goes and looks': () => {
    const { world, sent, run } = game(5)
    run(150)
    const scouts = new Set<number>()
    for (const { player, order } of sent) if (player === ARMY && (order.type === 'attackMove' || order.type === 'move') && order.units) {
      if (order.units.length === 1) scouts.add(order.units[0]!)
      else for (const camp of world.camps) check('nobody else is sent to a Camp', distance(order.to, camp.at) > 200)
    }
    check('someone looks', scouts.size > 0)
    const core = world.entities.get(world.teams[0].core)!
    check('the rest are home', armyOf(world, 0).filter((it) => distance(it, core) < 1000).length >= 15)
  },

  'the army opens a crossing once it is strong enough, not before five minutes': () => {
    const { world, run } = game(5)
    const all = world.gates.length
    run(AI.gates.armyFrom)
    same('all shut', world.gates.length, all)
    let first = 0
    run(300, () => { if (!first && world.gates.length < all) first = world.tick })
    check('one is open', first > 0)
  },

  'a computer Hero stays away from the guards until Level 6, and then opens a crossing by itself': () => {
    for (const level of [4, 7]) {
      const { world, run } = game(5, (it) => {
        // no army to do it for them
        for (const body of it.entities.values()) if (body.shape === 'body' && bodyOf(body.kind).role === 'army') it.entities.delete(body.id)
        for (const player of it.players.values()) if (player.role === 'army') player.gold = -1e6
        it.players.get(HERO)!.level = level
        it.players.get(HERO)!.gear = level > 4 ? [{ gear: 'weakRelic', paid: 0 }, { gear: 'redGrip', paid: 0 }, { gear: 'stepBoots', paid: 0 }] : []
        // it has nothing else to do, and knows where they are
        it.camps = []
        for (const [id, body] of it.entities) if (body.shape === 'body' && body.team === null && !body.gate) it.entities.delete(id)
        it.teams[0].explored.fill(1)
        later(it, 600)
      })
      const mine = world.gates.filter(({ at }) => at.x < (world.map.width * world.map.tile) / 2)
      // it has seen them
      world.teams[0].thorns = mine.flatMap(({ tiles }) => [...tiles]).sort((a, b) => a - b)
      const xp = world.players.get(HERO)!.level
      let nearest = Infinity
      run(150, () => { for (const { at } of world.gates) if (world.entities.has(world.players.get(HERO)!.champion!)) nearest = Math.min(nearest, distance(champion(world, 0), at)) })
      const left = world.gates.filter(({ at }) => at.x < (world.map.width * world.map.tile) / 2).length
      if (level === 4) {
        same('none opened', left, mine.length)
        check(`it came within ${nearest.toFixed(0)}`, nearest > 240)
      } else check(`at Level ${xp} one is open`, left < mine.length)
    }
  },

  'with the crossings open, an army goes for the other base': () => {
    const { world, run } = game(5, (it) => {
      for (const [id, body] of it.entities) if (body.shape === 'body' && body.team === null) it.entities.delete(id)
      it.camps = []
      noGates(it)
      refreshTerrain(it)
      it.teams[0].explored.fill(1)
      // the other army would come to meet it
      for (const body of armyOf(it, 1)) it.entities.delete(body.id)
      it.players.get(4 as PlayerId)!.gold = -1e6
      const core = it.entities.get(it.teams[0].core)!
      for (let i = 0; i < 20; i++) addBody(it, 'grunt', 0, ARMY, { x: core.x + 150 + (i % 5) * 25, y: core.y - 60 + Math.floor(i / 5) * 25 })
      later(it, 600)
    })
    const enemy = world.entities.get(world.teams[1].core)!
    let nearest = Infinity
    run(330, () => { for (const it of armyOf(world, 0)) nearest = Math.min(nearest, distance(it, enemy)) })
    check(`it got to ${nearest.toFixed(0)} from their Core`, nearest < 1500)
  },

  'against a wave it waits behind its Tower instead of meeting it in the open': () => {
    let tower: Point = { x: 0, y: 0 }
    const { world, sent, run } = game(5, (it) => {
      const core = it.entities.get(it.teams[0].core)!
      tower = addBuilding(it, 'tower', 0, 2 as PlayerId, { x: core.x + 330, y: core.y })
      later(it, 215)
      it.waves.nextAt = ticks(240)
    })
    const core = world.entities.get(world.teams[0].core)!
    run(24)
    const waits = sent.filter(({ player, order }) => player === ARMY && order.type === 'attackMove' && (order.units?.length ?? 0) > 3)
    check('they were sent', waits.length > 0)
    for (const { order } of waits) if (order.type === 'attackMove') {
      check('near the Tower', distance(order.to, tower) < 120)
      check('and nearer home than it', distance(order.to, core) < distance(tower, core) + 60)
    }
  },

  'and it saves up for what breaks buildings, once its Team has the goods': () => {
    const { world, run } = game(5, (it) => {
      const player = it.players.get(ARMY)!
      player.picks = ['drill', 'giants', 'outriders', 'elite', 'catapults']
      it.teams[0].goods.parts = 12
    })
    let siege = 0
    run(150, () => { siege = Math.max(siege, armyOf(world, 0).filter(({ kind }) => bodyOf(kind).prefers === 'buildings').length) })
    check(`a siege engine, not ${siege}`, siege > 0)
  },

  'an army on its way walks round Camps it knows of': () => {
    const { world, run } = game(5, (it) => {
      noGates(it)
      refreshTerrain(it)
      for (const team of TEAMS) it.teams[team].explored.fill(1)
      const core = it.entities.get(it.teams[0].core)!
      for (let i = 0; i < 16; i++) addBody(it, 'grunt', 0, ARMY, { x: core.x + 150 + (i % 4) * 25, y: core.y - 60 + Math.floor(i / 4) * 25 })
      later(it, 600)
    })
    const before = armyOf(world, 0).length
    let out = 0
    run(75, () => { out = Math.max(out, ...armyOf(world, 0).map((it) => distance(it, world.entities.get(world.teams[0].core)!))) })
    check(`it set out, ${out.toFixed(0)} from its Core`, out > 2000)
    check('and has nearly all of them still', armyOf(world, 0).length >= before - 4)
  },
}

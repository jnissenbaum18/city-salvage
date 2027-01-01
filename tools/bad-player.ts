// 3v3s with Roles in which one of Blue's players is bad, to see whether anyone else is stuck because of it. It reports, and tunes nothing.
//
//   node tools/bad-player.ts [matches of each] [minutes] [workers]
//
// idle: does nothing at all. clumsy: one Order in six gets through. wasteful: a Hero or army that walks at the enemy Core over and over.
// `noSpoils` leaves Spoils of war out, for both Teams, to compare, and `moreRoom` starts both with room for 16 more population.

import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { withComputers } from '../src/ai/computers.ts'
import { TEAMS, TICKS_PER_SECOND, type PlayerId } from '../src/sim/basics.ts'
import { kindOf } from '../src/sim/content/kinds.ts'
import { GEAR } from '../src/sim/content/gear.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { matchFrom } from '../src/sim/match.ts'
import type { Order } from '../src/sim/orders.ts'
import { createRandom } from '../src/sim/random.ts'
import { populationRoom, populationUsed } from '../src/sim/systems/stats.ts'
import { createWorld } from '../src/sim/world.ts'

const ROLES = ['hero', 'army', 'engineer'] as const
const START = TUNING.population.start
const BETTER = ['giant', 'outrider', 'shieldbearer', 'catapult', 'trebuchet']
const CASES = [
  'everyone good', 'hero idle', 'hero clumsy', 'hero wasteful', 'army idle', 'army clumsy', 'army wasteful', 'engineer idle', 'engineer clumsy', 'engineer idle, noSpoils', 'engineer idle, moreRoom',
] as const
type Case = (typeof CASES)[number]
type Job = { name: Case; seed: number; minutes: number }
/** Each Blue player's at the end: gold earned, Level, and what their Role is about. */
type Played = { name: Case; seed: number; minutes: number; winner: string; hero: number[]; army: number[]; engineer: number[] }

function play({ name, seed, minutes }: Job): Played {
  const setup = TEAMS.flatMap((team) => ROLES.map((role) => ({ name: role, team, role, ai: true })))
  ;(TUNING.population as { start: number }).start = START + (name.endsWith('moreRoom') ? 16 : 0)
  const world = createWorld(seed, setup)
  const inner = matchFrom(world)
  const random = createRandom(seed * 31 + 7)
  const [role, rest] = name.split(' ') as [string, string]
  const way = rest.replace(',', '')
  const bad = ROLES.indexOf(role as (typeof ROLES)[number])
  const noSpoils = name.endsWith('noSpoils')
  const send = (id: PlayerId, order: Order): void => {
    if (noSpoils && order.type === 'talent' && order.talent === 'spoils') return
    if (id === bad) {
      if (way === 'idle' || (way === 'clumsy' && random.next() > 1 / 6)) return
      if (way === 'wasteful' && (order.type === 'move' || order.type === 'attackMove' || order.type === 'recall' || order.type === 'stop' || order.type === 'hold')) return
    }
    inner.send(id, order)
  }
  const match = withComputers({ ...inner, send }, setup, 'normal', seed)
  const blue = ROLES.map((_, id) => world.players.get(id as PlayerId)!)
  const enemy = world.entities.get(world.teams[1].core)!
  const seen = new Set<number>()
  const trained = { all: 0, better: 0 }
  const earned = [0, 0, 0]
  const before = blue.map((player) => player.gold)
  const spare = [0, 0, 0]
  let looks = 0
  let full = 0
  let room = 0
  while (world.winner === null && world.tick < minutes * 60 * TICKS_PER_SECOND) {
    match.tick()
    blue.forEach((player, i) => {
      earned[i]! += Math.max(0, player.gold - before[i]!)
      before[i] = player.gold
    })
    if (world.tick % 30) continue
    looks++
    room += populationRoom(world, blue[1]!)
    if (populationRoom(world, blue[1]!) - populationUsed(world, blue[1]!) < 2) full++
    blue.forEach((player, i) => { spare[i]! += player.gold })
    const mine: number[] = []
    for (const thing of world.entities.values()) {
      if (thing.shape !== 'body' || thing.team !== 0) continue
      const stats = kindOf(thing.kind)
      if (thing.owner === bad) mine.push(thing.id)
      if (stats.shape !== 'body' || stats.role !== 'army' || seen.has(thing.id)) continue
      seen.add(thing.id)
      if (world.tick <= 30) continue
      trained.all++
      if (BETTER.includes(thing.kind)) trained.better++
    }
    if (way === 'wasteful' && world.tick % 150 === 0 && mine.length) inner.send(bad as PlayerId, { type: 'attackMove', to: { x: enemy.x, y: enemy.y }, units: mine } as Order)
  }
  const [hero, army, engineer] = blue as [(typeof blue)[0], (typeof blue)[0], (typeof blue)[0]]
  const tops = hero.gear.filter(({ gear }) => GEAR[gear].tier === 'top').length
  const upgrades = Object.values(army.upgrades ?? {}).reduce((sum: number, count) => sum + Number(count), 0)
  const standing = [...world.entities.values()].filter((it) => it.shape === 'building' && it.team === 0 && it.owner === 2).length
  return {
    name, seed, minutes: world.tick / TICKS_PER_SECOND / 60,
    winner: world.winner === null ? 'none' : world.winner === 'draw' ? 'draw' : world.winner ? 'Red' : 'Blue',
    hero: [earned[0]!, hero.level, hero.gear.length, tops, hero.stats.kills, spare[0]! / looks],
    army: [earned[1]!, army.level, trained.all, trained.better, upgrades, spare[1]! / looks, (100 * full) / looks, room / looks],
    engineer: [earned[2]!, engineer.level, engineer.stats.made, standing, 0, spare[2]! / looks],
  }
}

if (!isMainThread) for (const job of workerData as Job[]) parentPort!.postMessage(play(job))
else {
  const [count, minutes, workers] = [2, 3, 4].map((at, i) => Number(process.argv[at] ?? [4, 20, 2][i])) as [number, number, number]
  const only = process.argv[5]
  const jobs = CASES.filter((name) => !only || name.includes(only)).flatMap((name) => Array.from({ length: count }, (_, i): Job => ({ name, seed: i + 1, minutes })))
  const played: Played[] = []
  await Promise.all(Array.from({ length: workers }, (_, k) => new Promise<void>((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: jobs.filter((_job, i) => i % workers === k) })
    worker.on('message', (result: Played) => { played.push(result); console.error(`${played.length}/${jobs.length} ${result.name} map ${result.seed}: ${result.winner} ${result.minutes.toFixed(1)}`) })
    worker.on('error', reject)
    worker.on('exit', () => resolve())
  })))
  const mean = (rows: number[][], i: number): string => (rows.reduce((sum, row) => sum + row[i]!, 0) / Math.max(1, rows.length)).toFixed(i === 0 || i === 5 ? 0 : 1)
  console.log(`Blue's averages over ${count} matches of up to ${minutes} minutes`)
  for (const name of new Set(jobs.map((job) => job.name))) {
    const its = played.filter((it) => it.name === name)
    console.log(`\n${name}: won ${its.filter((it) => it.winner === 'Blue').length}, lost ${its.filter((it) => it.winner === 'Red').length}, unfinished ${its.filter((it) => it.winner === 'none').length}, ${(its.reduce((sum, it) => sum + it.minutes, 0) / its.length).toFixed(1)} min`)
    const line = (label: string, rows: number[][], names: string[]): void => console.log(`  ${label}: ${names.map((it, i) => (it ? `${it} ${mean(rows, i)}` : '')).filter(Boolean).join(', ')}`)
    line('Hero', its.map((it) => it.hero), ['gold earned', 'Level', 'items', 'top items', 'kills', 'gold unspent'])
    line('Army', its.map((it) => it.army), ['gold earned', 'Level', 'Units trained', 'better Units', 'upgrades', 'gold unspent', '% of the time without room', 'room'])
    line('Engineer', its.map((it) => it.engineer), ['gold earned', 'Level', 'items made', 'buildings left', '', 'gold unspent'])
  }
}

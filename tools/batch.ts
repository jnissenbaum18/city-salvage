// AI match batches: how long matches are and who wins, by side and Branch. It reports, and tunes nothing.
//
//   npm run batch -- [matches] [a side] [difficulty]

import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { TEAMS, TICKS_PER_SECOND, type PlayerId } from '../src/sim/basics.ts'
import { BUILDING_KINDS, type BuildingKind } from '../src/sim/content/kinds.ts'
import { BRANCHES, type Branch } from '../src/sim/content/talents.ts'
import { matchFrom } from '../src/sim/match.ts'
import { createWorld } from '../src/sim/world.ts'
import { pickHeroes } from '../src/ai/heroes.ts'
import { createRandom } from '../src/sim/random.ts'
import { DIFFICULTY } from '../src/ai/tuning.ts'
import { withComputers, type Difficulty } from '../src/ai/computers.ts'
import { stepsIn } from '../src/sim/shared/talents.ts'

const LONGEST = 45 * 60

type Job = { seed: number; size: number; difficulty: Difficulty }
type Played = {
  seed: number
  minutes: number
  winner: 0 | 1 | 'draw' | null
  levels: number[]
  branch: (Branch | null)[]
  made: number[]
  lost: number[]
  built: Partial<Record<BuildingKind, number>>
  /** The slowest tick, and the average, in milliseconds. */
  worst: number
  average: number
}

function play({ seed, size, difficulty }: Job): Played {
  const asked = TEAMS.flatMap((team) => Array.from({ length: size }, () => ({ name: 'AI', team, ai: true, income: DIFFICULTY[difficulty].income })))
  const setup = pickHeroes(asked, createRandom(seed))
  const world = createWorld(seed, setup)
  const match = withComputers(matchFrom(world), setup, difficulty, seed)
  const built: Partial<Record<BuildingKind, number>> = {}
  const counted = new Set<number>()
  let worst = 0
  let spent = 0
  while (world.winner === null && world.tick < LONGEST * TICKS_PER_SECOND) {
    const started = performance.now()
    match.tick()
    if (world.tick % 3 === 0) match.updateSent()
    const took = performance.now() - started
    spent += took
    if (world.tick > 30) worst = Math.max(worst, took)
    if (world.tick % 30) continue
    for (const thing of world.entities.values()) {
      if (thing.shape !== 'building' || thing.built < 1 || counted.has(thing.id)) continue
      counted.add(thing.id)
      if (BUILDING_KINDS.includes(thing.kind)) built[thing.kind] = (built[thing.kind] ?? 0) + 1
    }
  }
  const players = setup.map((_, id) => world.players.get(id as PlayerId)!)
  return {
    seed,
    minutes: world.tick / TICKS_PER_SECOND / 60,
    winner: world.winner,
    levels: players.map((player) => player.level),
    branch: players.map(({ picks }) => (picks.length ? BRANCHES.reduce((best, it) => (stepsIn(picks, it) > stepsIn(picks, best) ? it : best)) : null)),
    made: players.map((player) => player.stats.made),
    lost: players.map((player) => player.stats.lost),
    built,
    worst,
    average: spent / world.tick,
  }
}

if (!isMainThread) {
  for (const job of workerData as Job[]) parentPort!.postMessage(play(job))
} else {
  const count = Number(process.argv[2] ?? 16)
  const size = Number(process.argv[3] ?? 1)
  const difficulty = (process.argv[4] ?? 'normal') as Difficulty
  if (!(count > 0) || !(size >= 1 && size <= 5) || !Object.hasOwn(DIFFICULTY, difficulty)) {
    console.log('npm run batch -- [matches] [a side, 1 to 5] [easy, normal or hard]')
    process.exit(1)
  }
  const jobs = Array.from({ length: count }, (_, i): Job => ({ seed: i + 1, size, difficulty }))
  const workers = Math.min(count, availableParallelism())
  const played: Played[] = []
  await Promise.all(
    Array.from({ length: workers }, (_, k) =>
      new Promise<void>((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), { workerData: jobs.filter((_job, i) => i % workers === k) })
        worker.on('message', (result: Played) => { played.push(result) })
        worker.on('error', reject)
        worker.on('exit', () => resolve())
      })),
  )
  played.sort((a, b) => a.seed - b.seed)
  for (const { seed, minutes, winner, levels, made, lost, worst, average } of played)
    console.log(`map ${seed}: ${minutes.toFixed(1)} min, ${winner === null ? 'unfinished' : winner === 'draw' ? 'draw' : winner ? 'Red' : 'Blue'}, levels ${levels.join(' ')}, made ${made.join(' ')}, lost ${lost.join(' ')}, tick ${average.toFixed(1)} ms, worst ${worst.toFixed(0)}`)

  const minutes = played.map((it) => it.minutes).sort((a, b) => a - b)
  const wins = (winner: Played['winner']): number => played.filter((it) => it.winner === winner).length
  console.log(`\n${played.length} ${size}v${size} matches on ${difficulty}: median ${minutes[Math.floor(minutes.length / 2)]!.toFixed(1)} min, longest ${minutes[minutes.length - 1]!.toFixed(1)}. Blue ${wins(0)}, Red ${wins(1)}, draws ${wins('draw')}, unfinished ${wins(null)}`)
  for (const branch of BRANCHES) {
    let chose = 0
    let won = 0
    for (const it of played)
      it.branch.forEach((its, id) => {
        if (its !== branch) return
        chose++
        if (it.winner === (id < size ? 0 : 1)) won++
      })
    if (chose) console.log(`  ${branch}: won ${won} of ${chose}`)
  }
  const built: string[] = []
  for (const kind of BUILDING_KINDS) {
    const total = played.reduce((sum, it) => sum + (it.built[kind] ?? 0), 0)
    built.push(`${kind} ${(total / played.length / 2).toFixed(1)}`)
  }
  console.log(`  built a Team a match: ${built.join(', ')}`)
}

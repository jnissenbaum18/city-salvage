// How heavy is a match? npm run measure
//
// Plays three minutes of a five-player match on the real city, straight through the simulation (no server, no browser).
// Every player sprints in circles and fires now and then, and the practice targets are on. For each tick it records how
// long the simulation took, then builds every player's view and records how long that took and how many bytes it is.
//
// This is a rough match, not a typical one: no Units are ordered about and the Stranded mostly stand still. Use it to
// compare before and after a change (the views sent as changes, ADR 0005), not as a promise about real games.

import type { PlayerId } from '../src/sim/basics.ts'
import { buildCity } from '../src/sim/city/index.ts'
import { NO_INPUT } from '../src/sim/commands.ts'
import { CITY } from '../src/sim/content/map.ts'
import { createMatch } from '../src/sim/match.ts'

const TICKS_PER_SECOND = 30
const TICKS = TICKS_PER_SECOND * 180
const BUDGET_MS = 1000 / TICKS_PER_SECOND

const city = buildCity(CITY)
const players = [1, 2, 3, 4, 5].map((n) => ({ n, id: `p${n}` as PlayerId, name: `P${n}` }))
const match = createMatch(city, 42, players, { practice: true })

const mapped = new Map<PlayerId, number>(players.map((p) => [p.id, 0]))
const tickMs: number[] = []
const viewMs: number[] = []
const viewBytes: number[] = []
let seq = 1

for (let t = 0; t < TICKS; t++) {
  if (t % 60 === 0) {
    for (const p of players) match.setInput(p.id, { ...NO_INPUT, seq: seq++, forward: 1, yaw: (t / 60 + p.n) * 1.3, sprint: true, fire: t % 120 === 0 })
  }
  const startedTick = performance.now()
  match.tick()
  tickMs.push(performance.now() - startedTick)

  const startedViews = performance.now()
  let bytes = 0
  for (const p of players) {
    const view = match.view(p.id, mapped.get(p.id) ?? 0)
    mapped.set(p.id, (mapped.get(p.id) ?? 0) + view.newlyMapped.length)
    bytes += JSON.stringify(view).length
  }
  viewMs.push(performance.now() - startedViews)
  viewBytes.push(bytes / players.length)
}

const percentile = (xs: number[], q: number): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length * q)] ?? 0
const fixed = (n: number): string => n.toFixed(2)

console.log(`tick ms           p50 ${fixed(percentile(tickMs, 0.5))}  p99 ${fixed(percentile(tickMs, 0.99))}  max ${fixed(Math.max(...tickMs))}  (budget ${fixed(BUDGET_MS)})`)
console.log(`views ms (all 5)  p50 ${fixed(percentile(viewMs, 0.5))}  p99 ${fixed(percentile(viewMs, 0.99))}  (building and writing out as JSON)`)
console.log(`bytes per view    p50 ${Math.round(percentile(viewBytes, 0.5))}  p99 ${Math.round(percentile(viewBytes, 0.99))}  max ${Math.round(Math.max(...viewBytes))}`)
console.log(`per player at ${TICKS_PER_SECOND} a second: ${Math.round((percentile(viewBytes, 0.5) * TICKS_PER_SECOND) / 1024)} KB/s median`)

const slowest = tickMs.map((ms, i) => ({ i, ms })).sort((a, b) => b.ms - a.ms).slice(0, 5)
console.log(`slowest ticks     ${slowest.map(({ i, ms }) => `#${i}: ${fixed(ms)} ms`).join('   ')}`)

const sample = Object.entries(match.view('p1' as PlayerId, 0))
  .map(([field, value]) => ({ field, bytes: JSON.stringify(value).length }))
  .sort((a, b) => b.bytes - a.bytes)
  .slice(0, 6)
console.log(`biggest view fields (nothing Mapped yet): ${sample.map(({ field, bytes }) => `${field} ${bytes}`).join(', ')}`)

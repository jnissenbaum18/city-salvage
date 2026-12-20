// Plays every scenario and says which ones went as expected. Run with: npm run scenarios

import { autopilot } from './autopilot.ts'
import { cityScenarios } from './city.ts'
import { core } from './core.ts'
import { lobby } from './lobby.ts'
import { match } from './match.ts'
import { stranded } from './stranded.ts'
import { tech } from './tech.ts'
import { truckBack } from './truck-back.ts'

let failed = 0
/** Notes any scenario that takes more than two seconds, so slow ones get noticed. */
const slow = (started: number): string => { const s = (performance.now() - started) / 1000; return s > 2 ? `  (${s.toFixed(1)} s)` : '' }
const only = (globalThis as { process?: { argv: string[] } }).process?.argv[2] // npm run scenarios -- Stranded: just the groups with that in their name
for (const [group, scenarios] of Object.entries({ Lobby: lobby, Match: match, 'Core play': core, 'Tech tree': tech, 'Truck Standing Orders': autopilot, 'The back of the Truck': truckBack, 'The Stranded': stranded, City: cityScenarios })) {
  if (only && !group.includes(only)) continue
  console.log(`\n${group}`)
  for (const [name, play] of Object.entries(scenarios)) {
    const started = performance.now()
    try { play(); console.log(`  ok    ${name}${slow(started)}`) } catch (e) { failed++; console.log(`  FAIL  ${name}\n        ${(e as Error).stack?.split('\n').slice(0, 4).join('\n')}`) }
  }
}
if (failed > 0) throw new Error(`${failed} scenario(s) failed`)

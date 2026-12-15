// Plays every scenario and says which ones went as expected. Run with: npm run scenarios

import { autopilot } from './autopilot.ts'
import { cityScenarios } from './city.ts'
import { core } from './core.ts'
import { lobby } from './lobby.ts'
import { match } from './match.ts'
import { tech } from './tech.ts'
import { truckBack } from './truck-back.ts'

let failed = 0
for (const [group, scenarios] of Object.entries({ Lobby: lobby, Match: match, 'Core play': core, 'Tech tree': tech, 'Truck Standing Orders': autopilot, 'The back of the Truck': truckBack, City: cityScenarios })) {
  console.log(`\n${group}`)
  for (const [name, play] of Object.entries(scenarios)) {
    try { play(); console.log(`  ok    ${name}`) } catch (e) { failed++; console.log(`  FAIL  ${name}\n        ${(e as Error).stack?.split('\n').slice(0, 4).join('\n')}`) }
  }
}
if (failed > 0) throw new Error(`${failed} scenario(s) failed`)

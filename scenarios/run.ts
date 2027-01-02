// Plays every scenario and says which went as expected. Run with: npm run scenarios
// npm run scenarios -- Vision   runs just the groups with that in their name.

import { building } from './building.ts'
import { economy } from './economy.ts'
import { explored } from './explored.ts'
import { factory } from './factory.ts'
import { ai } from './ai.ts'
import { army } from './army.ts'
import { armyAbilities } from './army-abilities.ts'
import { boundaries } from './boundaries.ts'
import { carried } from './carried.ts'
import { chains } from './chains.ts'
import { client } from './client.ts'
import { content } from './content.ts'
import { combat } from './combat.ts'
import { details } from './details.ts'
import { dev } from './dev.ts'
import { formations } from './formations.ts'
import { heroes } from './heroes.ts'
import { demigods } from './demigods.ts'
import { hosting } from './hosting.ts'
import { leaks } from './leaks.ts'
import { aiGates } from './ai-gates.ts'
import { flags } from './flags.ts'
import { spoils } from './spoils.ts'
import { gates } from './gates.ts'
import { lord } from './lord.ts'
import { fairness } from './fairness.ts'
import { lobby } from './lobby.ts'
import { machines } from './machines.ts'
import { map } from './map.ts'
import { movement } from './movement.ts'
import { network } from './network.ts'
import { sharing } from './sharing.ts'
import { rivers } from './rivers.ts'
import { roles } from './roles.ts'
import { finds } from './finds.ts'
import { comingBack, recalling } from './recall.ts'
import { relics } from './relics.ts'
import { requests } from './requests.ts'
import { rewards } from './rewards.ts'
import { shop } from './shop.ts'
import { works } from './works.ts'
import { signals } from './signals.ts'
import { sounds } from './sounds.ts'
import { starting } from './starting.ts'
import { terrain } from './terrain.ts'
import { upgrades } from './upgrades.ts'
import { vision } from './vision.ts'
import { waves } from './waves.ts'

const only = process.argv[2]
let passed = 0
let failed = 0
for (const [group, scenarios] of Object.entries({ Lobby: lobby, Map: map, Movement: movement, 'Solid ground': terrain, 'Rivers and mountains': rivers, 'Guarded crossings': gates, 'Owned Camps': flags, 'Spoils of war': spoils, 'Monster lord': lord, Vision: vision, 'Black map': explored, Combat: combat, 'Starting army': starting, Rewards: rewards, Economy: economy, Building: building, Factory: factory, Works: works, Chains: chains, Machines: machines, Carried: carried, Content: content, Army: army, Formations: formations, Heroes: heroes, Demigods: demigods, Shop: shop, Relics: relics, 'Going home': recalling, 'Coming back': comingBack, Finds: finds, Requests: requests, Signals: signals, Roles: roles, 'Battle skills': armyAbilities, Upgrades: upgrades, Waves: waves, AI: ai, 'Computers and crossings': aiGates, Fairness: fairness, 'PvP guard': leaks, Network: network, Sharing: sharing, Hosting: hosting, Client: client, Sounds: sounds, Details: details, 'Dev mode': dev, Boundaries: boundaries })) {
  if (only && !group.includes(only)) continue
  console.log(`\n${group}`)
  for (const [name, play] of Object.entries(scenarios)) {
    const started = performance.now()
    try {
      await play()
      passed++
      const took = (performance.now() - started) / 1000
      console.log(`  ok    ${name}${took > 2 ? `  (${took.toFixed(1)} s)` : ''}`)
    } catch (error) {
      failed++
      console.log(`  FAIL  ${name}\n        ${(error as Error).stack?.split('\n').slice(0, 4).join('\n        ')}`)
    }
  }
}
console.log(`\n${passed} passed, ${failed} failed`)
if (failed) process.exitCode = 1

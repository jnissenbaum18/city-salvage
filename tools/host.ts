// Playing from two computers: npm run host
//
//   1. builds the game and starts its server, open to this network
//   2. gets a free public link to it (tools/host/services.ts says from where), and checks that the game answers there
//   3. prints the links to send, and a new one whenever the old one stops. The match carries on meanwhile
//
// npm run host -- --lan stays on this network. Ctrl+C stops everything.
// There's no security yet (HANDOFF.md): only send the links to people you'd play with.

import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { host, onEnter, type Host } from './host/hosting.ts'
import { SERVICES } from './host/services.ts'

const port = Number(process.env['PORT'] ?? 8080)
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('PORT has to be a number from 1 to 65535')
  process.exit(1)
}

const build = spawnSync('npm', ['run', 'build'], { stdio: 'inherit', shell: process.platform === 'win32' })
if (build.status !== 0) process.exit(build.status ?? 1)

let hosting: Host | null = null
let stopping = false
const stop = (): void => {
  stopping = true
  hosting?.stop()
  process.exit(0)
}
// closing the window is SIGHUP, on Windows too
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'] as const) if (signal !== 'SIGBREAK' || process.platform === 'win32') process.on(signal, stop)
process.on('exit', () => hosting?.stop()) // and if this program fails

hosting = await host({
  services: process.argv.includes('--lan') ? [] : SERVICES,
  port,
  room: process.env['ROOM'] ?? randomBytes(4).toString('hex'),
  listen: process.env['HOST'] ?? '0.0.0.0',
  say: (text) => console.log(text),
  over: (code) => { if (!stopping) process.exit(code) },
})
onEnter(() => hosting?.waysBack())

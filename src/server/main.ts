// Runs the real server: npm start, or play-windows.cmd and play-mac.command.
// It only takes connections from this computer. npm run host (--network, or HOST=0.0.0.0) lets the network in too.
// Nothing is opened to the internet until someone at this computer presses Invite friends in the lobby.

import { networkInterfaces } from 'node:os'
import { SERVICES } from '../hosting/services.ts'
import { startWeb, type Web } from './web.ts'

const port = Number(process.env['PORT'] ?? 8080)
const host = process.argv.includes('--network') ? '0.0.0.0' : (process.env['HOST'] ?? '127.0.0.1')

let web: Web | null = null
const stop = (): void => {
  web?.close()
  process.exit(0)
}
// closing the window is SIGHUP, on Windows too
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, stop)
if (process.platform === 'win32') process.on('SIGBREAK', stop)
process.on('exit', () => web?.close()) // and if this program fails

try {
  web = await startWeb({ port, host, services: SERVICES })
} catch (error) {
  console.error('Server failed:', (error as Error).message)
  process.exit(1)
}

console.log(`Hero, Army, Factory on http://localhost:${port}`)
if (host === '0.0.0.0')
  for (const address of Object.values(networkInterfaces()).flat())
    if (address && address.family === 'IPv4' && !address.internal) console.log(`For someone on this network: http://${address.address}:${port}`)
console.log(`Both Teams side by side: http://localhost:${port}/both`)

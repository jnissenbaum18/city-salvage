// Runs the real server: npm start, or play-windows.cmd and play-mac.command.
// It only takes connections from this computer. npm run host (--network, or HOST=0.0.0.0) lets the network in too.
// Nothing is opened to the internet until someone at this computer presses Invite friends in the lobby.

import { networkInterfaces } from 'node:os'
import { SERVICES } from '../hosting/services.ts'
import { startWeb, type Web } from './web.ts'

const port = Number(process.env['PORT'] ?? 8080)
/** From the usual one up, when nobody asked for one. */
const PORTS_TO_TRY = 10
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

const taken = (error: unknown): boolean => (error as NodeJS.ErrnoException).code === 'EADDRINUSE'
// a port that was asked for is the one it has to be, or the link somebody has would lead elsewhere
const last = process.env['PORT'] ? port : port + PORTS_TO_TRY - 1
for (let at = port; !web; at++) {
  try {
    web = await startWeb({ port: at, host, services: SERVICES })
  } catch (error) {
    if (taken(error) && at < last) continue
    console.error(taken(error)
      ? `Another program is using port ${port === last ? port : `${port} to ${last}`}, maybe this game in another window. Close that one, then start again.`
      : `The game couldn't start: ${(error as Error).message}`)
    process.exit(1)
  }
}

if (web.port !== port) console.log(`\nPort ${port} is taken, maybe by this game in another window, so this one is on ${web.port}.`)
console.log(`\nReady. Open this in your browser:\n\n  http://localhost:${web.port}\n\nTo stop the game, press Ctrl+C here.\n`)
if (host === '0.0.0.0')
  for (const address of Object.values(networkInterfaces()).flat())
    if (address && address.family === 'IPv4' && !address.internal) console.log(`For someone on this network: http://${address.address}:${web.port}`)
console.log(`Both Teams side by side: http://localhost:${web.port}/both`)

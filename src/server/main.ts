/// <reference types="node" />
// The real server: serves the game's files, carries messages over WebSockets, and runs every match on a clock.
// Everything else is in server.ts, which doesn't know how messages travel. Run with: npm start

import { readFile } from 'node:fs/promises'
import { createServer as createHttpServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocketServer } from 'ws'
import { TICKS_PER_SECOND } from '../sim/basics.ts'
import { buildCity } from '../sim/city/index.ts'
import { CITY } from '../sim/content/map.ts'
import { createMatch } from '../sim/match.ts'
import { createServer, type Connection } from './server.ts'

const PORT = Number(process.env['PORT'] ?? 8080)
const ROOT = fileURLToPath(new URL('../..', import.meta.url)) // not .pathname: on Windows that gives "/D:/...", which readFile can't open
// What the browser may fetch, and nothing else: the page, and the client built into dist/ by esbuild.
const FILES: Record<string, string> = {
  '/': 'src/client/index.html',
  '/client.js': 'dist/client.js',
  '/client.js.map': 'dist/client.js.map',
}
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.map': 'application/json' }

const city = buildCity(CITY) // built once, shared by every match
// For testing, unless started with PRACTICE=0: targets around the Truck and extra guns for everyone (content/practice.ts).
const practice = process.env['PRACTICE'] !== '0'
const game = createServer((players) => createMatch(city, Math.floor(Math.random() * 2 ** 31), players, { practice }))

const http = createHttpServer(async (request, response) => {
  const path = FILES[new URL(request.url ?? '/', 'http://x').pathname]
  if (!path) {
    response.writeHead(404).end('Not found')
    return
  }
  try {
    const body = await readFile(join(ROOT, normalize(path)))
    response.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body)
  } catch {
    response.writeHead(500).end('Build the client first: npm run build')
  }
})

// Every message is small; anything bigger is refused before it's read, so nobody can swamp the server.
const sockets = new WebSocketServer({ server: http, path: '/play', maxPayload: 64 * 1024 })
sockets.on('connection', (socket) => {
  const connection: Connection = {
    send: (text) => { if (socket.readyState === socket.OPEN) socket.send(text) },
    close: () => socket.close(),
  }
  socket.on('message', (data) => {
    // One broken message must never take the server down.
    try { game.receive(connection, String(data)) } catch (e) { console.error('Message failed:', e) }
  })
  socket.on('close', () => game.disconnected(connection))
})

// The clock: as many ticks as are due, so a slow moment catches up rather than slowing the game down.
const TICK_MS = 1000 / TICKS_PER_SECOND
let next = performance.now()
setInterval(() => {
  const now = performance.now()
  if (now - next > 1000) next = now // after a long pause, don't try to make up for all of it
  while (next <= now) {
    try { game.step() } catch (e) { console.error('Tick failed:', e) }
    next += TICK_MS
  }
}, TICK_MS / 2)

// Listens on every network address, so friends on the same Wi-Fi can join by this computer's address.
// For friends anywhere else: npm run host (tools/host.ts).
http.listen(PORT, () => {
  console.log(`City Salvage on http://localhost:${PORT}`)
  for (const address of lanAddresses()) console.log(`  on this network: http://${address}:${PORT}`)
})

function lanAddresses(): string[] {
  return Object.values(networkInterfaces()).flat().filter((a) => a && a.family === 'IPv4' && !a.internal).map((a) => a!.address)
}

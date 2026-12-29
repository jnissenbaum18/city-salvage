// The real server: serves the game's files, carries messages over WebSockets, and runs every match on a clock.
// Everything else is in server.ts, which doesn't know how messages travel. Run with: npm start

import { randomInt } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer as createHttpServer } from 'node:http'
import { extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocketServer } from 'ws'
import { TICKS_PER_SECOND } from '../sim/basics.ts'
import { startMatch } from './matches.ts'
import { createServer, type Connection } from './server.ts'

const HEARTBEAT_MS = 15_000
/** With this much waiting to leave, a connection skips updates until it catches up. */
const BEHIND_BYTES = 256 * 1024
const PORT = Number(process.env['PORT'] ?? 8080)
// This computer only, until security is planned (HANDOFF.md). HOST=0.0.0.0 lets the network in, and npm run host does that.
const HOST = process.env['HOST'] ?? '127.0.0.1'
// npm run host gives this copy of the game a name, and asks for it through a link to know the link leads here.
const HOSTING_ID = process.env['HOSTING_ID']
const ROOT = fileURLToPath(new URL('../../', import.meta.url))

// What a browser may fetch, and nothing else.
const FILES: Record<string, string> = {
  '/': 'src/client/index.html',
  '/both': 'src/client/both.html',
  '/client.js': 'dist/client.js',
  '/client.js.map': 'dist/client.js.map',
}
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.map': 'application/json',
}

const game = createServer((players, options) =>
  startMatch(randomInt(2 ** 31), randomInt(2 ** 31), players, options, () => randomInt(1, 2_000_000_000)))

// Read once, as the server starts. A newer build would speak of Orders this server doesn't know, and they'd do nothing.
const bodies = new Map<string, Buffer>()
for (const file of Object.values(FILES)) {
  try {
    bodies.set(file, await readFile(ROOT + file))
  } catch {
    console.error(`No ${file}. Run npm run build, then start again`)
  }
}

const http = createHttpServer((request, response) => {
  // not new URL(): it throws on some requests, such as //
  const path = (request.url ?? '/').split('?')[0] ?? '/'
  if (HOSTING_ID && path === '/hosting') {
    response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }).end(HOSTING_ID)
    return
  }
  const file = Object.hasOwn(FILES, path) ? FILES[path] : undefined
  if (!file) {
    response.writeHead(404).end('Not found')
    return
  }
  const body = bodies.get(file)
  if (body) response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body)
  else response.writeHead(500).end('Build the client first: npm run build. Then start the server again')
})

// Every message is small. Anything bigger closes that one connection.
const sockets = new WebSocketServer({ server: http, path: '/play', maxPayload: 16 * 1024, perMessageDeflate: { threshold: 512 } })
sockets.on('error', (error) => { console.error('Server failed:', error.message); process.exit(1) })
sockets.on('connection', (socket) => {
  // tunnels close what's quiet, and a computer that drops off the network never says so
  let answered = true
  socket.on('pong', () => { answered = true })
  const heartbeat = setInterval(() => {
    if (!answered) return socket.terminate()
    answered = false
    socket.ping()
  }, HEARTBEAT_MS)
  socket.on('close', () => clearInterval(heartbeat))
  socket.on('error', (error) => console.error('Connection failed:', error.message)) // without this, one bad socket stops the server
  const connection: Connection = {
    send: (text) => { if (socket.readyState === socket.OPEN) socket.send(text) },
    close: () => socket.close(),
    behind: () => socket.bufferedAmount > BEHIND_BYTES,
  }
  socket.on('message', (data) => {
    try {
      game.receive(connection, String(data))
    } catch (error) {
      console.error('Message failed:', error)
    }
  })
  socket.on('close', () => game.disconnected(connection))
})

// As many ticks as are due, so a slow moment catches up instead of slowing the game down.
const TICK_MS = 1000 / TICKS_PER_SECOND
let next = performance.now()
setInterval(() => {
  const now = performance.now()
  if (now - next > 1000) next = now // after a long pause, don't make up all of it
  while (next <= now) {
    game.step()
    next += TICK_MS
  }
}, TICK_MS / 2)

http.listen(PORT, HOST, () => {
  console.log(`Hero, Army, Factory on http://localhost:${PORT}`)
  console.log('To play from two computers: npm run host')
  console.log(`Both Teams side by side: http://localhost:${PORT}/both`)
})

// npm run host starts this server, and is the only one who can ask it for people's ways back: nothing here comes from
// the network. When it goes, however it goes, so does the server.
if (process.send) {
  process.on('message', (message: { waysBack?: unknown }) => {
    if (typeof message?.waysBack === 'string') process.send?.({ waysBack: game.waysBack(message.waysBack) })
  })
  process.on('disconnect', () => process.exit(0))
}

// The server as browsers reach it: its files, the connections matches are played over, and the clock. The game itself is
// in server.ts, which doesn't know how messages travel.
//
// There are two ways in, and which one was used says who may be there:
//
//   the main one    this computer, and the network if asked for. A page here opened from this computer is home
//   the public one  exists only while a lobby is shared, on a port of its own that only the tunnel is told about
//
// A tunnel's visitors also arrive from this computer, so an address alone proves nothing.

import { createHash, randomInt, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer as createHttpServer, type IncomingMessage, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocketServer } from 'ws'
import { keepLink, type Hosted } from '../hosting/link.ts'
import type { LinkNews, OpenLink } from '../sharing-state.ts'
import { TICKS_PER_SECOND } from '../sim/basics.ts'
import { startMatch } from './matches.ts'
import { createServer, type Connection } from './server.ts'

const HEARTBEAT_MS = 15_000
/** With this much waiting to leave, a connection skips updates until it catches up. */
const BEHIND_BYTES = 256 * 1024
/** For people from outside to hear that sharing has stopped, before the tunnel goes. */
const GOODBYE_MS = 300
const ROOT = fileURLToPath(new URL('../../', import.meta.url))
/**
 * What /running answers, so that starting the game twice opens the one there is. It says which folder's copy this is, or an
 * older copy in another folder would be opened in place of the newer one. Hashed, as the folder's name is nobody else's business.
 */
export const RUNNING = `hero-army-factory ${createHash('sha256').update(ROOT).digest('hex').slice(0, 16)}`

const SOUNDS = ['sword', 'arrow', 'explosion', 'building', 'trained', 'gold', 'level', 'chest', 'wave', 'attack']
// What a browser may fetch, and nothing else.
const PUBLIC_FILES: Record<string, string> = { '/': 'src/client/index.html', '/client.js': 'dist/client.js', '/captain-figure.webp': 'src/client/pictures/captain-figure.webp', '/captain-team.webp': 'src/client/pictures/captain-team.webp', '/monsters.webp': 'src/client/pictures/monsters.webp', ...Object.fromEntries(SOUNDS.map((name) => [`/sounds/${name}.mp3`, `src/client/sounds/${name}.mp3`])) }
const FILES: Record<string, string> = { ...PUBLIC_FILES, '/both': 'src/client/both.html', '/client.js.map': 'dist/client.js.map' }
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.map': 'application/json',
  '.mp3': 'audio/mpeg',
  '.webp': 'image/webp',
}

export type Web = {
  port: number
  /** Leaves no tunnel running, even if the program ends right after. */
  close(): void
}

type Way = { files: Record<string, string>; answers: Record<string, string>; from(request: IncomingMessage): Connection['from'] }

/**
 * Whether a page the game itself served to this computer is asking. The address keeps out the network. The Host keeps
 * out a website whose name was pointed at this computer, and a tunnel someone set up by hand. The Origin, which
 * browsers always send and pages can't change, keeps out every other website open here.
 */
export function isHome(address: string | undefined, host: string | undefined, origin: string | undefined): boolean {
  return ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address ?? '')
    && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host ?? '')
    && origin === `http://${host}`
}

export async function startWeb({ port, host, services, times, names }: { port: number; host: string } & Pick<Hosted, 'services' | 'times' | 'names'>): Promise<Web> {
  // Read once, as the server starts. A newer build would speak of Orders this server doesn't know, and they'd do nothing.
  const bodies = new Map<string, Buffer>()
  for (const file of Object.values(FILES)) {
    try {
      bodies.set(file, await readFile(ROOT + file))
    } catch {
      console.error(`No ${file}. Run npm run build, then start again`)
    }
  }

  /** What has to stop at once if the program ends. */
  const tunnels = new Set<() => void>()
  const game = createServer((players, options) =>
    startMatch(randomInt(2 ** 31), randomInt(2 ** 31), players, options, () => randomInt(1, 2_000_000_000)), openLink)

  function serve({ files, answers, from }: Way): { http: Server; sockets: WebSocketServer } {
    const http = createHttpServer((request, response) => {
      // not new URL(): it throws on some requests, such as //
      const path = (request.url ?? '/').split('?')[0] ?? '/'
      // no other website may show the game inside itself, and get clicks on it that way
      response.setHeader('content-security-policy', "frame-ancestors 'self'")
      response.setHeader('cache-control', 'no-store')
      if (Object.hasOwn(answers, path)) {
        response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }).end(answers[path])
        return
      }
      const file = Object.hasOwn(files, path) ? files[path] : undefined
      if (!file) {
        response.writeHead(404).end('Not found')
        return
      }
      const body = bodies.get(file)
      if (body) response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body)
      else response.writeHead(500).end('Build the client first: npm run build. Then start the server again')
    })
    // Every message is small. Anything bigger closes that one connection.
    const sockets = new WebSocketServer({ server: http, path: '/play', maxPayload: 16 * 1024, perMessageDeflate: { threshold: 512 } })
    sockets.on('connection', (socket, request) => {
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
        from: from(request),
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
    return { http, sockets }
  }

  /** The public way in, and a tunnel to it. */
  function openLink(tell: (news: LinkNews) => void): ReturnType<OpenLink> {
    // asked for through a link, to know the link leads here
    const id = randomUUID()
    const { http, sockets } = serve({ files: PUBLIC_FILES, answers: { '/hosting': id }, from: () => 'outside' })
    let link: ReturnType<typeof keepLink> | null = null
    let stopped = false
    const endTunnel = (): void => {
      tunnels.delete(endTunnel)
      http.close()
      link?.stop()
      for (const socket of sockets.clients) socket.terminate()
      http.closeAllConnections()
    }
    tunnels.add(endTunnel)
    sockets.on('error', (error) => {
      tell({ type: 'failed', service: 'This computer', why: error.message })
      tell({ type: 'gaveUp' })
    })
    http.listen(0, '127.0.0.1', () => {
      if (stopped) return
      link = keepLink({ services, port: (http.address() as AddressInfo).port, id, tell, ...(times && { times }), ...(names && { names }) })
    })
    return {
      hurry: () => link?.hurry(),
      stop() {
        if (stopped) return
        stopped = true
        http.close() // nobody new from this moment
        setTimeout(endTunnel, GOODBYE_MS)
      },
    }
  }

  const { http, sockets } = serve({
    files: FILES,
    answers: { '/running': RUNNING },
    from: ({ socket, headers }) => (isHome(socket.remoteAddress, headers.host, headers.origin) ? 'home' : undefined),
  })
  await new Promise<void>((resolve, reject) => {
    sockets.once('error', reject)
    http.listen(port, host, resolve)
  })
  sockets.on('error', (error) => console.error('Server failed:', error.message))

  // As many ticks as are due, so a slow moment catches up instead of slowing the game down.
  const TICK_MS = 1000 / TICKS_PER_SECOND
  let next = performance.now()
  const clock = setInterval(() => {
    const now = performance.now()
    if (now - next > 1000) next = now // after a long pause, don't make up all of it
    while (next <= now) {
      game.step()
      next += TICK_MS
    }
  }, TICK_MS / 2)

  return {
    port: (http.address() as AddressInfo).port,
    close() {
      clearInterval(clock)
      for (const end of [...tunnels]) end()
      http.close()
      for (const socket of sockets.clients) socket.terminate()
      http.closeAllConnections()
    },
  }
}

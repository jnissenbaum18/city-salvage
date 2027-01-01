// Pretends to be ssh or cloudflared, for scenarios/hosting.ts. The "public" address it prints is a port on this computer
// that leads to the game, so nothing leaves it.   node tunnel.ts <the game's port> <how it behaves, as JSON>

import { spawn } from 'node:child_process'
import { connect, createServer, type AddressInfo, type Socket } from 'node:net'

export type Behaviour = {
  /** It runs and says nothing useful. */
  silent?: boolean
  /** It prints this and stops. */
  quits?: string
  /** It prints an address where nothing answers. */
  dead?: boolean
  /** It has a page of caution, for all but those that say they aren't a browser. */
  caution?: boolean
  /** Pages load, and the connection the game plays over doesn't. */
  noPlay?: boolean
  /** Milliseconds added each way. */
  slow?: number
  /** It stops this long after it starts. */
  lasts?: number
  /** It keeps running, and its address stops working after this long. */
  dies?: number
  /** It leaves the work to a second program, as some package managers' versions do. */
  passesOn?: boolean
}

const port = Number(process.argv[2])
const { silent, quits, dead, caution, noPlay, slow = 0, lasts, dies, passesOn } = JSON.parse(process.argv[3] ?? '{}') as Behaviour

function carry(from: Socket): void {
  from.once('data', (first) => {
    const asked = String(first)
    if ((caution && !/x-pinggy-no-screen/i.test(asked)) || (noPlay && asked.startsWith('GET /play'))) {
      from.end('HTTP/1.1 200 OK\r\ncontent-type: text/html\r\nconnection: close\r\n\r\n<h1>Caution</h1>')
      return
    }
    const to = connect(port, '127.0.0.1')
    const pass = (into: Socket) => (data: Buffer): void => { setTimeout(() => { if (into.writable) into.write(data) }, slow) }
    pass(to)(first)
    from.on('data', pass(to))
    to.on('data', pass(from))
    to.on('close', () => setTimeout(() => from.destroy(), slow + 20))
    from.on('close', () => to.destroy())
    to.on('error', () => from.destroy())
  })
  from.on('error', () => {})
}

if (quits !== undefined) {
  console.error(quits)
  process.exitCode = 255
} else if (passesOn) {
  spawn(process.execPath, [process.argv[1]!, String(port), '{}'], { stdio: 'inherit' })
  setInterval(() => {}, 1000)
} else if (silent) {
  console.log('Welcome! Read https://example.test/docs')
  setInterval(() => {}, 1000)
} else {
  const sockets = new Set<Socket>()
  const server = createServer((socket) => {
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
    carry(socket)
  })
  const hangUp = (): void => {
    server.close()
    for (const socket of sockets) socket.destroy()
  }
  server.listen(0, '127.0.0.1', () => {
    const { port: open } = server.address() as AddressInfo
    if (dead) hangUp()
    // in colour, and in two pieces, as a program may print it
    process.stdout.write('You are not authenticated.\r\n\x1b[32mhttp://127.0.')
    setTimeout(() => process.stdout.write(`0.1:${open}\x1b[0m\r\n`), 50)
  })
  if (dead) setInterval(() => {}, 1000)
  if (dies !== undefined) { setTimeout(hangUp, dies); setInterval(() => {}, 1000) }
  if (lasts !== undefined) setTimeout(() => { console.log('Time is up.'); process.exit(0) }, lasts)
}

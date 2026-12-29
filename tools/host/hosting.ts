// Hosting a match: the server, the links to send, and stopping all of it together. tools/host.ts runs it for real,
// and scenarios/hosting.ts runs it with stand-ins for the services.

import { spawn, type ChildProcess } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { networkInterfaces } from 'node:os'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import type { WayBack } from '../../src/server/server.ts'
import { askGame } from './check.ts'
import { inSeconds, keepLink, type Hosted, type Link } from './link.ts'
import { plain, stopProgram } from './tunnel.ts'

const SERVER = fileURLToPath(new URL('../../src/server/main.ts', import.meta.url))
const TEAMS = ['blue', 'red'] as const
const START_TRIES = 40

export type Hosting = Pick<Hosted, 'services' | 'times' | 'names'> & {
  port: number
  room: string
  /** Who may connect directly: 0.0.0.0 is this network, 127.0.0.1 only this computer. Tunnels work with either. */
  listen: string
  say(text: string): void
  /** Called once, when the server has stopped for any reason. */
  over(code: number): void
}

export type Host = { stop(): void; /** Prints ways back for whoever is out of touch now. */ waysBack(): void }

export async function host({ services, times, names, port, room, listen, say, over }: Hosting): Promise<Host> {
  const id = randomUUID()
  const server: ChildProcess = spawn(process.execPath, [SERVER], {
    stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
    windowsHide: true,
    env: { ...process.env, PORT: String(port), HOST: listen, HOSTING_ID: id },
  })
  let stopTunnels = (): void => {}
  let link: Link | null = null
  let running = true
  const stop = (): void => {
    running = false
    stopTunnels()
    stopProgram(server)
  }
  server.on('exit', (code) => {
    stop()
    over(code ?? 0)
  })

  const linkTo = (base: string, team: string, back?: string): string =>
    `${base}/?${new URLSearchParams({ room, team, ...(back && { back }) })}`
  const links = (base: string): string => `    to play with you:     ${linkTo(base, 'blue')}\n    to play against you:  ${linkTo(base, 'red')}`

  // asked of the server directly, not over the network, so only the host can
  let asked = false
  const askWaysBack = (): void => { if (running && server.connected) server.send({ waysBack: room }) }
  const waysBack = (): void => {
    asked = true
    askWaysBack()
  }
  server.on('message', ({ waysBack: ways }: { waysBack: WayBack[] }) => {
    if (asked && (!link || ways.length === 0)) say(link ? '\n  Nobody is out of touch.' : '\n  There is no public link yet.')
    asked = false
    if (!link || ways.length === 0) return
    say(`\n  Out of touch now. The links above won't put them back in the match. Send each their own, and nobody else's:\n${ways
      .map(({ name, team, code }) => `    ${plain(name) || 'someone'} (${TEAMS[team]}):  ${linkTo(link!.address, TEAMS[team], code)}`)
      .join('\n')}\n  Each works once. Press Enter here to see who is out of touch.`)
  })

  // 'running' also ends this if the server stopped, as when the port is taken
  let tries = 0
  while (running && !(await askGame(`http://127.0.0.1:${port}`, id, 1000)).ok) {
    if (++tries >= START_TRIES) {
      say(`The game doesn't answer on port ${port}. Is something else using it? Try another: PORT=8090`)
      stop()
      break
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  if (!running) return { stop, waysBack }

  say(`\nYou host. Open this first:  http://localhost:${port}/?room=${encodeURIComponent(room)}&team=blue`)
  if (listen === '0.0.0.0')
    for (const address of Object.values(networkInterfaces()).flat())
      if (address && address.family === 'IPv4' && !address.internal) say(`\n  For someone on this network:\n${links(`http://${address.address}:${port}`)}`)
  say('\nSeats nobody takes are played by AI. Ctrl+C stops hosting.')

  if (services.length > 0) {
    say('\nNow a link for anyone anywhere, which can take a few minutes. Before you send it:\n'
      + '  - Anyone who has it can join. There are no passwords, so send it only to people you would play with.\n'
      + '  - It may show your internet address (IP) to whoever sees it.\n')
    stopTunnels = keepLink({
      services, port, id, say: (text) => say(`  ${text}`), ...(times && { times }), ...(names && { names }),
      show(found) {
        link = found
        say(`\n  ${found.replaces ? 'NEW LINK. The old one no longer works.' : 'This link works: the game answered through it.'} `
          + `For someone anywhere (${found.service.name}, ${inSeconds(found.delay)} there and back):\n${links(found.address)}`)
        if (found.slow) say('  It is slow enough to spoil a match. Nothing quicker worked.')
        if (found.service.note) say(`  ${found.service.note}`)
        askWaysBack()
      },
    })
  }
  return { stop, waysBack }
}

/** Enter, in the terminal hosting. */
export function onEnter(then: () => void): void {
  if (process.stdin.isTTY) createInterface({ input: process.stdin }).on('line', then)
}

// Playing from two computers: npm run host
//
//   1. builds the game and starts its server, open to this network
//   2. opens a free Cloudflare quick tunnel to it, if cloudflared is installed (on a Mac: brew install cloudflared)
//   3. prints the links to send
//
// npm run host -- --lan skips the tunnel. The public address changes every time, and stops with Ctrl+C.
// There's no security yet (HANDOFF.md): only send the links to people you'd play with.

import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { networkInterfaces } from 'node:os'

const PORT = process.env['PORT'] ?? '8080'
const room = process.env['ROOM'] ?? randomBytes(4).toString('hex')
const lanOnly = process.argv.includes('--lan')
const LINK_WAIT_SECONDS = 60

const build = spawnSync('npm', ['run', 'build'], { stdio: 'inherit', shell: process.platform === 'win32' })
if (build.status !== 0) process.exit(build.status ?? 1)

const server = spawn(process.execPath, ['src/server/main.ts'], { stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, PORT, HOST: '0.0.0.0' } })
let tunnel: ChildProcess | null = null
const stop = (code: number): void => {
  server.kill()
  tunnel?.kill()
  process.exit(code)
}
process.on('SIGINT', () => stop(0))
process.on('SIGTERM', () => stop(0))
server.on('exit', (code) => stop(code ?? 1))

function links(base: string): string {
  const link = `${base}/?room=${room}`
  return `    to play with you:     ${link}&team=blue\n    to play against you:  ${link}&team=red`
}

await new Promise((resolve) => setTimeout(resolve, 800))
console.log(`\nYou host. Open this first:  http://localhost:${PORT}/?room=${room}&team=blue`)
for (const address of Object.values(networkInterfaces()).flat())
  if (address && address.family === 'IPv4' && !address.internal) console.log(`\n  For someone on this network:\n${links(`http://${address.address}:${PORT}`)}`)
if (!lanOnly) openTunnel()
console.log('\nSeats nobody takes are played by AI. Ctrl+C stops hosting.')

function openTunnel(): void {
  if (spawnSync('cloudflared', ['--version']).error) {
    console.log('\n  For someone anywhere else, install cloudflared (brew install cloudflared) and run this again.')
    return
  }
  tunnel = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--url', `http://localhost:${PORT}`], { stdio: ['ignore', 'pipe', 'pipe'] })
  let found: string | null = null
  const read = (data: Buffer): void => {
    const text = String(data)
    // it prints the address in its log, and nowhere else
    if (!found) {
      found = /https:\/\/[a-z0-9]+-[a-z0-9-]+\.trycloudflare\.com/.exec(text)?.[0] ?? null
      if (found) console.log(`\n  For someone anywhere (the address can take a minute to work):\n${links(found)}`)
    }
    for (const line of text.split('\n')) if (/ ERR /.test(line)) console.log(`  cloudflared: ${line.slice(line.indexOf(' ERR ') + 5)}`)
  }
  tunnel.stdout?.on('data', read)
  tunnel.stderr?.on('data', read)
  tunnel.on('exit', (code) => console.log(`  cloudflared stopped (${code}). This network can still join.`))
  setTimeout(() => {
    if (!found) console.log(`  No public address after ${LINK_WAIT_SECONDS} seconds. Quick tunnels have no guarantee: try again later.`)
  }, LINK_WAIT_SECONDS * 1000).unref()
}

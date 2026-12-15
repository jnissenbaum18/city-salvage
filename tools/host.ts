/// <reference types="node" />
// Hosting a game for friends anywhere: npm run host
//
//   1. builds the client and starts the game server on this computer (port 8080, or PORT)
//   2. opens a Cloudflare quick tunnel to it: a free public https address, no account needed
//   3. prints a party link to send to friends
//
// Needs cloudflared (on a Mac: brew install cloudflared). Without it, only friends on the same Wi-Fi can join.
// The address changes every time, and stops working when this stops (Ctrl+C).

import { spawn, spawnSync } from 'node:child_process'

const PORT = process.env['PORT'] ?? '8080'
const party = Math.random().toString(36).slice(2, 8)
const LINK_WAIT_SECONDS = 90

const build = spawnSync('npm', ['run', 'build'], { stdio: 'inherit' })
if (build.status !== 0) process.exit(build.status ?? 1)

const server = spawn(process.execPath, ['src/server/main.ts'], { stdio: 'inherit', env: { ...process.env, PORT } })
const stopAll = () => { server.kill(); tunnel?.kill() }
process.on('SIGINT', () => { stopAll(); process.exit(0) })
server.on('exit', (code) => { tunnel?.kill(); process.exit(code ?? 0) })

let tunnel: ReturnType<typeof spawn> | null = null
if (spawnSync('cloudflared', ['--version']).error) {
  console.log('\nTo let friends join from anywhere, install cloudflared (brew install cloudflared) and run npm run host again.')
  console.log('Until then, friends on your Wi-Fi can use one of the "on this network" addresses above.\n')
} else {
  tunnel = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--url', `http://localhost:${PORT}`], { stdio: ['ignore', 'pipe', 'pipe'] })
  let address: string | null = null
  const watch = (data: Buffer) => {
    const text = String(data)
    // cloudflared prints its address in its log; that's the only place to find it.
    address ??= /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(text)?.[0] ?? null
    for (const line of text.split('\n')) if (/ ERR /.test(line)) console.log(`cloudflared: ${line.slice(line.indexOf(' ERR ') + 5)}`)
  }
  tunnel.stdout!.on('data', watch)
  tunnel.stderr!.on('data', watch)
  tunnel.on('exit', (code) => { if (!address) console.log(`cloudflared stopped (${code}) before giving an address.`) })
  void announce()

  /** Prints the link only once it works: a quick tunnel's address can take a while to exist, or never appear at all. */
  async function announce(): Promise<void> {
    for (let second = 0; second < LINK_WAIT_SECONDS; second += 2) {
      await new Promise((resolve) => setTimeout(resolve, 2000))
      if (address && (await exists(address))) {
        console.log(`\n  Send this to your friends:  ${address}/?party=${party}`)
        console.log('  Everyone opens it, presses Ready, and the match starts. Ctrl+C stops hosting.\n')
        return
      }
    }
    console.log(`\nCloudflare gave the address ${address ?? '(none)'}, but it still doesn't work after ${LINK_WAIT_SECONDS} seconds.`)
    console.log('Free quick tunnels have no uptime guarantee: stop with Ctrl+C and try again later.')
    console.log('Friends on your Wi-Fi can still use the "on this network" address above.\n')
  }
}

/** Whether the address is in public DNS yet. Asks Cloudflare's DNS directly, so a "not found" cached nearby can't hide it. */
async function exists(address: string): Promise<boolean> {
  try {
    const name = new URL(address).hostname
    const answer = await fetch(`https://1.1.1.1/dns-query?name=${name}&type=A`, { headers: { accept: 'application/dns-json' } })
    return ((await answer.json()) as { Answer?: unknown[] }).Answer !== undefined
  } catch {
    return false
  }
}

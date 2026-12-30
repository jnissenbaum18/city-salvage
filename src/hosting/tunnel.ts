// One running tunnel program: starts it, reads the links it prints, and makes sure it's gone when it should be.

import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import type { Service } from './services.ts'

const KEEP_CHARS = 20_000
/** ssh saying there was no program to ask for a password, which is how it gets an empty answer (services.ts). */
const EXPECTED = /askpass|CreateProcessW/

export type Tunnel = {
  service: Service
  /** Every link it has printed, oldest first. Some services give a new one partway. */
  addresses: string[]
  /** Why it stopped, or null while it runs. */
  ended: string | null
  close(): void
}

/** Text from outside, safe to print: no colours, no moving the cursor, no hidden characters. */
export const plain = (text: string): string =>
  text.replace(/\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '').replace(/\p{C}/gu, ' ').trim()

/** The program and anything it started. Waits until that's done on Windows, so that it also works while exiting. */
export function stopProgram(child: ChildProcess): void {
  if (child.pid === undefined || child.exitCode !== null || child.signalCode !== null) return
  // a cloudflared from a package manager can be a small program that starts the real one
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true })
  else child.kill()
}

export function openTunnel(service: Service, port: number): Tunnel {
  // its input stays open and silent: some services end the tunnel when it closes
  const child = spawn(service.program, service.args(port), { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, env: { ...process.env, ...service.env } })
  const tunnel: Tunnel = { service, addresses: [], ended: null, close: () => stopProgram(child) }
  let said = ''
  const read = (data: Buffer): void => {
    said = (said + String(data)).slice(-KEEP_CHARS)
    // colours can sit inside a link
    for (const address of said.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '').match(service.address) ?? [])
      if (!tunnel.addresses.includes(address)) tunnel.addresses.push(address)
  }
  child.stdout.on('data', read)
  child.stderr.on('data', read)
  child.stdin.on('error', () => {}) // it closed first
  child.on('error', (error: NodeJS.ErrnoException) => {
    tunnel.ended ??= error.code === 'ENOENT' ? `${service.program} isn't on this computer: ${service.missing}` : plain(error.message)
  })
  child.on('close', () => {
    const last = said.split(/[\r\n]+/).map(plain).filter((line) => line && !EXPECTED.test(line)).slice(-3).join(' / ').slice(-300)
    tunnel.ended ??= last ? `it stopped. The last it said: ${last}` : 'it stopped without saying why'
  })
  return tunnel
}

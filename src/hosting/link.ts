// Keeps one public link working for as long as a lobby is shared: tries each service in turn, shows a link only once the
// game has answered through it, watches it, and replaces it when it stops. The server never notices.

import type { LinkNews } from '../sharing-state.ts'
import { askGame, NAMES, type Names } from './check.ts'
import type { Service } from './services.ts'
import { openTunnel, type Tunnel } from './tunnel.ts'

const SECOND = 1000
const MINUTE = 60 * SECOND

export const TIMES = {
  /** For a program to print its link. */
  toPrint: 40 * SECOND,
  /** For the link to start working after that. */
  toWork: 60 * SECOND,
  betweenTries: 3 * SECOND,
  /** For one answer. */
  toAnswer: 10 * SECOND,
  /** There and back. Slower than this and the other services are tried too. */
  playable: 1 * SECOND,
  betweenChecks: 20 * SECOND,
  /** Before a service's own limit, to say it's coming. */
  warning: 5 * MINUTE,
  /** A link that stopped sooner than this counts as failing, so that nothing is asked for new ones over and over. */
  lasted: 2 * MINUTE,
  /** Before trying everything again: the first wait, which doubles, and the longest. */
  again: 15 * SECOND,
  longestAgain: 5 * MINUTE,
}

/** In a row, before a link that worked is given up. */
const MISSES = 3

export type Hosted = {
  services: readonly Service[]
  port: number
  /** What our server answers to, so another copy of the game isn't taken for it. */
  id: string
  tell(news: LinkNews): void
  times?: Partial<typeof TIMES>
  names?: Names
}

type Working = { tunnel: Tunnel; address: string; delay: number }

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/** Stopping leaves no tunnel running, at once. */
export function keepLink({ services, port, id, tell, times: changed, names = NAMES }: Hosted): { stop(): void; hurry(): void } {
  const times = { ...TIMES, ...changed }
  const open = new Set<Tunnel>()
  let stopped = false
  let hurried = false

  const stop = (): void => {
    stopped = true
    for (const tunnel of open) tunnel.close()
    open.clear()
  }

  const close = (tunnel: Tunnel): void => {
    tunnel.close()
    open.delete(tunnel)
  }

  /** The first of these addresses the game answers at, or why the last didn't. */
  async function firstWorking(tunnel: Tunnel, addresses: string[]): Promise<Working | string> {
    let why = 'it gave no link'
    for (const address of addresses) {
      const answer = await askGame(address, id, times.toAnswer, names)
      if (answer.ok) return { tunnel, address, delay: answer.delay }
      why = `${address} didn't work: ${answer.why}`
    }
    return why
  }

  async function start(service: Service): Promise<Working | string> {
    const tunnel = openTunnel(service, port)
    open.add(tunnel)
    let giveUp = performance.now() + times.toPrint
    while (tunnel.addresses.length === 0 && tunnel.ended === null && performance.now() < giveUp && !stopped) await sleep(100)
    let result: Working | string = tunnel.ended ?? `no link after ${Math.round(times.toPrint / SECOND)} seconds`
    giveUp = performance.now() + times.toWork
    while (tunnel.addresses.length > 0 && !stopped) {
      result = await firstWorking(tunnel, tunnel.addresses)
      if (tunnel.ended !== null) result = tunnel.ended
      if (typeof result !== 'string' || tunnel.ended !== null || performance.now() > giveUp) break
      await sleep(times.betweenTries)
    }
    if (typeof result === 'string') close(tunnel)
    return result
  }

  /** The first link that's quick enough, or else the quickest there is. */
  async function find(): Promise<Working | null> {
    let slow: Working | null = null
    for (const service of services) {
      if (stopped) return null
      tell({ type: 'trying', service: service.name })
      const found = await start(service)
      if (stopped) return null
      if (typeof found === 'string') {
        tell({ type: 'failed', service: service.name, why: found })
        continue
      }
      const quick = found.delay <= times.playable
      if (!quick) tell({ type: 'slow', service: service.name })
      if (slow && (quick || found.delay < slow.delay)) close(slow.tunnel)
      else if (slow) {
        close(found.tunnel)
        continue
      }
      if (quick) return found
      slow = found
    }
    // it waited while the others were tried
    if (slow && slow.tunnel.ended !== null) {
      tell({ type: 'failed', service: slow.tunnel.service.name, why: slow.tunnel.ended })
      close(slow.tunnel)
      return null
    }
    return slow
  }

  /** Until the link stops working. Says why, or gives another of the same tunnel's links that works. */
  async function watch({ tunnel, address }: Working, since: number): Promise<Working | string> {
    const limit = (tunnel.service.minutes ?? Infinity) * MINUTE
    let misses = 0
    let warned = false
    let checked = performance.now()
    while (!stopped) {
      await sleep(Math.min(250, times.betweenChecks))
      if (tunnel.ended !== null) return tunnel.ended
      const age = performance.now() - since
      if (!warned && age > limit - times.warning) {
        warned = true
        tell({ type: 'ending', service: tunnel.service.name, minutes: Math.max(1, Math.round((limit - age) / MINUTE)) })
      }
      if (performance.now() - checked < times.betweenChecks) continue
      const answer = await askGame(address, id, times.toAnswer, names)
      checked = performance.now()
      if (tunnel.ended !== null) return tunnel.ended
      misses = answer.ok ? 0 : misses + 1
      if (answer.ok || misses < (age > limit ? 1 : MISSES)) continue
      const other = await firstWorking(tunnel, tunnel.addresses.filter((it) => it !== address))
      return typeof other === 'string' ? answer.why : other
    }
    return 'stopped'
  }

  async function run(): Promise<void> {
    let wait = times.again
    let found = false
    while (!stopped) {
      let working = await find()
      const since = performance.now()
      while (working && !stopped) {
        const { tunnel, address, delay } = working
        found = true
        const { name, note } = tunnel.service
        tell({ type: 'link', link: { address, service: name, note, slow: delay > times.playable } })
        const next = await watch(working, since)
        if (stopped) return
        if (typeof next !== 'string') {
          working = next
          continue
        }
        tell({ type: 'lost', service: tunnel.service.name, why: next })
        close(tunnel)
        working = null
        if (performance.now() - since >= times.lasted) wait = 0
      }
      if (stopped) return
      // someone is waiting for the first, and can press again. After that a match may depend on it
      if (!found) return tell({ type: 'gaveUp' })
      if (wait > 0) tell({ type: 'waiting', seconds: Math.max(1, Math.round(wait / SECOND)) })
      hurried = false
      for (const until = performance.now() + wait; performance.now() < until && !hurried && !stopped;) await sleep(100)
      wait = Math.min(times.longestAgain, Math.max(times.again, wait * 2))
    }
  }
  // the match matters more than the link: never let a fault here end it
  run().catch((error: unknown) => {
    stop()
    tell({ type: 'failed', service: 'Sharing', why: String(error) })
    tell({ type: 'gaveUp' })
  })

  return { stop, hurry: () => { hurried = true } }
}

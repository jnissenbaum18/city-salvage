// Keeps one public link working for as long as the game is hosted: tries each service in turn, shows a link only once the
// game has answered through it, watches it, and replaces it when it stops. The server never notices.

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

export type Link = { address: string; delay: number; service: Service; slow: boolean; /** Whether it replaces another. */ replaces: boolean }

export type Hosted = {
  services: readonly Service[]
  port: number
  /** What our server answers to, so another copy of the game isn't taken for it. */
  id: string
  say(text: string): void
  /** Called with every link that works. */
  show(link: Link): void
  times?: Partial<typeof TIMES>
  names?: Names
}

type Working = { tunnel: Tunnel; address: string; delay: number }

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/** Returns how to stop, which leaves no tunnel running. */
export function keepLink({ services, port, id, say, show, times: changed, names = NAMES }: Hosted): () => void {
  const times = { ...TIMES, ...changed }
  const open = new Set<Tunnel>()
  let stopped = false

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
      say(`Trying ${service.name}…`)
      const found = await start(service)
      if (stopped) return null
      if (typeof found === 'string') {
        say(`${service.name} failed: ${found}`)
        continue
      }
      const quick = found.delay <= times.playable
      if (!quick) say(`${service.name} works, but slowly: ${inSeconds(found.delay)} there and back. Looking for a quicker one.`)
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
      say(`${slow.tunnel.service.name} stopped too.`)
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
        say(`${tunnel.service.name} ends its links after ${tunnel.service.minutes} minutes, so this one stops in about ${Math.max(1, Math.round((limit - age) / MINUTE))}.`
          + ' The match carries on, and a new link will be printed here to send.')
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
    let replaces = false
    while (!stopped) {
      let working = await find()
      const since = performance.now()
      while (working && !stopped) {
        const { tunnel, address, delay } = working
        show({ address, delay, service: tunnel.service, slow: delay > times.playable, replaces })
        replaces = true
        const next = await watch(working, since)
        if (stopped) return
        if (typeof next !== 'string') {
          working = next
          continue
        }
        say(`The link stopped working (${tunnel.service.name}: ${next}). The match carries on. Getting a new link…`)
        close(tunnel)
        working = null
        if (performance.now() - since >= times.lasted) wait = 0
      }
      if (stopped) return
      if (wait > 0) say(`Trying again in ${Math.round(wait / SECOND)} seconds. People on this network can still join.`)
      await sleep(wait)
      wait = Math.min(times.longestAgain, Math.max(times.again, wait * 2))
    }
  }
  // the match matters more than the link: never let a fault here end it
  run().catch((error: unknown) => say(`No more public links, as something here failed: ${String(error)}. The match carries on. To get one, stop and start again.`))

  return () => {
    stopped = true
    for (const tunnel of open) tunnel.close()
    open.clear()
  }
}

export const inSeconds = (ms: number): string => `${(ms / SECOND).toFixed(1)} seconds`

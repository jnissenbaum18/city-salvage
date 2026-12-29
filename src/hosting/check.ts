// Opens a public link the way a player's browser would, to know whether the game is behind it, and how far away.

import { Resolver, promises as system } from 'node:dns'
import { request as overHttp } from 'node:http'
import { request as overHttps } from 'node:https'
import { isIP, type LookupFunction } from 'node:net'
import { WebSocket } from 'ws'

const PINGS = 5
/** The check isn't a browser, so services with a page of caution let it past, as Pinggy's docs describe. */
const HEADERS = { 'user-agent': 'hero-army-factory-host/1', 'x-pinggy-no-screen': '1' }

/** `delay` is there and back, in milliseconds. */
export type Answer = { ok: true; delay: number } | { ok: false; why: string }

/** Ways to look names up. `at` asks the given servers directly. */
export type Names = {
  serversOf(zone: string): Promise<string[]>
  find(name: string): Promise<string[]>
  at(servers: string[], name: string): Promise<string[]>
}

export const NAMES: Names = {
  serversOf: (zone) => system.resolveNs(zone),
  find: (name) => system.resolve4(name),
  at: (servers, name) => new Promise((resolve, reject) => {
    const resolver = new Resolver({ timeout: 2000, tries: 2 })
    resolver.setServers(servers)
    resolver.resolve4(name, (error, found) => (error ? reject(error) : resolve(found)))
  }),
}

const NOT_ONLINE = "the address doesn't exist online yet"
const codeOf = (error: unknown): string => (error as NodeJS.ErrnoException | null)?.code ?? ''

/**
 * Where a name leads. A new address takes a moment to exist, and asking too early makes this computer and the public name
 * servers remember for minutes that it doesn't. So first ask the service's own name servers, which don't cache it.
 */
export async function addressOf(host: string, names: Names = NAMES): Promise<string | null> {
  if (isIP(host)) return host
  const parts = host.split('.')
  for (let from = 1; from < parts.length - 1; from++) {
    let servers: string[]
    try {
      servers = (await Promise.all((await names.serversOf(parts.slice(from).join('.'))).slice(0, 3).map((name) => names.find(name)))).flat()
    } catch {
      continue // no name servers of its own at this level
    }
    if (servers.length === 0) continue
    try {
      const found = (await names.at(servers, host))[0]
      if (found) return found
      break // it exists, and leads to a name kept elsewhere
    } catch (error) {
      if (codeOf(error) === 'ENOTFOUND') return null
      break // they can't be reached from here, or point elsewhere: ask the ordinary way
    }
  }
  try {
    return (await names.find(host))[0] ?? null
  } catch {
    return null
  }
}

/** Whether the game called `id` answers at `base`, both its page and the connection it plays over. */
export async function askGame(base: string, id: string, timeout: number, names: Names = NAMES): Promise<Answer> {
  const url = new URL(base)
  const ip = await addressOf(url.hostname, names)
  if (ip === null) return { ok: false, why: NOT_ONLINE }
  const lookup: LookupFunction = (_host, options, done) => {
    const family = isIP(ip) || 4
    if (options.all) done(null, [{ address: ip, family }])
    else done(null, ip, family)
  }
  const page = await fetchPage(new URL('/hosting', url), lookup, timeout)
  if ('why' in page) return { ok: false, why: page.why }
  if (page.status !== 200 || page.body.trim() !== id) return { ok: false, why: `it shows something that isn't the game (${page.status})` }
  return pingGame(new URL('/play', url.href.replace(/^http/, 'ws')), lookup, timeout)
}

function fetchPage(url: URL, lookup: LookupFunction, timeout: number): Promise<{ status: number; body: string } | { why: string }> {
  return new Promise((resolve) => {
    const failed = (error: Error): void => resolve({ why: `nothing answers there (${codeOf(error) || error.message})` })
    const ask = (url.protocol === 'https:' ? overHttps : overHttp)(url, { headers: HEADERS, lookup, agent: false, signal: AbortSignal.timeout(timeout) }, (response) => {
      let body = ''
      response.setEncoding('utf8')
      response.on('data', (more: string) => {
        body += more
        if (body.length > 10_000) response.destroy(new Error('too long'))
      })
      response.on('end', () => resolve({ status: response.statusCode ?? 0, body }))
      response.on('error', () => resolve({ status: response.statusCode ?? 0, body: '' }))
    })
    ask.on('error', failed)
    ask.end()
  })
}

/** The middle of a few pings, fewer if they're slow, over the connection the game plays over. Joins nothing. */
function pingGame(url: URL, lookup: LookupFunction, timeout: number): Promise<Answer> {
  return new Promise((resolve) => {
    const socket = new WebSocket(url, { headers: HEADERS, lookup, handshakeTimeout: timeout })
    const enough = performance.now() + timeout / 3
    const took: number[] = []
    let sent = 0
    const finish = (answer: Answer): void => {
      clearTimeout(late)
      socket.terminate()
      resolve(answer)
    }
    const failed = (): void => finish({ ok: false, why: "the page loads, but the connection the game plays over doesn't get through" })
    const late = setTimeout(failed, timeout)
    const ping = (): void => {
      sent = performance.now()
      socket.ping()
    }
    socket.on('open', ping)
    socket.on('pong', () => {
      took.push(performance.now() - sent)
      if (took.length < PINGS && performance.now() < enough) ping()
      else finish({ ok: true, delay: took.sort((a, b) => a - b)[took.length >> 1]! })
    })
    socket.on('error', failed)
    socket.on('close', failed)
  })
}

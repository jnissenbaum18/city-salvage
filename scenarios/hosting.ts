// npm run host with stand-ins for the services. Nothing here leaves this computer, and SERVICES is only ever read.

import { spawnSync } from 'node:child_process'
import { createServer, type AddressInfo } from 'node:net'
import { fileURLToPath } from 'node:url'
import { WebSocket } from 'ws'
import type { ToClient, ToServer } from '../src/protocol.ts'
import { createState, receive } from '../src/client/state.ts'
import { addressOf, type Names } from '../tools/host/check.ts'
import { host, type Host } from '../tools/host/hosting.ts'
import type { TIMES } from '../tools/host/link.ts'
import { SERVICES, type Service } from '../tools/host/services.ts'
import { plain } from '../tools/host/tunnel.ts'
import { check, same, type Scenarios } from './harness.ts'
import type { Behaviour } from './stand-ins/tunnel.ts'

const STAND_IN = fileURLToPath(new URL('./stand-ins/tunnel.ts', import.meta.url))
const QUICK: Partial<typeof TIMES> = {
  toPrint: 1500, toWork: 600, betweenTries: 100, toAnswer: 2000, playable: 250, betweenChecks: 100, lasted: 0, again: 100, longestAgain: 200,
}
const LONGEST_WAIT = 20_000

const standIn = (name: string, behaviour: Behaviour, more: Partial<Service> = {}): Service => ({
  name, program: process.execPath, args: (port) => [STAND_IN, String(port), JSON.stringify(behaviour)],
  address: /http:\/\/127\.0\.0\.1:\d+(?!\d)/g, minutes: null, note: null, missing: '', ...more,
})

const freePort = (): Promise<number> => new Promise((resolve) => {
  const server = createServer().listen(0, '127.0.0.1', () => {
    const { port } = server.address() as AddressInfo
    server.close(() => resolve(port))
  })
})

async function until(what: string, ready: () => boolean): Promise<void> {
  const from = performance.now()
  while (!ready()) {
    if (performance.now() - from > LONGEST_WAIT) throw new Error(`Never happened: ${what}`)
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
}

type Run = { said: string[]; all(): string; links(): string[]; waysBack(): string[]; port: number; hosting: Host }

/** Hosts for as long as `play` takes, and always stops it. */
async function hosted(services: Service[], play: (run: Run) => Promise<void>, times: Partial<typeof TIMES> = {}): Promise<void> {
  const said: string[] = []
  const port = await freePort()
  let over = false
  const hosting = await host({
    services, port, room: 'home', listen: '127.0.0.1', times: { ...QUICK, ...times },
    say: (text) => { said.push(text) },
    over: () => { over = true },
  })
  const all = (): string => said.join('\n')
  const find = (pattern: RegExp) => (): string[] => [...all().matchAll(pattern)].map(([, link]) => link!)
  try {
    await play({ said, all, port, hosting, links: find(/against you: {2}(http:\/\/127\S+)/g), waysBack: find(/\(red\): {2}(\S+)/g) })
  } catch (error) {
    throw new Error(`${(error as Error).message}. It said:\n${all()}`)
  } finally {
    hosting.stop()
    await until('the server stopped', () => over)
  }
}

/** A browser that followed a link, as far as the server can tell. */
function follow(link: string, token: string) {
  const { origin, searchParams } = new URL(link)
  const state = createState()
  const socket = new WebSocket(`${origin.replace('http', 'ws')}/play`)
  let closed = false
  const say = (message: ToServer): void => socket.send(JSON.stringify(message))
  const back = searchParams.get('back')
  socket.on('open', () => say({ type: 'join', room: searchParams.get('room')!, token, name: 'Red', team: searchParams.get('team') === 'red' ? 1 : 0, ...(back && { back }) }))
  socket.on('message', (data) => receive(state, JSON.parse(String(data)) as ToClient))
  socket.on('close', () => { closed = true })
  socket.on('error', () => {})
  return { state, say, leave: () => socket.terminate(), get closed() { return closed } }
}

const answers = async (link: string): Promise<boolean> => {
  try {
    await fetch(link, { signal: AbortSignal.timeout(2000) })
    return true
  } catch {
    return false
  }
}

export const hosting: Scenarios = {
  'a link is shown once the game has answered through it, past a page of caution': () =>
    hosted([standIn('Careful', { caution: true }, { note: 'Press its button.' })], async ({ all, links }) => {
      await until('a link', () => links().length === 1)
      check('warned before the link', all().indexOf('Anyone who has it can join') < all().indexOf('This link works') && all().indexOf('(IP)') < all().indexOf('This link works'))
      check('its note', all().includes('Press its button.'))
      check('it leads somewhere', await answers(links()[0]!))
    }),

  'a service that fails in any way is named with why, and the next is tried': () =>
    hosted([
      standIn('Missing', {}, { program: 'no-such-program-here', missing: 'get it somewhere' }),
      standIn('Quitter', { quits: 'Permission denied.' }),
      standIn('Mute', { silent: true }),
      standIn('Dead', { dead: true }),
      standIn('Pages only', { noPlay: true }),
      standIn('Good', {}),
    ], async ({ all, links }) => {
      await until('a link', () => links().length === 1)
      for (const why of [
        "Missing failed: no-such-program-here isn't on this computer: get it somewhere", 'Quitter failed: it stopped. The last it said: Permission denied.',
        'Mute failed: no link after', 'Dead failed: http://', 'nothing answers there', "Pages only failed: http://", "the connection the game plays over doesn't get through",
      ]) check(why, all().includes(why))
      check('from Good', all().includes('(Good, '))
    }),

  "a page that isn't the game is never shown as a link": () =>
    hosted([{ ...standIn('Stranger', {}), args: () => ['-e', `require('http').createServer((q, r) => r.end('Hello')).listen(0, '127.0.0.1', function () { console.log('http://127.0.0.1:' + this.address().port) })`] }], async ({ all, links }) => {
      await until('it failed', () => all().includes("it shows something that isn't the game (200)"))
      await until('it tries again', () => all().split('Trying Stranger').length > 2)
      same('links', links(), [])
    }),

  'a slow link gives way to a quicker one, and is used if there is none': async () => {
    await hosted([standIn('Slow', { slow: 200 }), standIn('Quick', {})], async ({ all, links }) => {
      await until('a link', () => links().length === 1)
      check('from Quick', all().includes('Slow works, but slowly') && all().includes('(Quick, '))
    })
    await hosted([standIn('Slower', { slow: 250 }), standIn('Slow', { slow: 150 }), standIn('Quitter', { quits: 'No.' })], async ({ all, links }) => {
      await until('a link', () => links().length === 1)
      check('from Slow, and says so', all().includes('(Slow, ') && all().includes('slow enough to spoil a match'))
    })
  },

  'a match outlives its link, and only the way back sent to a player gives them their place': () =>
    hosted([standIn('Hourly', { lasts: 6000 }, { minutes: 0.1 })], async ({ port, links, waysBack, all }) => {
      const blue = follow(`http://127.0.0.1:${port}/?room=home&team=blue`, 'blue')
      await until('Blue in', () => blue.state.you !== null)
      await until('a link', () => links().length === 1)
      const red = follow(links()[0]!, 'red')
      await until('Red in', () => red.state.you !== null)
      blue.say({ type: 'start' })
      await until('playing', () => red.state.view !== null && blue.state.view !== null)
      const { champion } = red.state.view!.you
      await until('Red cut off', () => red.closed)
      const tick = blue.state.view!.tick
      await until('a new link', () => links().length === 2 && waysBack().length === 1)
      check('said beforehand', all().includes('Hourly ends its links after'))
      check('a new link says so', all().includes('NEW LINK'))
      check('the match went on', blue.state.view!.tick > tick && !blue.closed)
      const stranger = follow(links()[1]!, 'stranger')
      const back = follow(waysBack()[0]!, 'red at a new address')
      await until('Red back', () => back.state.view !== null)
      await until('the stranger in', () => stranger.state.lobby !== null)
      same('Champion', back.state.view!.you.champion, champion)
      same('the stranger', stranger.state.view, null)
      for (const one of [blue, back, stranger]) one.leave()
    }, { warning: 3000 }),

  'a link that goes dead while its program runs on is replaced too': () =>
    hosted([standIn('Zombie', { dies: 1200 })], async ({ links, all }) => {
      await until('two links', () => links().length === 2)
      check('says why', all().includes('The link stopped working (Zombie: nothing answers there'))
    }),

  'stopping leaves no server and no tunnel, even one that started another program': async () => {
    let left: string[] = []
    await hosted([standIn('Passer-on', { passesOn: true })], async ({ links, port }) => {
      await until('a link', () => links().length === 1)
      left = [links()[0]!, `http://127.0.0.1:${port}/`]
      same('while hosting', [await answers(left[0]!), await answers(left[1]!)], [true, true])
    })
    // Windows only: elsewhere no service here starts a second program
    if (process.platform !== 'win32') left.shift()
    for (const link of left) same(link, await answers(link), false)
  },

  "a new address is asked of the service's own name servers, so nobody remembers it as missing": async () => {
    const asked: string[] = []
    let exists = false
    const missing = (): never => { throw Object.assign(new Error('no'), { code: 'ENOTFOUND' }) }
    const names: Names = {
      serversOf: async (zone) => (zone === 'tunnels.test' ? ['ns.tunnels.test'] : missing()),
      find: async (name) => { asked.push(name); return ['10.0.0.1'] },
      at: async (servers, name) => { same('asked', [servers, name], [['10.0.0.1'], 'abc.free.tunnels.test']); return exists ? ['10.0.0.2'] : missing() },
    }
    same('too early', await addressOf('abc.free.tunnels.test', names), null)
    exists = true
    same('found', await addressOf('abc.free.tunnels.test', names), '10.0.0.2')
    same('only the name server was looked up the ordinary way', [...new Set(asked)], ['ns.tunnels.test'])
    const cut = { ...names, at: async () => { throw Object.assign(new Error('no'), { code: 'ETIMEOUT' }) } }
    same('if they are out of reach', await addressOf('abc.free.tunnels.test', cut), '10.0.0.1')
    same('if it leads to a name kept elsewhere', await addressOf('abc.free.tunnels.test', { ...names, at: async () => [] }), '10.0.0.1')
  },

  "links are told apart from the rest of what each service's program prints": () => {
    const printed: Record<string, [string, string[]]> = {
      Pinggy: [
        'You can visit https://dashboard.pinggy.io or https://pinggy.io.\nhttp://ab-1.a.free.pinggy.link\nhttps://ab-1.a.free.pinggy.link\nhttps://ab-1.run.pinggy-free.link\n',
        ['https://ab-1.a.free.pinggy.link', 'https://ab-1.run.pinggy-free.link'],
      ],
      'localhost.run': ['See https://localhost.run/docs/ and https://admin.localhost.run/\nab12.lhr.life tunneled with tls termination, https://ab12.lhr.life.\n', ['https://ab12.lhr.life']],
      Cloudflare: ['Error: Post "https://api.trycloudflare.com/tunnel"\n|  https://some-four-word-name.trycloudflare.com  |', ['https://some-four-word-name.trycloudflare.com']],
    }
    for (const service of SERVICES) {
      const [text, links] = printed[service.name]!
      same(service.name, text.match(service.address), links)
    }
  },

  'a name or a program can put nothing odd in the terminal': () => {
    same('plain', plain('\x1b[2J\x1b]0;title\x07James\n\x1b[31mred\u202e'), 'James red')
  },

  'ssh is told never to stop at a question': () => {
    for (const { program, args, env } of SERVICES.filter((service) => service.program === 'ssh')) {
      check(`${program}: an unknown computer`, args(1).includes('StrictHostKeyChecking=accept-new'))
      check('a password', env?.['SSH_ASKPASS_REQUIRE'] === 'force' && spawnSync(env['SSH_ASKPASS']!).error !== undefined)
    }
  },
}

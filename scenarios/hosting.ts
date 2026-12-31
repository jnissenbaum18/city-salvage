// Sharing a lobby for real: the web server, its two ways in, and links kept going, with stand-ins for the services.
// Nothing here leaves this computer, and SERVICES is only ever read.

import { RECORDED } from '../src/client/heard.ts'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { WebSocket } from 'ws'
import { linkTo, newsOf } from '../src/client/sharing.ts'
import { createState, receive } from '../src/client/state.ts'
import { addressOf, type Names } from '../src/hosting/check.ts'
import type { TIMES } from '../src/hosting/link.ts'
import { SERVICES, type Service } from '../src/hosting/services.ts'
import { plain } from '../src/hosting/tunnel.ts'
import type { ToClient, ToServer } from '../src/protocol.ts'
import { startWeb } from '../src/server/web.ts'
import type { Sharing } from '../src/sharing-state.ts'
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

async function until(what: string, ready: () => boolean): Promise<void> {
  const from = performance.now()
  while (!ready()) {
    if (performance.now() - from > LONGEST_WAIT) throw new Error(`Never happened: ${what}`)
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
}

/** A browser, as far as the server can tell. `headers` can lie, as a program that isn't a browser may. */
function browser(at: string, { room = 'home', team = 0, token = 'someone', back, headers }: { room?: string; team?: 0 | 1; token?: string; back?: string | undefined; headers?: Record<string, string> } = {}) {
  const { origin } = new URL(at)
  const state = createState()
  const seen: Sharing[] = []
  const socket = new WebSocket(`${origin.replace('http', 'ws')}/play`, { origin: headers?.['origin'] ?? origin, ...(headers?.['host'] && { headers: { host: headers['host'] } }) })
  let closed = false
  const say = (message: ToServer): void => socket.send(JSON.stringify(message))
  socket.on('open', () => say({ type: 'join', room, token, name: token, team, ...(back && { back }) }))
  socket.on('message', (data) => {
    const message = JSON.parse(String(data)) as ToClient
    receive(state, message)
    if (message.type === 'sharing') seen.push(message.sharing)
  })
  socket.on('close', () => { closed = true })
  socket.on('error', () => {})
  return { state, seen, say, leave: () => socket.terminate(), get closed() { return closed } }
}

type Shared = {
  main: string
  home: ReturnType<typeof browser>
  /** Every link shown at home, in order. */
  links(): string[]
  /** All that home was told, for looking up what was said along the way. */
  told(): string
}

/** Runs the game with someone at home in the lobby, for as long as `play` takes, and always stops it. */
async function hosted(services: Service[], play: (it: Shared) => Promise<void>, times: Partial<typeof TIMES> = {}): Promise<void> {
  const web = await startWeb({ port: 0, host: '127.0.0.1', services, times: { ...QUICK, ...times } })
  const main = `http://localhost:${web.port}`
  const home = browser(main, { token: 'Blue' })
  const told = (): string => home.seen.map((one) => `${one.status}: ${one.says} ${one.failures.join(' | ')}`).join('\n')
  try {
    await until('home is in', () => home.state.sharing !== null)
    await play({ main, home, told, links: () => [...new Set(home.seen.flatMap(({ link }) => link?.address ?? []))] })
  } catch (error) {
    throw new Error(`${(error as Error).message}. Home was told:\n${told()}`)
  } finally {
    home.leave()
    web.close()
  }
}

const statusOf = async (link: string): Promise<number | null> => {
  try {
    return (await fetch(link, { signal: AbortSignal.timeout(2000) })).status
  } catch {
    return null
  }
}

export const hosting: Scenarios = {
  'a link is shown once the game has answered through it, past a page of caution': () =>
    hosted([standIn('Careful', { caution: true }, { note: 'Press its button.' })], async ({ home, links }) => {
      home.say({ type: 'share', on: true })
      await until('a link', () => links().length === 1)
      same('its note', home.state.sharing?.link?.note, 'Press its button.')
      check('it leads somewhere', await statusOf(links()[0]!) !== null)
    }),

  'a service that fails in any way is named with why, and the next is tried': () =>
    hosted([
      standIn('Missing', {}, { program: 'no-such-program-here', missing: 'get it somewhere' }),
      standIn('Quitter', { quits: 'Permission denied.' }),
      standIn('Mute', { silent: true }),
      standIn('Dead', { dead: true }),
      standIn('Pages only', { noPlay: true }),
      standIn('Good', {}),
    ], async ({ home, links, told }) => {
      home.say({ type: 'share', on: true })
      await until('a link', () => links().length === 1)
      for (const why of [
        "Missing: no-such-program-here isn't on this computer: get it somewhere", 'Quitter: it stopped. The last it said: Permission denied.',
        'Mute: no link after', 'Dead: http://', 'nothing answers there', 'Pages only: http://', "the connection the game plays over doesn't get through",
      ]) check(why, told().includes(why))
      same('from', home.state.sharing?.link?.service, 'Good')
    }),

  "a page that isn't the game is never shown as a link, and with nothing else it gives up until asked again": () =>
    hosted([{ ...standIn('Stranger', {}), args: () => ['-e', `require('http').createServer((q, r) => r.end('Hello')).listen(0, '127.0.0.1', function () { console.log('http://127.0.0.1:' + this.address().port) })`] }], async ({ home, links, told }) => {
      home.say({ type: 'share', on: true })
      await until('it gave up', () => home.state.sharing?.status === 'failed')
      check('why', told().includes("it shows something that isn't the game (200)"))
      home.say({ type: 'share', on: true })
      await until('it tries again', () => home.state.sharing?.status === 'looking')
      same('links', links(), [])
    }),

  'a slow link gives way to a quicker one, and is used if there is none': async () => {
    await hosted([standIn('Slow', { slow: 200 }), standIn('Quick', {})], async ({ home, links, told }) => {
      home.say({ type: 'share', on: true })
      await until('a link', () => links().length === 1)
      check('from Quick', told().includes('Slow works, but slowly') && home.state.sharing?.link?.service === 'Quick')
    })
    await hosted([standIn('Slower', { slow: 250 }), standIn('Slow', { slow: 150 }), standIn('Quitter', { quits: 'No.' })], async ({ home, links }) => {
      home.say({ type: 'share', on: true })
      await until('a link', () => links().length === 1)
      same('from Slow, and says so', [home.state.sharing?.link?.service, home.state.sharing?.link?.slow], ['Slow', true])
    })
  },

  'through the public link, nothing meant for the host works, whatever the visitor claims to be': () =>
    hosted([standIn('Good', {})], async ({ main, home, links }) => {
      home.say({ type: 'share', on: true })
      await until('a link', () => links().length === 1)
      const link = links()[0]!
      const localhost = new URL(main).host
      const guest = browser(link, { token: 'Guest', team: 1, headers: { host: localhost, origin: main } })
      await until('the guest in', () => guest.state.lobby !== null)
      const before = JSON.stringify(guest.state.lobby)
      const hostOnly: ToServer[] = [
        { type: 'share', on: false }, { type: 'share', on: true }, { type: 'setSeat', team: 0, seat: 3, kind: 'ai' }, { type: 'setTest', test: 'dash' },
        { type: 'setDifficulty', difficulty: 'hard' }, { type: 'setMapKind', mapKind: 'open' }, { type: 'setRoles', roles: true }, { type: 'setLean', team: 0, seat: 1, lean: 'army' },
        { type: 'setSeatHero', team: 0, seat: 1, hero: 'champion' }, { type: 'start' }, { type: 'end' },
      ]
      for (const message of hostOnly) guest.say(message)
      guest.say({ type: 'name', name: 'Guest, still' })
      await until('all were heard', () => guest.state.lobby?.members.some((member) => member.name === 'Guest, still') === true)
      same('the lobby', JSON.stringify(guest.state.lobby).replace('Guest, still', 'Guest'), before)
      same('still shared, by the same link', [home.state.sharing?.status, links().length], ['on', 1])
      same('told nothing', guest.seen, [])
      const elsewhere = browser(link, { room: 'mine', headers: { host: localhost, origin: main } })
      await until('turned away', () => elsewhere.closed)
      same('no room', elsewhere.state.lobby, null)
      for (const path of ['/both', '/running', '/client.js.map', '//', '/../package.json']) same(path, await statusOf(link + path), 404)
      for (const name of RECORDED) same(`hears ${name}`, await statusOf(`${link}/sounds/${name}.mp3`), 200)
      guest.leave()
    }),

  'another website open on this computer can not share the game': () =>
    hosted([standIn('Good', {})], async ({ main, home }) => {
      const evil = browser(main, { token: 'Evil', headers: { origin: 'https://evil.test' } })
      await until('it is in', () => evil.state.lobby !== null)
      evil.say({ type: 'share', on: true })
      await until('it is told no', () => evil.state.notice !== null)
      same('not shared', [home.state.sharing?.status, evil.seen.length], ['off', 0])
      const page = await fetch(main)
      check('nor show it inside itself', page.headers.get('content-security-policy')?.includes("frame-ancestors 'self'") === true)
      evil.leave()
    }),

  'a match outlives its link, and only the way back sent to a player gives them their place': () =>
    hosted([standIn('Hourly', { lasts: 6000 }, { minutes: 0.1 })], async ({ home, links }) => {
      home.say({ type: 'share', on: true })
      await until('a link', () => links().length === 1)
      const red = browser(links()[0]!, { token: 'Red', team: 1 })
      await until('Red in', () => red.state.lobby !== null)
      home.say({ type: 'start' })
      await until('playing', () => red.state.view !== null && home.state.view !== null)
      const { champion } = red.state.view!.you
      await until('told it will end', () => home.state.sharing?.ending === true)
      await until('Red cut off', () => red.closed)
      const { tick } = home.state.view!
      await until('a new link', () => links().length === 2 && home.state.sharing!.cutOff.length === 1)
      check('news of it', newsOf(home.state.sharing!)?.startsWith('new') === true)
      check('the match went on', home.state.view!.tick > tick && !home.closed)
      // as the browser would: from the link itself
      const link = new URL(linkTo(links()[1]!, 'home', 1, home.state.sharing!.cutOff[0]!.code))
      const stranger = browser(link.origin, { token: 'stranger', team: 1 })
      const back = browser(link.origin, { room: link.searchParams.get('room')!, token: 'Red, at a new address', team: 1, back: link.searchParams.get('back')! })
      await until('Red back', () => back.state.view !== null)
      await until('the stranger in', () => stranger.state.lobby !== null)
      same('Champion', back.state.view!.you.champion, champion)
      same('the stranger', stranger.state.view, null)
      for (const one of [back, stranger]) one.leave()
    }, { warning: 3000 }),

  'a link that goes dead while its program runs on is replaced too': () =>
    hosted([standIn('Zombie', { dies: 1200 })], async ({ home, links, told }) => {
      home.say({ type: 'share', on: true })
      await until('two links', () => links().length === 2)
      check('says why', told().includes('Zombie: nothing answers there'))
    }),

  'stopping sharing tells people outside, and leaves no tunnel, while the game goes on': () =>
    hosted([standIn('Good', {})], async ({ main, home, links }) => {
      home.say({ type: 'share', on: true })
      await until('a link', () => links().length === 1)
      const guest = browser(links()[0]!, { token: 'Guest', team: 1 })
      await until('the guest in', () => guest.state.lobby !== null)
      home.say({ type: 'share', on: false })
      await until('the guest out', () => guest.closed)
      check('told why', guest.state.refused?.includes('stopped sharing') === true)
      await new Promise((resolve) => setTimeout(resolve, 1000))
      same('the link', await statusOf(links()[0]!), null)
      same('the game', await statusOf(`${main}/running`), 200)
    }),

  'when the server closes, so does every tunnel, even one that started another program': async () => {
    let left: string[] = []
    await hosted([standIn('Passer-on', { passesOn: true })], async ({ main, home, links }) => {
      home.say({ type: 'share', on: true })
      await until('a link', () => links().length === 1)
      left = [links()[0]!, `${main}/running`]
      for (const link of left) check('while it runs', await statusOf(link) !== null)
    })
    // Windows only: elsewhere no service here starts a second program
    if (process.platform !== 'win32') left.shift()
    for (const link of left) same(link, await statusOf(link), null)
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

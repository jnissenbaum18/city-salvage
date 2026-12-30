// Inviting friends: who may, what they're told, and what someone from outside can reach. With a pretend link.

import { newsOf } from '../src/client/sharing.ts'
import { AWAY_GRACE } from '../src/server/server.ts'
import { isHome } from '../src/server/web.ts'
import type { LinkNews, OpenLink } from '../src/sharing-state.ts'
import { TICKS_PER_SECOND } from '../src/sim/basics.ts'
import { check, same, startServer, type Scenarios } from './harness.ts'

const HOME = { from: 'home' } as const
const OUTSIDE = { from: 'outside' } as const
const ADDRESS = 'https://first.example.test'

function play() {
  const links: { tell(news: LinkNews): void; stopped: boolean; hurried: boolean }[] = []
  const openLink: OpenLink = (tell) => {
    const link = { tell, stopped: false, hurried: false }
    links.push(link)
    return { stop: () => { link.stopped = true }, hurry: () => { link.hurried = true } }
  }
  const game = startServer(undefined, openLink)
  const works = (address = ADDRESS): void => links.at(-1)!.tell({ type: 'link', link: { address, service: 'Test', note: null, slow: false } })
  const home = game.connect('Blue', 0, 'room', 'blue', HOME)
  return {
    ...game, links, works, home,
    share: (): void => { home.say({ type: 'share', on: true }); works() },
    outside: (name: string, token = name, back?: string, room = 'room') => game.connect(name, 1, room, token, { ...OUTSIDE, ...(back && { back }) }),
  }
}

/** A match with Red from outside, whose link has stopped and been replaced. */
function cutOff() {
  const it = play()
  it.share()
  const red = it.outside('Red')
  it.home.say({ type: 'start' })
  const { champion } = red.view.you
  it.links[0]!.tell({ type: 'lost', service: 'Test', why: 'time' })
  red.leave()
  it.works('https://second.example.test')
  return { ...it, champion, code: (): string => it.home.state.sharing!.cutOff[0]!.code }
}

export const sharing: Scenarios = {
  'nothing is opened to the internet until someone at home asks': () => {
    const it = play()
    it.home.say({ type: 'start' })
    it.run(5)
    same('links', it.links.length, 0)
    same('told so', it.home.state.sharing?.status, 'off')
    it.home.say({ type: 'share', on: true })
    same('after', it.links.length, 1)
    same('looking', it.home.state.sharing?.status, 'looking')
  },

  'dev mode works for everyone in a shared match, however they came in': () => {
    const it = play()
    it.share()
    const guest = it.outside('Guest')
    it.home.say({ type: 'start' })
    guest.say({ type: 'dev', act: { type: 'numbers', to: [{ path: 'BODIES.grunt.health', value: 500 }] } })
    it.update()
    for (const them of [it.home, guest]) same('both see it', [them.state.dev?.last?.by, them.state.dev?.numbers], ['Guest', { 'BODIES.grunt.health': 500 }])
  },

  'someone from outside, or on the network, can neither start nor stop sharing, even as host': () => {
    const it = play()
    const other = it.connect('Network', 0)
    other.say({ type: 'share', on: true })
    same('nothing opened', it.links.length, 0)
    it.share()
    const guest = it.outside('Guest')
    it.home.leave()
    other.leave()
    it.run(AWAY_GRACE + 1)
    same('the guest is host', guest.state.lobby?.host, guest.state.you)
    for (const on of [true, false]) guest.say({ type: 'share', on })
    same('one link', [it.links.length, it.links[0]!.stopped, it.links[0]!.hurried], [1, false, false])
    check('told why', guest.state.notice?.includes('Only someone at the computer') === true)
  },

  'someone from outside enters only the room being shared, and never makes one': () => {
    const it = play()
    it.connect('Other', 0, 'private')
    const tries = ['room', 'private', 'nowhere'].map((room) => it.outside('Early', 'early', undefined, room))
    it.share()
    tries.push(...['private', 'nowhere'].map((room) => it.outside('Guest', 'guest', undefined, room)))
    for (const one of tries) check('refused and closed', one.closed && one.state.refused !== null && one.messages.length === 1)
    same('the same answer whether the room is there or not', new Set(tries.map((one) => one.state.refused)).size, 1)
    same('no room was made', it.connect('First', 0, 'nowhere').state.lobby?.members.length, 1)
    check('the shared room is open', it.outside('Guest').state.lobby !== null)
  },

  'the public address and the ways back are told only at home': () => {
    const it = cutOff()
    const others = [it.outside('Stranger'), it.connect('Network', 1)]
    const code = it.code()
    for (const other of others) {
      check('not the message', !other.messages.some((message) => message.type === 'sharing'))
      check('nor anything in another', !other.wire.some((text) => text.includes(code) || text.includes('example.test')))
    }
    check('home is told', it.home.wire.some((text) => text.includes(code) && text.includes('second.example.test')))
  },

  'only a page of ours on this computer is home': () => {
    const at = 'localhost:8080'
    same('localhost', isHome('127.0.0.1', at, `http://${at}`), true)
    same('by number', isHome('::ffff:127.0.0.1', '127.0.0.1:8080', 'http://127.0.0.1:8080'), true)
    const others: Record<string, Parameters<typeof isHome>> = {
      'the network': ['192.168.1.5', at, `http://${at}`],
      'another website open here': ['127.0.0.1', at, 'https://evil.test'],
      'another program here': ['127.0.0.1', at, 'http://localhost:3000'],
      'a name pointed at this computer': ['127.0.0.1', 'evil.test:8080', 'http://evil.test:8080'],
      'a name that starts the same': ['127.0.0.1', 'localhost.evil.test', 'http://localhost.evil.test'],
      'a tunnel': ['127.0.0.1', 'abc.pinggy.link', 'https://abc.pinggy.link'],
      'no Origin': ['127.0.0.1', at, undefined],
      'an Origin of nowhere': ['127.0.0.1', at, 'null'],
    }
    for (const [who, asked] of Object.entries(others)) same(who, isHome(...asked), false)
  },

  'two tabs, two presses, a reload or Play again never make a second link, and all show the first': () => {
    const it = play()
    it.share()
    it.home.say({ type: 'share', on: true })
    const second = it.connect('Tab', 0, 'room', 'tab', HOME)
    second.say({ type: 'share', on: true })
    it.home.leave()
    const reloaded = it.connect('Blue', 0, 'room', 'blue', HOME)
    reloaded.say({ type: 'start' })
    it.worlds[0]!.winner = 0
    it.update()
    reloaded.say({ type: 'start' })
    same('a second match', it.worlds.length, 2)
    same('links', [it.links.length, it.links[0]!.stopped], [1, false])
    for (const tab of [second, reloaded]) same('shown', tab.state.sharing?.link?.address, ADDRESS)
  },

  'another lobby here can not be shared at the same time, or stop the first': () => {
    const it = play()
    it.share()
    const other = it.connect('Other', 0, 'other', 'other', HOME)
    same('not told the address', other.state.sharing?.link, null)
    other.say({ type: 'share', on: true })
    check('told why', other.state.notice?.includes('Another lobby') === true)
    other.say({ type: 'share', on: false })
    same('links', [it.links.length, it.links[0]!.stopped], [1, false])
  },

  'stopping ends the link, sends people from outside away, and leaves the match running': () => {
    const it = play()
    it.share()
    const red = it.outside('Red')
    it.home.say({ type: 'start' })
    it.home.say({ type: 'share', on: false })
    check('stopped', it.links[0]!.stopped && it.home.state.sharing?.status === 'off')
    check('sent away', red.closed && red.state.refused?.includes('stopped sharing') === true)
    it.update()
    same('Red is away', it.home.view.players[1]?.connected, false)
    check('and shut out', it.outside('Red').state.refused !== null)
    red.say({ type: 'order', order: { type: 'stop' } })
    // shared again, they get their place back like anyone cut off
    it.home.say({ type: 'share', on: true })
    it.works('https://third.example.test')
    same('a way back', it.home.state.sharing?.cutOff.map((way) => way.name), ['Red'])
  },

  'sharing ends with its room': () => {
    const it = play()
    it.share()
    it.home.leave()
    it.run(AWAY_GRACE + 1)
    check('stopped', it.links[0]!.stopped)
    check('shut', it.outside('Late').state.refused !== null)
  },

  'when no service works it says so, and trying again starts over': () => {
    const it = play()
    it.home.say({ type: 'share', on: true })
    it.links[0]!.tell({ type: 'failed', service: 'Test', why: 'no luck' })
    it.links[0]!.tell({ type: 'gaveUp' })
    const { status, failures } = it.home.state.sharing!
    same('failed', [status, failures], ['failed', ['Test: no luck']])
    check('nothing left open', it.links[0]!.stopped)
    it.share()
    same('again', [it.links.length, it.home.state.sharing?.status, it.home.state.sharing?.failures], [2, 'on', []])
    it.links[0]!.tell({ type: 'gaveUp' })
    same('the first has no more say', it.home.state.sharing?.status, 'on')
  },

  'asking during the wait for another try cuts it short': () => {
    const it = play()
    it.share()
    it.links[0]!.tell({ type: 'lost', service: 'Test', why: 'time' })
    it.links[0]!.tell({ type: 'waiting', seconds: 30 })
    it.home.say({ type: 'share', on: true })
    same('hurried', [it.links.length, it.links[0]!.hurried], [1, true])
  },

  'a match outlives its link, and a way back gives someone cut off their own Champion': () => {
    const it = cutOff()
    same('one, for Red', it.home.state.sharing!.cutOff.map(({ name, team }) => [name, team]), [['Red', 1]])
    check('the host is told', newsOf(it.home.state.sharing!)?.startsWith('new') === true)
    const code = it.code()
    const back = it.outside('Red', 'new address', code)
    same('Champion', back.view.you.champion, it.champion)
    same('nobody left to help', it.home.state.sharing!.cutOff, [])
    // from now on that browser is known as Red
    back.leave()
    same('again', it.outside('Red', 'new address', code).view.you.champion, it.champion)
  },

  "a Team's link, or a made-up way back, gives nobody someone else's seat": () => {
    const it = cutOff()
    same('the link', it.outside('Red', 'stranger').state.view, null)
    same('a guess', it.outside('Red', 'guesser', 'guess').state.view, null)
  },

  'a way back works once, and not after its person is back': () => {
    const it = cutOff()
    const used = it.code()
    it.outside('Red', 'first', used).leave()
    same('used', it.outside('X', 'second', used).state.view, null)
    it.links[0]!.tell({ type: 'lost', service: 'Test', why: 'time' })
    it.works('https://third.example.test')
    const late = it.code()
    check('a new one', late !== used)
    it.update()
    same('it stays the same while it waits', it.code(), late)
    const red = it.outside('Red', 'first')
    same('already back', it.outside('X', 'third', late).state.view, null)
    same('and not thrown out', red.closed, false)
  },

  "someone who dropped out while the link still works isn't cut off: the same link brings them back": () => {
    const it = play()
    it.share()
    const red = it.outside('Red')
    it.home.say({ type: 'start' })
    red.leave()
    same('no ways back', it.home.state.sharing?.cutOff, [])
    same('no news', newsOf(it.home.state.sharing!), null)
    same('back', it.outside('Red').view.you.team, 1)
  },

  'someone playing who opens a way back meant for another keeps their own seat': () => {
    const it = play()
    it.share()
    const [red, green] = [it.outside('Red'), it.outside('Green')]
    it.home.say({ type: 'start' })
    const { champion } = green.view.you
    for (const one of [red, green]) one.leave()
    it.works('https://second.example.test')
    const forRed = it.home.state.sharing!.cutOff.find((way) => way.name === 'Red')!.code
    same('Green', it.outside('Green', 'Green', forRed).view.you.champion, champion)
    check('Red can still use it', it.outside('Red', 'elsewhere', forRed).view.you.champion !== champion)
  },

  'the match runs on while a link is replaced': () => {
    const it = cutOff()
    const { tick } = it.home.view
    it.run(2 * TICKS_PER_SECOND)
    check('running', it.home.view.tick >= tick + 2 * TICKS_PER_SECOND - 5)
  },
}

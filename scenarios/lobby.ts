import { AWAY_GRACE } from '../src/server/server.ts'
import { TICKS_PER_SECOND } from '../src/sim/basics.ts'
import { check, same, startServer, type Scenarios } from './harness.ts'

export const lobby: Scenarios = {
  'the first person in is the host': () => {
    const game = startServer()
    const [a, b] = [game.connect('A'), game.connect('B')]
    same('host', b.state.lobby?.host, a.state.you)
  },

  'a link for a Team seats you on it': () => {
    const game = startServer()
    const red = game.connect('Red', 1)
    same('seat', red.state.lobby?.seats[1][0]?.member, red.state.you)
  },

  'people can take seats on both Teams': () => {
    const game = startServer()
    const { blue, red } = game.duel()
    same('Blue', blue.view.you.team, 0)
    same('Red', red.view.you.team, 1)
  },

  'there are five seats a Team': () => {
    const seats = startServer().connect('A').state.lobby?.seats
    same('seats', [seats?.[0].length, seats?.[1].length], [5, 5])
  },

  'only the host starts': () => {
    const game = startServer()
    game.connect('A', 0)
    game.connect('B', 1).say({ type: 'start' })
    same('matches', game.worlds.length, 0)
  },

  'only the host changes seats': () => {
    const game = startServer()
    const host = game.connect('A', 0)
    game.connect('B', 1).say({ type: 'setSeat', team: 0, seat: 2, kind: 'ai' })
    same('unchanged', host.state.lobby?.seats[0][2]?.kind, 'closed')
    host.say({ type: 'setSeat', team: 0, seat: 2, kind: 'ai' })
    same('changed', host.state.lobby?.seats[0][2]?.kind, 'ai')
  },

  'an open seat can be taken, and moving frees the old one': () => {
    const game = startServer()
    const a = game.connect('A', 0)
    a.say({ type: 'sit', team: 1, seat: 0 })
    same('new', a.state.lobby?.seats[1][0]?.member, a.state.you)
    same('old', a.state.lobby?.seats[0][0]?.member, null)
  },

  'a closed or taken seat cannot be taken': () => {
    const game = startServer()
    const a = game.connect('A', 0)
    const b = game.connect('B', 1)
    b.say({ type: 'sit', team: 0, seat: 0 })
    check('taken', b.state.notice !== null && a.state.lobby?.seats[0][0]?.member === a.state.you)
    b.say({ type: 'sit', team: 1, seat: 3 })
    same('closed', b.state.lobby?.seats[1][3]?.member, null)
  },

  'open seats nobody took become AI': () => {
    const game = startServer()
    const a = game.connect('A', 0)
    a.say({ type: 'start' })
    same('players', a.view.players.map((p) => [p.team, p.ai]), [[0, false], [1, true]])
  },

  'both Teams need a seat': () => {
    const game = startServer()
    const a = game.connect('A', 0)
    a.say({ type: 'setSeat', team: 1, seat: 0, kind: 'closed' })
    a.say({ type: 'start' })
    same('matches', game.worlds.length, 0)
    check('told why', a.state.notice !== null)
  },

  'ten can play': () => {
    const game = startServer()
    const host = game.connect('P0', 0)
    for (const team of [0, 1] as const) for (let seat = 1; seat < 5; seat++) host.say({ type: 'setSeat', team, seat, kind: 'open' })
    const others = Array.from({ length: 9 }, (_, i) => game.connect(`P${i + 1}`, i < 4 ? 0 : 1))
    host.say({ type: 'start' })
    same('people', host.view.players.filter((p) => !p.ai).length, 10)
    check('all have a View', others.every((p) => p.state.view !== null))
  },

  'a name can be changed': () => {
    const game = startServer()
    const a = game.connect('A')
    a.say({ type: 'name', name: '  James ' })
    same('name', a.state.lobby?.members[0]?.name, 'James')
  },

  'when the host leaves, the next person is host': () => {
    const game = startServer()
    const [a, b] = [game.connect('A'), game.connect('B')]
    a.leave()
    game.run(AWAY_GRACE + 1)
    same('host', b.state.lobby?.host, b.state.you)
  },

  'someone arriving during a match waits for the next': () => {
    const game = startServer()
    const { blue } = game.duel()
    const late = game.connect('Late', 0)
    same('no View', late.state.view, null)
    blue.say({ type: 'setSeat', team: 0, seat: 1, kind: 'open' })
    same('seats frozen during a match', blue.state.lobby?.seats[0][1]?.kind, 'closed')
  },

  'coming back returns you to your own Champion, with what was explored': () => {
    const game = startServer()
    const { blue } = game.duel()
    blue.say({ type: 'order', order: { type: 'move', to: { x: 1100, y: 700 } } })
    game.run(5 * TICKS_PER_SECOND)
    const { you, explored } = blue.view
    blue.leave()
    game.update()
    const back = game.connect('Blue', 0)
    same('Champion', back.view.you.champion, you.champion)
    check('explored kept', explored.every((tile) => back.view.explored.includes(tile)))
  },

  'while someone is away their Champion stops, and others are told': () => {
    const game = startServer()
    const { blue, red, world } = game.duel()
    blue.say({ type: 'order', order: { type: 'move', to: { x: 1100, y: 700 } } })
    game.update()
    blue.leave()
    game.update()
    same('told', red.view.players[0]?.connected, false)
    check('stopped', [...world.entities.values()].every((e) => e.shape !== 'body' || e.destination === null))
  },

  'the same person in a second window replaces the first': () => {
    const game = startServer()
    const first = game.connect('A', 0)
    const second = game.connect('A', 0)
    check('first closed', first.closed && first.state.refused !== null)
    same('one member', second.state.lobby?.members.length, 1)
    first.leave() // its socket closing late changes nothing
    same('still in', second.state.lobby?.seats[0][0]?.member, second.state.you)
  },

  'a host who drops out during a match passes it on': () => {
    const game = startServer()
    const { blue, red } = game.duel()
    blue.leave()
    game.run(AWAY_GRACE + 1)
    same('host', red.state.lobby?.host, red.state.you)
  },

  'a way back gives a browser that was forgotten its own Champion': () => {
    const game = startServer()
    const { red } = game.duel()
    const { champion } = red.view.you
    red.leave()
    game.run(AWAY_GRACE + 1)
    const [way, ...more] = game.server.waysBack('room')
    same('one, for Red', [way?.name, way?.team, more.length], ['Red', 1, 0])
    const back = game.connect('Red', 1, 'room', 'new-address', way!.code)
    same('Champion', back.view.you.champion, champion)
    // from now on that browser is known as Red
    back.leave()
    same('again', game.connect('Red', 1, 'room', 'new-address', way!.code).view.you.champion, champion)
  },

  "a Team's link, or a made-up way back, gives nobody someone else's seat": () => {
    const game = startServer()
    const { red } = game.duel()
    red.leave()
    game.server.waysBack('room')
    same('the link', game.connect('Red', 1, 'room', 'stranger').state.view, null)
    same('a guess', game.connect('Red', 1, 'room', 'guesser', 'guess').state.view, null)
    same('nobody was told a way back', game.connect('A').wire.some((text) => text.includes('back')), false)
  },

  'a way back works once, and not after its person is back or newer ones are made': () => {
    const game = startServer()
    const { red } = game.duel()
    red.leave()
    const used = game.server.waysBack('room')[0]!.code
    game.connect('Red', 1, 'room', 'first', used).leave()
    same('used', game.connect('X', 1, 'room', 'second', used).state.view, null)
    const old = game.server.waysBack('room')[0]!.code
    game.server.waysBack('room')
    same('replaced', game.connect('X', 1, 'room', 'third', old).state.view, null)
    const late = game.server.waysBack('room')[0]!.code
    const red2 = game.connect('Red', 1, 'room', 'first')
    same('already back', game.connect('X', 1, 'room', 'fourth', late).state.view, null)
    same('and not thrown out', red2.closed, false)
  },

  'nobody still here is given a way back, or anyone in another room': () => {
    const game = startServer()
    const { red } = game.duel()
    same('all here', game.server.waysBack('room'), [])
    red.leave()
    same('another room', game.server.waysBack('elsewhere'), [])
  },

  'someone playing who opens a way back meant for another keeps their own seat': () => {
    const game = startServer()
    const { blue, red } = game.duel()
    const { champion } = blue.view.you
    red.leave()
    blue.leave()
    const forRed = game.server.waysBack('room').find((way) => way.team === 1)!.code
    same('Blue', game.connect('Blue', 1, 'room', 'secret-Blue', forRed).view.you.champion, champion)
    same('Red can still use it', game.connect('Red', 1, 'room', 'elsewhere', forRed).view.you.team, 1)
  },

  'the host ends a match and everyone is back in the lobby': () => {
    const game = startServer()
    const { blue, red } = game.duel()
    red.say({ type: 'end' })
    check('only the host can', blue.state.view !== null)
    blue.say({ type: 'end' })
    same('Blue', blue.state.view, null)
    same('Red', red.state.view, null)
    blue.say({ type: 'start' })
    same('a second match', game.worlds.length, 2)
  },

  'a short drop-out costs nothing: seat, name, seat settings or being host': () => {
    const game = startServer()
    const a = game.connect('A', 0)
    a.say({ type: 'name', name: 'James' })
    a.say({ type: 'setSeat', team: 1, seat: 2, kind: 'ai' })
    a.leave()
    game.run(AWAY_GRACE - 2)
    const back = game.connect('A', 0)
    const lobby = back.state.lobby!
    same('host', lobby.host, back.state.you)
    same('name', lobby.members[0]?.name, 'James')
    same('seat', lobby.seats[0][0]?.member, back.state.you)
    same('settings', lobby.seats[1][2]?.kind, 'ai')
  },

  'someone waiting gets a seat when one comes free': () => {
    const game = startServer()
    const a = game.connect('A', 0)
    const b = game.connect('B', 1)
    const c = game.connect('C')
    same('waiting', Object.values(a.state.lobby!.seats).flat().some((s) => s.member === c.state.you), false)
    b.leave()
    game.run(AWAY_GRACE + 1)
    same('seated', c.state.lobby?.seats[1][0]?.member, c.state.you)
  },

  'a match started while someone is briefly away has them as away': () => {
    const game = startServer()
    const a = game.connect('A', 0)
    game.connect('B', 1).leave()
    a.say({ type: 'start' })
    same('away', a.view.players[1]?.connected, false)
  },

  'a complaint clears once something changes': () => {
    const game = startServer()
    const a = game.connect('A', 0)
    a.say({ type: 'setSeat', team: 1, seat: 0, kind: 'closed' })
    a.say({ type: 'start' })
    check('told', a.state.notice !== null)
    a.say({ type: 'setSeat', team: 1, seat: 0, kind: 'ai' })
    same('cleared', a.state.notice, null)
  },

  'you have 60 seconds to come back before losing host and seat': () => {
    const game = startServer()
    const a = game.connect('A', 0)
    const b = game.connect('B', 1)
    a.leave()
    game.run(59 * TICKS_PER_SECOND)
    check('still host at 59 seconds', b.state.lobby?.host !== b.state.you && b.state.lobby?.seats[0][0]?.member !== null)
    game.run(1 * TICKS_PER_SECOND + 1)
    same('host passed at 60', b.state.lobby?.host, b.state.you)
    same('seat free at 60', b.state.lobby?.seats[0][0]?.member, null)
  },

  'the same 60 seconds apply to being host during a match': () => {
    const game = startServer()
    const { blue, red } = game.duel()
    blue.leave()
    game.run(59 * TICKS_PER_SECOND)
    check('still host at 59 seconds', red.state.lobby?.host !== red.state.you)
    game.run(1 * TICKS_PER_SECOND + 1)
    same('host passed at 60', red.state.lobby?.host, red.state.you)
  },

  'only the host turns on the Combat test': () => {
    const game = startServer()
    const a = game.connect('A', 0)
    const b = game.connect('B', 1)
    b.say({ type: 'setTest', test: 'dash' })
    same('refused', a.state.lobby?.test, 'off')
    a.say({ type: 'setTest', test: 'dash' })
    same('on', b.state.lobby?.test, 'dash')
  },

  'Play again starts straight into another match, once one is over': () => {
    const game = startServer()
    const { blue, red, world } = game.duel()
    blue.say({ type: 'start' })
    same('not during a match', game.worlds.length, 1)
    world.winner = 0
    game.update()
    red.say({ type: 'start' })
    same('host only', game.worlds.length, 1)
    blue.say({ type: 'start' })
    same('another', game.worlds.length, 2)
    same('a fresh one', [blue.view.result, red.view.result], [null, null])
  },

  'rooms are separate': () => {
    const game = startServer()
    game.duel()
    const other = game.connect('X', 0, 'elsewhere')
    same('not playing', other.state.lobby?.playing, false)
    same('alone', other.state.lobby?.members.length, 1)
  },

  'an empty match is kept for a few minutes, then dropped': () => {
    const game = startServer()
    let { blue, red } = game.duel()
    blue.leave(); red.leave()
    game.run(60 * TICKS_PER_SECOND)
    blue = game.connect('Blue', 0)
    check('kept', blue.state.view !== null)
    blue.leave()
    game.run(181 * TICKS_PER_SECOND)
    same('dropped', game.connect('Blue', 0).state.view, null)
  },

  'Play again keeps someone who dropped out a moment ago': () => {
    const game = startServer()
    const { blue, red, world } = game.duel()
    world.winner = 0
    game.update()
    red.leave()
    blue.say({ type: 'start' })
    const back = game.connect('Red', 1)
    game.update()
    same('in the next match', back.view.you.team, 1)
  },

  'people on one Team play together against AI': () => {
    const game = startServer()
    const a = game.connect('A', 0)
    const b = game.connect('B', 0)
    a.say({ type: 'start' })
    game.update()
    same('one Team', [a.view.you.team, b.view.you.team], [0, 0])
    same('against AI', a.view.players.filter((p) => p.team === 1).map((p) => p.ai), [true])
  },
}

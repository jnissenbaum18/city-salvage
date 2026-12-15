import { BALANCE } from '../src/sim/content/index.ts'
import { hit } from '../src/sim/systems/combat.ts'
import { check, same, startServer, STRANDED_SHOT } from './harness.ts'

export const lobby: Record<string, () => void> = {
  'the match queue starts only once everyone is ready'() {
    const { run, connect, worlds } = startServer()
    const [a, b] = [connect('Ana', 'x'), connect('Ben', 'x')]
    same('screen', a.screen, 'lobby')
    a.ready()
    run(1)
    same('Ben is not ready', a.screen, 'lobby')
    b.ready()
    run(1)
    same('in the queue', [a.screen, b.screen], ['matchQueue', 'matchQueue'])
    b.ready(false)
    run(BALANCE.fillWait * 2)
    same('Ben changed their mind', [a.screen, worlds.length], ['lobby', 0])
  },

  'parties are combined up to five, and a full team starts at once'() {
    const { run, connect, worlds } = startServer()
    const people = [connect('A1', 'a'), connect('A2', 'a'), connect('A3', 'a'), connect('B1', 'b'), connect('B2', 'b'), connect('C1', 'c')]
    for (const p of people) p.ready()
    run(1)
    same('one match of five', worlds.map((w) => w.players.size), [5])
    same('C is still waiting', people[5]!.screen, 'matchQueue')
    run(BALANCE.fillWait)
    same('then plays alone', worlds.map((w) => w.players.size), [5, 1])
  },

  'a party that does not want strangers starts straight away'() {
    const { run, connect, worlds } = startServer()
    const [a, b] = [connect('Ana', 'x'), connect('Ben', 'y')]
    a.fill(false)
    a.ready()
    b.ready()
    run(1)
    same('only Ana', worlds.map((w) => w.players.size), [1])
    same('Ben waits', b.screen, 'matchQueue')
  },

  'a sixth person, or someone late, is turned away'() {
    const { run, connect } = startServer()
    const five = ['1', '2', '3', '4', '5'].map((n) => connect(n, 'x'))
    same('full', connect('6', 'x').state.refused, 'This party is full')
    for (const p of five) p.ready()
    run(1)
    same('started', connect('7', 'x').state.refused, 'This party is already in a match')
  },

  'after a match, everyone sees the end and can play again'() {
    const { run, connect, worlds } = startServer()
    const a = connect('Ana', 'x')
    a.fill(false)
    a.ready()
    run(1)
    hit(worlds[0]!, { kind: 'truck' }, BALANCE.truckHp, STRANDED_SHOT)
    run(1)
    same('end screen', a.screen, 'end')
    a.client.closeEndScreen()
    same('lobby', a.screen, 'lobby')
    a.ready()
    run(1)
    same('a new match', [a.screen, worlds.length], ['firstPerson', 2])
  },

  'malformed messages are ignored'() {
    const { run, connect, worlds } = startServer()
    const a = connect('Ana', 'x')
    a.fill(false)
    a.ready()
    run(1)
    const command = (c: unknown) => a.sendRaw(JSON.stringify({ type: 'command', command: c }))
    a.sendRaw('not json')
    a.sendRaw('null')
    for (const c of [
      null, {}, { type: 'toString' }, { type: '__proto__' }, { type: 'chat' }, { type: 'chat', text: 'x'.repeat(5000) },
      { type: 'moveStack', item: 'bullets', count: -5, from: { in: 'truckHold' }, to: { in: 'backpack' } },
      { type: 'moveStack', item: 'bullets', count: 0.5, from: { in: 'truckHold' }, to: { in: 'backpack' } },
      { type: 'pingMap', meaning: 'go', at: { x: null, y: 0, z: 0 }, follows: null },
      { type: 'orderUnits', units: 'all', order: { do: 'idle' } }, { type: 'fabricate', recipe: 'constructor' },
    ]) command(c)
    a.sendRaw(JSON.stringify({ type: 'input', input: { seq: 1, forward: 50, right: 0, yaw: 0, pitch: 0, jump: false, fire: false } }))
    run(5)
    const me = [...worlds[0]!.players.values()][0]!
    same('nothing happened', [worlds[0]!.pings.length, me.input.forward], [0, 0])
    command({ type: 'pingMap', meaning: 'go', at: { x: 1, y: 0, z: 0, extra: 1 }, follows: null, extra: 2 })
    run(1)
    same('extra fields are dropped', worlds[0]!.pings[0]!.at, { x: 1, y: 0, z: 0 })
    check('still running', a.screen === 'firstPerson')
  },
}

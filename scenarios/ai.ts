// Computer players: a View in, Orders out, and nothing else.

import { distance, TEAMS, ticks, TICKS_PER_SECOND, type EntityId, type PlayerId, type TeamId } from '../src/sim/basics.ts'
import { levelFor, playsRoles, withComputers } from '../src/ai/computers.ts'
import { DIFFICULTY } from '../src/ai/tuning.ts'
import { setUpPlayers, startMatch } from '../src/server/matches.ts'
import { GEAR, isFound, SHOP_GEAR, SUGGESTED, type GearId } from '../src/sim/content/gear.ts'
import { BODIES, bodyOf } from '../src/sim/content/kinds.ts'
import { BIG_MAP } from '../src/sim/content/map.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { worldSize } from '../src/sim/map/shape.ts'
import { matchFrom, type Match } from '../src/sim/match.ts'
import type { Order } from '../src/sim/orders.ts'
import { priced } from '../src/sim/shared/prices.ts'
import { dealFor } from '../src/sim/shared/shop.ts'
import { hasPorts, surveyOf, tilesOf } from '../src/sim/shared/tiles.ts'
import { addBuilding, createWorld, footprint, type Body, type Building, type Entity, type World } from '../src/sim/world.ts'
import { check, person, same, startServer, type Scenarios } from './harness.ts'

const bot = (team: TeamId) => ({ name: 'AI', team, ai: true })

function play(world: World, setup = [bot(0), bot(1)], seed = 5, alike = false) {
  const inner: Match = matchFrom(world)
  const sent: { player: PlayerId; order: Order }[] = []
  const recording: Match = {
    ...inner,
    send(player, order) {
      sent.push({ player, order })
      inner.send(player, order)
    },
  }
  const match = withComputers(recording, setup, 'normal', seed, alike)
  const run = (seconds: number): void => {
    for (let i = 0; i < ticks(seconds) && world.winner === null; i++) {
      match.tick()
      if (world.tick % 3 === 0) match.updateSent()
    }
  }
  return { match, sent, run }
}

const count = (world: World, team: TeamId, kind: Entity['kind']): number =>
  [...world.entities.values()].filter((e) => e.team === team && e.kind === kind && (e.shape === 'body' || e.built >= 1)).length

/** Three computer players a Team on the bigger map, making the same choices. */
function playThreeEach(seed: number, minutes = 13) {
  const setup = [bot(0), bot(0), bot(0), bot(1), bot(1), bot(1)]
  const world = createWorld(seed, setup)
  world.bigMonster.backAt = Infinity
  // there's one of each for both Teams, so neither can be mirrored
  world.bigFind.landsAt = Infinity
  const { run } = play(world, setup, seed, true)
  const core = world.entities.get(world.teams[0].core)!
  const enemyCore = world.entities.get(world.teams[1].core)!
  /** The nearest Blue's army came to Red's Core. */
  let nearest = Infinity
  /** By body: where it was when it last got anywhere, and since when. */
  const stood = new Map<EntityId, { x: number; y: number; since: number }>()
  let longestStuck = 0
  for (let i = 0; i < minutes * 60; i++) {
    run(1)
    for (const it of world.entities.values()) {
      if (it.shape !== 'body' || it.team === null) continue
      if (it.team === 0 && bodyOf(it.kind).role === 'army') nearest = Math.min(nearest, distance(it, enemyCore))
      const was = stood.get(it.id)
      if (!was || !it.destination || distance(was, it) > 20) stood.set(it.id, { x: it.x, y: it.y, since: world.tick })
      else longestStuck = Math.max(longestStuck, world.tick - was.since)
    }
  }
  return { world, core, nearest, longestStuck }
}

export const ai: Scenarios = {
  'AI obeys fog of war: what it cannot see changes none of its Orders': () => {
    const orders = (hidden: boolean): string => {
      const world = createWorld(9, [bot(0), person(1)])
      if (hidden) {
        const core = world.entities.get(world.teams[1].core)!
        for (let i = 0; i < 4; i++) addBuilding(world, 'tower', 1, 1 as PlayerId, { x: core.x + 200, y: core.y - 160 + i * 120 })
        const red = world.players.get(1 as PlayerId)!
        red.gold = 9999
        world.teams[1].goods.stone = 140
      }
      const { sent, run } = play(world, [bot(0), person(1)])
      run(40)
      // what's built later gets another id once more stands on the map, so a building is known by when it's first named, to train at or to work on
      const named: number[] = []
      return JSON.stringify(sent, (key, value) => {
        if (!['at', 'target'].includes(key) || typeof value !== 'number') return value
        if (!named.includes(value)) named.push(value)
        return `building ${named.indexOf(value)}`
      })
    }
    same('the same Orders', orders(true), orders(false))
  },

  'it builds, runs a stone and a plank line, and trains, on several maps': () => {
    for (let seed = 1; seed <= 4; seed++) {
      const world = createWorld(seed, [bot(0), bot(1)])
      const { run } = play(world, undefined, seed)
      // whatever was ever up counts: a fight may have taken it down again
      const built = new Set<string>()
      for (let i = 0; i < 42; i++) {
        run(10)
        for (const it of world.entities.values()) if (it.shape === 'building' && it.built >= 1) built.add(`${it.team} ${it.set ?? it.kind}`)
      }
      for (const team of TEAMS) {
        for (const kind of ['gold', 'rock', 'stone', 'wood', 'planks', 'tower'] as const)
          check(`map ${seed}, Team ${team}: a ${kind}`, built.has(`${team} ${kind}`))
        const player = world.players.get(team as number as PlayerId)!
        check(`map ${seed}, Team ${team}: made items`, player.stats.made > 80)
        check(`map ${seed}, Team ${team}: trained`, player.stats.trained > 8)
      }
    }
  },

  'it finds stone it could not see at the start, builds a Mini-Core toward what is out of reach and collects there, on both sizes of map': () => {
    for (const [seed, many] of [[3, 1], [4, 3]] as const) {
      const setup = TEAMS.flatMap((team) => Array.from({ length: many }, () => bot(team)))
      const world = createWorld(seed, setup)
      const { match, run } = play(world, setup, seed)
      const knows = (team: TeamId): boolean => match.view((team === 0 ? 0 : many) as PlayerId).land.some(({ is }) => is === 'rock')
      for (const team of TEAMS) check(`map ${seed}, Team ${team}: no stone at first`, !knows(team))
      run(300) // without Roles the first talent brings no Builders, so a Champion builds all this
      for (const team of TEAMS) {
        check(`map ${seed}, Team ${team}: found`, knows(team))
        check(`map ${seed}, Team ${team}: a Mini-Core`, count(world, team, 'miniCore') > 0)
        check(`map ${seed}, Team ${team}: collects it`, [...world.entities.values()].some((it) => it.team === team && it.shape === 'building' && it.set === 'rock'))
      }
    }
  },

  'an Engineer who builds for a person goes and looks for what the base still misses': () => {
    const setup = [person(0), { ...bot(0), lean: 'engineer' as const }, person(1)]
    const world = createWorld(4, setup)
    const { match, run } = play(world, setup, 4)
    run(200)
    const kinds = new Set(match.view(1 as PlayerId).land.map(({ is }) => is))
    for (const kind of ['rock', 'iron', 'coal'] as const) check(`it knows ${[...kinds].join()}`, kinds.has(kind))
  },

  'it buys Gear as anyone must: beside its Core, and it goes there when it can afford something': () => {
    const world = createWorld(3, [bot(0), bot(1)])
    for (const player of world.players.values()) player.gold = 3000
    for (const team of TEAMS) Object.assign(world.teams[team].goods, { stone: 100, planks: 100 })
    const [mine] = [...world.entities.values()].filter((it) => it.kind === world.players.get(0 as PlayerId)!.hero && it.team === 0)
    const start = mine as Body
    const core = world.entities.get(world.teams[0].core)!
    start.x = core.x + (worldSize(world.map).width / 2 - core.x) * 0.6
    const { sent, run } = play(world, undefined, 3)
    run(0.5)
    const buys = () => sent.filter(({ player, order }) => player === 0 && order.type === 'buyGear').length
    same('nothing from out there', buys(), 0)
    run(200)
    const { gear: held, hero } = world.players.get(0 as PlayerId)!
    // it may have found a weak Relic by now, which nobody buys
    const gear = held.filter((it) => !isFound(it.gear))
    const parts = new Set(dealFor([], SUGGESTED[hero][0]!).steps)
    check(`it has ${gear.map((it) => it.gear).join() || 'nothing'}`, gear.length > 0 && gear.every((it) => parts.has(it.gear)))
    // every one it holds was made of no more than its parts
    check('no Order it could have known was hopeless', buys() <= gear.length * 7 + 2)
  },

  'with no place left for the parts of its next piece, it sells a weak Relic and goes on': () => {
    const world = createWorld(3, [bot(0), bot(1)])
    const me = world.players.get(0 as PlayerId)!
    const [first, second] = GEAR[SUGGESTED[me.hero][0]!].from
    // two middle ones that go into nothing it's after, so nothing makes a place for the next one
    const others = SHOP_GEAR.filter((id) => GEAR[id].tier === 'middle' && id !== first && id !== second).slice(0, 2)
    me.gear = (['weakRelic', 'weakRelic', ...others] as GearId[]).map((gear) => ({ gear, paid: 0 }))
    me.gold = 1000
    const { run } = play(world, undefined, 3)
    run(20)
    const now = me.gear.map(({ gear }) => gear)
    check(`one sold: ${now.join()}`, now.filter((it) => it === 'weakRelic').length < 2 && now.length >= 3)
  },

  'with a part of its next piece in hand it needs no other place, and sells nothing': () => {
    const world = createWorld(3, [bot(0), bot(1)])
    const me = world.players.get(0 as PlayerId)!
    const [first, second] = GEAR[SUGGESTED[me.hero][0]!].from
    me.gear = (['weakRelic', 'weakRelic', first, GEAR[second!].from[0]] as GearId[]).map((gear) => ({ gear, paid: 0 }))
    // enough for the base it builds first as well
    me.gold = 3000
    Object.assign(world.teams[0].goods, { iron: 40, planks: 40 })
    const { run } = play(world, undefined, 3)
    run(20)
    same('made', me.gear.map(({ gear }) => gear), ['weakRelic', 'weakRelic', first, second])
  },

  'without a Mini-Core it trains at the Core, and never waits behind anyone there': () => {
    const trains = (gold: number, waiting: boolean): boolean => {
      const setup = [bot(0), person(0), person(1)]
      const world = createWorld(5, setup)
      const core = world.entities.get(world.teams[0].core) as Building
      const me = 0 as PlayerId
      // busy with a site, so in its first look it builds nothing else
      addBuilding(world, 'house', 0, me, { x: core.x - 200, y: core.y }, { site: { by: me, price: priced({ gold: 45 }) } })
      if (waiting) core.jobs.push({ id: 1, kind: 'grunt', by: 1 as PlayerId, left: 1000, spent: priced({ gold: 35 }) })
      world.players.get(me)!.gold = gold
      const { sent, run } = play(world, setup)
      run(0.3)
      return sent.some(({ player, order }) => player === me && order.type === 'train')
    }
    const { gold } = BODIES.grunt.cost
    same('with gold for one, without, and behind a teammate', [trains(gold + 5, false), trains(gold - 5, false), trains(gold + 5, true)], [true, false, false])
  },

  'it never builds on a forest, and its Collectors for logs are near one': () => {
    const world = createWorld(3, [bot(0), bot(1)])
    play(world).run(300)
    const { node } = surveyOf(world.map)
    const { width } = world.map
    let camps = 0
    for (const thing of world.entities.values()) {
      if (thing.shape !== 'building') continue
      const area = footprint(world.map, thing)
      for (const tile of tilesOf(area)) check(`${thing.kind} off the forest`, node[tile.y * width + tile.x] !== 'forest')
      if (thing.set !== 'wood') continue
      camps++
      const reach = TUNING.factory.reach + 1 // so many tiles between them
      const round = tilesOf({ x: area.x - reach, y: area.y - reach, w: area.w + reach * 2, h: area.h + reach * 2 })
      check('near a forest', round.some((tile) => node[tile.y * width + tile.x] === 'forest'))
    }
    check('there were some', camps > 0)
  },

  'computer players favor neither Team: alike, they play a mirrored match': () => {
    const setup = [bot(0), bot(0), bot(1), bot(1)]
    const world = createWorld(2, setup)
    // until the big monster, which can only go for one side at a time
    play(world, setup, 2, true).run(TUNING.bigMonster.first - 1)
    const { width, height } = worldSize(world.map)
    const where = (team: TeamId): string[] =>
      [...world.entities.values()]
        .filter((e) => e.team === team)
        .map((e) => {
          const x = team === 0 ? e.x : width - e.x
          const y = team === 0 ? e.y : height - e.y
          return `${e.kind} ${x.toFixed(3)} ${y.toFixed(3)}`
        })
        .sort()
    same('mirrored', where(0), where(1))
    check('something happened', world.entities.size > 40)
  },

  'and their armies walk in rows, by the same Orders as anyone': () => {
    const setup = [bot(0), bot(1)]
    const world = createWorld(3, setup)
    const { run, sent } = play(world, setup, 3)
    let rows = 0
    for (let i = 0; i < 420 && rows < 3; i++) {
      run(1)
      const groups = new Map<number, number>()
      for (const it of world.entities.values())
        if (it.shape === 'body' && it.task.do === 'attackMove' && it.task.facing !== undefined) groups.set(it.task.march!, (groups.get(it.task.march!) ?? 0) + 1)
      rows = Math.max(0, ...groups.values())
    }
    check(`several in rows: ${rows}`, rows >= 3)
    check('nothing but what a person sends', sent.every(({ order }) => order.type !== 'attackMove' || Object.keys(order).every((key) => ['type', 'to', 'units'].includes(key))))
  },

  'and build their bases mirrored: everything with Ports faces as its Team does': () => {
    // a map where they build a Ballista Tower, and a line that crosses another
    const { world } = playThreeEach(1)
    const { width, height } = worldSize(world.map)
    const built = (team: TeamId): string[] =>
      [...world.entities.values()].flatMap((e) => {
        if (e.team !== team || e.shape !== 'building' || !(hasPorts(e.kind) || e.kind === 'belt')) return []
        const x = team === 0 ? e.x : width - e.x
        const y = team === 0 ? e.y : height - e.y
        return [`${e.set ?? e.kind} ${x.toFixed(2)} ${y.toFixed(2)} ${team === 0 ? e.dir : (e.dir + 2) % 4}`]
      }).sort()
    for (const kind of ['ballistaTower', 'iron', 'underpass']) check(`${kind}, so this tested something`, built(0).some((line) => line.startsWith(kind)) || kind === 'underpass' && count(world, 0, 'underpass') > 0)
    same('mirrored', built(1), built(0))
  },

  'on the bigger map of a 3v3 they expand past home, get to the other base, and finish their walks': () => {
    // they put their planks into the factory first, and expand after it. Alike, their armies set out together and meet halfway, and on map 3 hardly ever get past that
    const { world, core, nearest, longestStuck } = playThreeEach(6, 22)
    same('the bigger map', world.map.width, BIG_MAP.width)
    const mines = [...world.entities.values()].filter((it) => it.team === 0 && it.shape === 'building' && it.set === 'gold')
    const away = Math.max(...mines.map((it) => distance(it, core))) / world.map.tile
    check(`a Collector at an expansion, not ${away.toFixed(1)} tiles away at most`, away > 16)
    check(`an army at their base: ${nearest.toFixed(0)} from their Core`, nearest < 700)
    check(`nobody walks on the spot: ${(longestStuck / TICKS_PER_SECOND).toFixed(0)} seconds`, longestStuck < ticks(20))
  },

  'and repair Wreckage in the same order as each faces, whatever the ids': () => {
    for (const blueFirst of [true, false]) {
      const setup = [bot(0), bot(1)]
      const world = createWorld(3, setup)
      world.camps = []
      const { width } = worldSize(world.map)
      const ahead: Record<TeamId, EntityId[]> = { 0: [], 1: [] }
      let next = 1
      for (const team of TEAMS) {
        const core = world.entities.get(world.teams[team].core)!
        const { forward } = world.teams[team]
        world.players.get(team as number as PlayerId)!.gold = 999
        const spots = [160, 240].map((out) => ({ x: core.x + forward * out, y: core.y }))
        // ids count up from opposite ends, which is what random ids can do
        if ((team === 0) !== blueFirst) spots.reverse()
        for (const { x, y } of spots) {
          const id = next++ as EntityId
          world.wrecks.set(id, { id, kind: 'house', team, owner: team as number as PlayerId, x, y, dir: 0, set: null })
        }
        ahead[team] = [...world.wrecks.values()].filter((it) => it.team === team)
          .sort((a, b) => (team === 0 ? a.x - b.x : (width - a.x) - (width - b.x))).map((it) => it.id)
      }
      const { sent, run } = play(world, setup, 3, true)
      run(4)
      const first = TEAMS.map((team) => {
        for (const { player, order } of sent) if (player === (team as number) && order.type === 'repair') return ahead[team].indexOf(order.targets[0]!)
        return 'none'
      })
      check('repaired', first[0] !== 'none')
      same('the same one', first[1], first[0])
    }
  },

  'it works metal: iron on most maps, and something made of it': () => {
    let iron = 0
    let further = 0
    for (let seed = 2; seed <= 5; seed++) {
      const world = createWorld(seed, [bot(0), bot(1)])
      const { run } = play(world, undefined, seed)
      // at any time: who loses a match loses these with it
      const smelted = new Set<TeamId>()
      const used = new Set<TeamId>()
      const sets = (team: TeamId) => new Set([...world.entities.values()].flatMap((it) => (it.team === team && it.shape === 'building' && it.set ? [it.set] : [])))
      for (let i = 0; i < 78; i++) {
        run(10)
        for (const team of TEAMS) {
          if (sets(team).has('iron') && world.teams[team].goods.iron > 10) smelted.add(team)
          if ((['parts', 'weapons', 'shell', 'steel'] as const).some((made) => sets(team).has(made))) used.add(team)
        }
      }
      iron += smelted.size
      further += used.size
    }
    check(`iron for ${iron} of 8 Teams`, iron >= 6)
    check(`more for ${further} of 8`, further >= 4)
  },

  'computer players can break a base and win: three beat one. How often even Teams do is balance, for later': () => {
    // not on every map: of the first eight, each way round, the three stall on 1 and 2 as Blue, and before the simpler factory on 8
    for (const [many, seed] of [[0, 3], [1, 1]] as const) {
      const setup = TEAMS.flatMap((team) => Array.from({ length: team === many ? 3 : 1 }, () => bot(team)))
      const world = createWorld(seed, setup)
      play(world, setup, 5).run(25 * 60)
      same(`three on Team ${many}`, world.winner, many)
    }
  },

  'difficulty is income and timing, for a Team with no people': () => {
    same('against people', levelFor([person(0), bot(1)], 1, 'hard'), 'hard')
    same('beside people', levelFor([person(0), bot(0), bot(1)], 0, 'hard'), 'normal')
    same('people on both: even', [levelFor([person(0), bot(1), person(1)], 1, 'easy')], ['normal'])
    const players = setUpPlayers([person(0), bot(0), bot(1)], 'hard')
    same('incomes', players.map((player) => player.income ?? 1), [1, 1, DIFFICULTY.hard.income])
  },

  'AI takes over for someone who drops out, until they are back': () => {
    const setup = [person(0), person(1)]
    const world = createWorld(6, setup)
    const { match, sent, run } = play(world, setup)
    run(3)
    same('not while here', sent.length, 0)
    match.setConnected(0 as PlayerId, false)
    run(20)
    check('playing for them', sent.some(({ player }) => player === 0))
    check('and only for them', sent.every(({ player }) => player === 0))
    match.setConnected(0 as PlayerId, true)
    const before = sent.length
    run(5)
    same('hands back', sent.length, before)
  },

  'a short drop-out costs nothing: no Orders for 10 seconds, no talents for 60': () => {
    const setup = [person(0), person(1)]
    const world = createWorld(6, setup)
    const { match, sent, run } = play(world, setup)
    match.setConnected(0 as PlayerId, false)
    run(9)
    same('a reload', sent.length, 0)
    run(45)
    same('no talents yet', world.players.get(0 as PlayerId)!.picks, [])
    run(12)
    check('then it plays fully', world.players.get(0 as PlayerId)!.picks.length > 0)
  },

  'an AI seat plays in a real match': () => {
    const match = startMatch(8, 3, [{ name: 'You', team: 0, ai: false }, { name: 'AI', team: 1, ai: true, lean: 'army' }], { test: 'off', difficulty: 'normal', roles: false })
    for (let i = 0; i < ticks(20); i++) match.tick()
    const red = match.view(0 as PlayerId).players.find((player) => player.ai)!
    check('bought a talent', red.picks.length > 0)
  },

  'AI beside people plays a role, and AI opponents only if the Lobby says so': () => {
    const setup = [person(0), bot(0), bot(1)]
    same('teammates', playsRoles(setup, 0, false), true)
    same('opponents', playsRoles(setup, 1, false), false)
    same('with the setting', playsRoles(setup, 1, true), true)
  },

  'anyone playing pauses and carries on': () => {
    const game = startServer()
    const { blue, red, world } = game.duel()
    game.run(30)
    red.say({ type: 'pause', paused: true })
    const at = world.tick
    game.run(60)
    same('stopped', world.tick, at)
    same('told', blue.state.lobby?.paused, true)
    blue.say({ type: 'pause', paused: false })
    game.run(30)
    same('on again', world.tick, at + 30)
  },

  'one person can play faster, and two cannot': () => {
    const game = startServer()
    const alone = game.connect('Alone', 0)
    alone.say({ type: 'start' })
    alone.say({ type: 'speed', speed: 2 })
    game.run(30)
    same('twice', game.worlds[0]!.tick, 60)
    const both = startServer()
    const { blue, world } = both.duel()
    blue.say({ type: 'speed', speed: 2 })
    both.run(30)
    same('as usual', world.tick, 30)
  },

  'the Host sets difficulty and what AI leans to, and nobody else does': () => {
    const game = startServer()
    const host = game.connect('Host', 0)
    const guest = game.connect('Guest', 1)
    guest.say({ type: 'setDifficulty', difficulty: 'hard' })
    same('not a guest', host.state.lobby?.difficulty, 'normal')
    host.say({ type: 'setDifficulty', difficulty: 'hard' })
    host.say({ type: 'setLean', team: 1, seat: 2, lean: 'engineer' })
    same('difficulty', guest.state.lobby?.difficulty, 'hard')
    same('lean', guest.state.lobby?.seats[1][2]?.lean, 'engineer')
  },

  "a link for a Team opens a seat on it": () => {
    const game = startServer()
    game.connect('Host', 0)
    const friend = game.connect('Friend', 0)
    same('beside the Host', friend.state.lobby?.seats[0][1]?.member, friend.state.you)
  },
}

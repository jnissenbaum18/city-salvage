// Relics: the weak ones in two Camps, the strong one from the middle, grabbing, carrying, and what they do.

import { withComputers } from '../src/ai/computers.ts'
import { distance, TEAMS, ticks, type PlayerId, type Point, type TeamId } from '../src/sim/basics.ts'
import { GEAR, GEAR_IDS, SHOP, SHOP_GEAR, type GearId } from '../src/sim/content/gear.ts'
import { HEROES } from '../src/sim/content/heroes.ts'
import { bodyOf } from '../src/sim/content/kinds.ts'
import { EARLY_CAMPS, RELICS } from '../src/sim/content/relics.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { worldSize } from '../src/sim/map/shape.ts'
import { canStand } from '../src/sim/map/terrain.ts'
import { matchFrom, type Match } from '../src/sim/match.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { gainOf } from '../src/sim/shared/gear.ts'
import { openedBy, shopperFrom, whyNotGear } from '../src/sim/shared/shop.ts'
import { putRelic, strongAppears } from '../src/sim/systems/relics.ts'
import { giveGear } from '../src/sim/systems/shop.ts'
import { canSeePoint } from '../src/sim/systems/vision.ts'
import type { Order } from '../src/sim/orders.ts'
import { addBody, addBuilding, createWorld, type World } from '../src/sim/world.ts'
import { champion, check, MIDDLE, near, noFinds, openWorld, person, put, same, type Scenarios } from './harness.ts'
import { yard } from './yard.ts'

const BLUE = 0 as PlayerId
const RED = 1 as PlayerId

function playing(world: World = openWorld()) {
  const match = matchFrom(world)
  return {
    world, match,
    player: (id: number) => world.players.get(id as PlayerId)!,
    run: (seconds: number): void => { for (let i = 0; i < ticks(seconds); i++) match.tick() },
    order: (id: number, order: Order): void => match.send(id as PlayerId, order),
    kill(id: number): void {
      world.hits.push({ victim: champion(world, id).id, amount: 1e9, team: null, player: null, by: champion(world, id).id, byKind: 'champion' })
      match.tick()
    },
  }
}

/** Champions in the middle that hurt nobody, `aside` of each other, and a Relic. */
function standing(kind: 'weak' | 'strong', at: Point = MIDDLE, players = [person(0), person(1)]) {
  const it = playing(openWorld(players))
  for (const id of it.world.players.keys()) {
    champion(it.world, id).readyAt = Infinity
    put(champion(it.world, id), { x: MIDDLE.x, y: 150 + id * 60 })
  }
  const relic = putRelic(it.world, kind, at)
  return { ...it, relic }
}

const fell = (world: World): void => {
  const { id } = world.bigMonster
  world.hits.push({ victim: id!, amount: 1e9, team: null, player: null, by: id!, byKind: 'bigMonster' })
}

export const relics: Scenarios = {
  'each side has one weak Relic, in an easy Camp near home, the mirrored one for the other Team': () => {
    for (const players of [[person(0), person(1)], [...TEAMS.flatMap((team) => [person(team), person(team), person(team)])]]) {
      const places = new Set<number>()
      for (let seed = 0; seed < 12; seed++) {
        const world = createWorld(seed, players)
        const { width, height } = worldSize(world.map)
        same(`map ${seed}`, world.relics.map(({ kind, guarded }) => [kind, guarded]), [['weak', true], ['weak', true]])
        const [one, other] = world.relics as Point[] as [Point, Point]
        same('turned half round', [one.x, one.y], [width - other.x, height - other.y])
        const cores = TEAMS.map((team) => world.entities.get(world.teams[team].core)!)
        same('one is on each side', world.relics.map((it) => distance(it, cores[0]!) < distance(it, cores[1]!)).sort(), [false, true])
        const early = world.camps.filter(({ at, kind }) => EARLY_CAMPS.includes(kind) && distance(at, cores[0]!) < distance(at, cores[1]!))
          .map(({ at }) => distance(at, cores[0]!)).sort((a, b) => a - b)
        const mine = world.relics.find((it) => distance(it, cores[0]!) < distance(it, cores[1]!))!
        const place = early.findIndex((away) => Math.abs(away - distance(mine, cores[0]!)) < 1e-6)
        check(`map ${seed}: among the nearest`, place >= 0 && place < RELICS.earlyCamps)
        places.add(place)
      }
      check('not always the same one', places.size > 1)
    }
  },

  'a level 1 Champion of any hero clears that Camp with the army it starts with, and lives': () => {
    for (const hero of HEROES) {
      for (let seed = 0; seed < 4; seed++) {
        const world = createWorld(seed, [{ ...person(0), hero }, person(1)])
        world.waves.nextAt = Infinity
        const it = playing(world)
        const me = champion(world, 0)
        const relic = [...world.relics].sort((a, b) => distance(a, me) - distance(b, me))[0]!
        it.order(0, { type: 'attackMove', to: { x: relic.x, y: relic.y }, units: [...world.entities.values()].filter((e) => e.owner === 0).map((e) => e.id) })
        for (let i = 0; i < 90 && relic.guarded; i++) it.run(1)
        check(`${hero}, map ${seed}: cleared`, !relic.guarded)
        check(`${hero}, map ${seed}: alive`, champion(world, 0).health > 0 && it.player(0).stats.deaths === 0)
      }
    }
  },

  'the weak one stays when its Camp is cleared, for either Team, and the Camp never has another': () => {
    const world = createWorld(3, [person(0), person(1)])
    world.waves.nextAt = Infinity
    const it = playing(world)
    const relic = world.relics[0]!
    const camp = world.camps.find(({ at }) => distance(at, relic) < 1)!
    const theirs = champion(world, relic.x < MIDDLE.x ? 1 : 0)
    theirs.maxHealth = theirs.health = 1e9
    theirs.readyAt = Infinity
    for (const unit of [...world.entities.values()]) if (unit.shape === 'body' && unit.team !== null && bodyOf(unit.kind).role === 'army') world.entities.delete(unit.id)
    put(theirs, relic)
    it.run(2)
    same('nobody takes it from under its monsters', [world.relics.length, it.player(theirs.owner!).gear], [2, []])
    for (const id of camp.monsters) world.entities.delete(id)
    it.run(1.5)
    same('taken by the other side', [world.relics.length, it.player(theirs.owner!).gear.map(({ gear }) => gear)], [1, ['weakRelic']])
    put(theirs, { x: MIDDLE.x, y: 60 })
    it.run(TUNING.monsters.campBack + 2)
    check('the Camp is back', camp.monsters.some((id) => world.entities.has(id)))
    for (const id of camp.monsters) world.entities.delete(id)
    it.run(1)
    same('with nothing', world.relics.length, 1)
  },

  'the weak one is Gear: stronger than a basic piece, weaker than a middle one, and never sold in the Shop': () => {
    const total = (id: GearId): number => Object.values(GEAR[id].gains).reduce((sum, gain) => sum + gain, 0)
    for (const id of SHOP_GEAR) {
      if (GEAR[id].tier === 'basic') check(`more than ${id}`, total('weakRelic') > total(id))
      if (GEAR[id].tier === 'top') check(`less than ${id}`, total('weakRelic') < total(id))
    }
    check('less than what costs the most in the middle', total('weakRelic') < total('redGrip'))
    check('part of nothing', GEAR_IDS.every((id) => !GEAR[id].from.includes('weakRelic')) && !SHOP_GEAR.includes('weakRelic'))
    const it = yard()
    it.player().gold = 9000
    same('buying it', it.ask({ type: 'buyGear', gear: 'weakRelic' }), ['Found in a Camp, and never sold'])
    const before = champion(it.world, 0).maxHealth
    giveGear(it.world, it.player(), 'weakRelic')
    near('works at once', champion(it.world, 0).maxHealth, before * (1 + GEAR.weakRelic.gains.health!), 1e-6)
    near('damage too', gainOf(it.player().gear, 'damage'), GEAR.weakRelic.gains.damage!, 1e-9)
    it.player().gold = 0
    same('sold', it.ask({ type: 'sellGear', gear: 'weakRelic' }), [])
    near('for a little', it.player().gold, GEAR.weakRelic.sells!, 1)
    same('and gone for good', [it.player().gear, it.world.relics], [[], []])
  },

  'the weak one stays with a Champion that falls, as all Gear does': () => {
    const it = standing('strong', { x: MIDDLE.x, y: 700 })
    it.world.relics = []
    giveGear(it.world, it.player(0), 'weakRelic')
    it.kill(0)
    same('still held, and none on the ground', [it.player(0).gear.length, it.world.relics.length], [1, 0])
  },

  'the strong one comes to the middle when the big monster first falls, whoever killed it, both Teams are told, and never again': () => {
    const it = playing()
    it.world.bigMonster.backAt = 1
    it.run(1)
    same('not while it lives', it.world.relics, [])
    fell(it.world)
    it.match.tick()
    same('there', it.world.relics.map(({ kind, x, y, guarded }) => [kind, x, y, guarded]), [['strong', MIDDLE.x, MIDDLE.y, false]])
    for (const id of [BLUE, RED]) {
      const view = it.match.view(id)
      check('told', view.told.some(({ text }) => text.includes('strong Relic is in the middle')))
      same('and shown where', view.relics.map(({ kind, x, y, inSight }) => [kind, x, y, inSight]), [['strong', MIDDLE.x, MIDDLE.y, false]])
    }
    it.world.bigMonster.backAt = it.world.tick
    it.run(1)
    check('it came back', it.world.bigMonster.id !== null)
    fell(it.world)
    it.run(1)
    same('no second', it.world.relics.length, 1)
  },

  'a Champion that stands still on one for a second has it': () => {
    for (const kind of ['weak', 'strong'] as const) {
      const it = standing(kind)
      put(champion(it.world, 0), { x: MIDDLE.x + RELICS.reach - 2, y: MIDDLE.y })
      it.run(RELICS.grab)
      same('not yet', it.world.relics.length, 1)
      it.match.tick()
      same('grabbed', [it.world.relics.length, it.player(0).gear.length, it.player(0).relics], [0, kind === 'weak' ? 1 : 0, kind === 'strong' ? 1 : 0])
      const far = standing(kind)
      put(champion(far.world, 0), { x: MIDDLE.x + RELICS.reach + 2, y: MIDDLE.y })
      far.run(3)
      same('not from beside it', far.world.relics.length, 1)
    }
  },

  'moving, a push and a stun start it over, and damage does not': () => {
    const after = (what: (it: ReturnType<typeof standing>) => void): number => {
      const it = standing('strong')
      const me = champion(it.world, 0)
      put(me, MIDDLE)
      it.run(RELICS.grab * 0.8)
      what(it)
      let more = 0
      for (; it.world.relics.length && more < 200; more++) it.match.tick()
      return more
    }
    const usual = after(() => {})
    check('without any of it', usual <= ticks(RELICS.grab * 0.2) + 1)
    same('damage', after((it) => it.world.hits.push({ victim: champion(it.world, 0).id, amount: 50, team: 1, player: RED, by: champion(it.world, 1).id, byKind: 'champion' })), usual)
    check('a push', after((it) => { champion(it.world, 0).x += 5 }) >= ticks(RELICS.grab))
    check('a stun', after((it) => { champion(it.world, 0).stunUntil = it.world.tick + 3 }) >= ticks(RELICS.grab))
    check('a step', after((it) => it.order(0, { type: 'move', to: { x: MIDDLE.x + 8, y: MIDDLE.y } })) >= ticks(RELICS.grab))
  },

  'left alone on one, a Champion fights from where it stands, and runs after nobody': () => {
    const it = standing('strong')
    const me = champion(it.world, 0)
    me.readyAt = 0
    put(me, MIDDLE)
    const lure = addBody(it.world, 'grunt', 1, RED, { x: MIDDLE.x + 150, y: MIDDLE.y })
    lure.readyAt = Infinity
    lure.task = { do: 'hold' }
    it.run(RELICS.grab + 0.1)
    same('it has it', it.player(0).relics, 1)
    it.run(2)
    check('and then goes for them', me.x > MIDDLE.x + 5)
  },

  'with both Teams on it nobody gets it, until one has gone': () => {
    const it = standing('strong')
    put(champion(it.world, 0), { x: MIDDLE.x - 18, y: MIDDLE.y })
    put(champion(it.world, 1), { x: MIDDLE.x + 18, y: MIDDLE.y })
    it.run(5)
    same('nobody', [it.world.relics.length, it.world.relics[0]!.grab], [1, null])
    put(champion(it.world, 1), { x: MIDDLE.x + 300, y: MIDDLE.y })
    it.run(RELICS.grab * 0.9)
    same('not at once', it.world.relics.length, 1)
    it.run(RELICS.grab * 0.2)
    same('then the one who stayed', it.player(0).relics, 1)
  },

  'of two teammates as near, which one gets it is mirrored for the other Team': () => {
    const got = ([0, 1] as const).map((team) => {
      const it = standing('strong', MIDDLE, [person(0), person(0), person(1), person(1)])
      const mine = [...it.world.players.values()].filter((player) => player.team === team)
      mine.forEach((player, i) => put(champion(it.world, player.id), { x: MIDDLE.x + (i ? 20 : -20), y: MIDDLE.y }))
      it.run(RELICS.grab + 0.1)
      const one = mine.find((player) => player.relics > 0)!
      return (champion(it.world, one.id).x - MIDDLE.x) * it.world.teams[team as TeamId].forward > 0
    })
    same('the same as each faces', got[1], got[0])
  },

  'without a free place it stays on the ground, and says why once': () => {
    for (const kind of ['weak', 'strong'] as const) {
      const it = standing(kind)
      for (const gear of ['redGrip', 'twinBlade', 'guardPlate', 'stepBoots'] as const) giveGear(it.world, it.player(0), gear)
      put(champion(it.world, 0), MIDDLE)
      it.run(2)
      same('still there', it.world.relics.length, 1)
      const told = it.player(0).told.map(({ text }) => text)
      same('why', told, [`You can only hold ${SHOP.holds}. Combine or sell some first`])
      it.match.updateSent()
      it.run(2)
      same('only once', it.player(0).told, [])
      it.player(0).gear.pop()
      it.run(RELICS.grab + 0.1)
      same('with room, it goes on', it.world.relics.length, 0)
    }
  },

  'the strong one takes a place, does nothing there, and cannot be sold': () => {
    const it = yard()
    it.player().relics = 1
    champion(it.world, 0).maxHealth = bodyOf('champion').health
    put(champion(it.world, 0), MIDDLE)
    it.match.tick()
    same('nothing', champion(it.world, 0).maxHealth, bodyOf('champion').health)
    for (const gear of ['redGrip', 'twinBlade', 'guardPlate'] as const) same(gear, giveGear(it.world, it.player(), gear), null)
    check('no fourth', giveGear(it.world, it.player(), 'stepBoots') !== null)
    same('the browser counts it too', whyNotGear(shopperFrom(knownFrom(it.match.view(BLUE), it.world.map)), 'quickBand'), `You can only hold ${SHOP.holds}. Combine or sell some first`)
    same('and still carried', it.player().relics, 1)
  },

  'it falls where its Champion falls, for anyone, and stays there': () => {
    const it = standing('strong', { x: 900, y: 700 })
    it.world.relics = []
    it.player(0).relics = 1
    put(champion(it.world, 0), { x: 700, y: 640 })
    it.kill(0)
    same('there', it.world.relics.map(({ x, y }) => [x, y]), [[700, 640]])
    same('and carried no more', it.player(0).relics, 0)
    it.run(120)
    same('still', it.world.relics.length, 1)
    put(champion(it.world, 1), { x: 700, y: 640 })
    it.run(RELICS.grab + 0.1)
    same('the other Team has it', it.player(1).relics, 1)
  },

  'it never ends up in solid ground, whatever stands or is built there': () => {
    const it = standing('strong', { x: 900, y: 700 })
    const { world } = it
    const tile = world.map.tile
    const at = { x: 22.5 * tile, y: 20.5 * tile }
    // its own Team walks through its Walls, and the other can't
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) addBuilding(world, 'wall', 0, BLUE, { x: at.x + x * tile, y: at.y + y * tile })
    world.relics = []
    it.player(0).relics = 1
    put(champion(world, 0), at)
    it.kill(0)
    const open = (): boolean => canStand(world.terrain, world.relics[0]!, Math.max(...HEROES.map((hero) => bodyOf(hero).radius)))
    check('beside the Walls', open() && distance(world.relics[0]!, at) < tile * 3)
    const { x, y } = world.relics[0]!
    addBuilding(world, 'wall', 1, RED, { x: (Math.floor(x / tile) + 0.5) * tile, y: (Math.floor(y / tile) + 0.5) * tile })
    it.match.tick()
    check('and off what is built on it', open() && distance(world.relics[0]!, { x, y }) < tile * 4)
  },

  'beside its own Core it goes in by itself, for good, and opens top Gear for the whole Team without the steel': () => {
    const it = yard([person(0), person(0), person(1)])
    const { world } = it
    it.player(0).relics = 1
    it.run(0.1)
    same('in', [it.player(0).relics, world.teams[0].relics, world.teams[1].relics], [0, 1, 0])
    for (const id of GEAR_IDS) same(id, [openedBy(id, true), openedBy(id)], [{}, GEAR[id].tier === 'top' ? { steel: 20 } : {}])
    it.stand('forge', it.spot(1, 1))
    Object.assign(world.teams[0].goods, { planks: 200, iron: 200, plates: 50, weapons: 50, steel: 0 })
    for (const id of [0, 1]) {
      it.player(id).gold = 9000
      for (const gear of ['redGrip', 'guardPlate'] as const) giveGear(it.world, it.player(id), gear)
      same('without steel', it.ask({ type: 'buyGear', gear: 'emberShell' }, id), [])
    }
    same('no steel used', world.teams[0].goods.steel, 0)
    const army = addBody(world, 'grunt', 0, BLUE, MIDDLE)
    same('nothing for the army', army.maxHealth, bodyOf('grunt').health)
    put(champion(world, 2), { x: MIDDLE.x, y: 100 })
    it.player(2).relics = 1
    it.run(1)
    same('not from far away', [it.player(2).relics, world.teams[1].relics], [1, 0])
  },

  'nobody can take one out of a Core, and it outlives whoever brought it': () => {
    const it = standing('strong')
    it.world.relics = []
    it.world.teams[0].relics = 1
    it.kill(0)
    it.run(30)
    same('still in', [it.world.teams[0].relics, it.world.relics.length], [1, 0])
  },

  'a carrier who leaves the match still has it, and a computer player brings it home for them': () => {
    const world = openWorld()
    const bare = matchFrom(world)
    const match: Match = withComputers(bare, [person(0), person(1)], 'normal', 5)
    world.players.get(BLUE)!.relics = 1
    champion(world, 1).readyAt = Infinity
    put(champion(world, 0), MIDDLE)
    match.setConnected(BLUE, false)
    for (let i = 0; i < ticks(5); i++) match.tick()
    same('at first it waits, for a reload', [world.players.get(BLUE)!.relics, world.relics.length], [1, 0])
    for (let i = 0; i < ticks(40) && !world.teams[0].relics; i++) match.tick()
    same('home', world.teams[0].relics, 1)
  },

  'a Team sees a weak one with its Camp, and it stays marked as last seen until the Team sees it gone': () => {
    const world = createWorld(5, [person(0), person(1)])
    world.waves.nextAt = Infinity
    const it = playing(world)
    const relic = [...world.relics].sort((a, b) => distance(a, champion(world, 0)) - distance(b, champion(world, 0)))[0]!
    const shown = () => it.match.view(BLUE).relics.map(({ kind, x, y, guarded, inSight }) => [kind, x, y, guarded, inSight])
    for (const id of [0, 1]) Object.assign(champion(world, id), { maxHealth: 1e9, health: 1e9, readyAt: Infinity })
    same('nobody is told', [shown(), it.match.view(RED).relics], [[], []])
    const { x, y } = relic
    const home = { x: champion(world, 0).x, y: champion(world, 0).y }
    put(champion(world, 0), { x: x + 200, y })
    it.match.tick()
    check('in sight', canSeePoint(world.map, world.teams[0], relic))
    same('shown at it', shown(), [['weak', x, y, true, true]])
    put(champion(world, 0), home)
    it.match.tick()
    same('and remembered', shown(), [['weak', x, y, true, false]])
    const { camps } = world
    const camp = camps.find(({ at }) => distance(at, relic) < 1)!
    for (const id of camp.monsters) world.entities.delete(id)
    put(champion(world, 1), relic)
    it.run(RELICS.grab + 0.5)
    same('taken by the other Team', it.player(1).gear.length, 1)
    same('which this one has not seen', shown(), [['weak', x, y, true, false]])
    put(champion(world, 1), { x: MIDDLE.x, y: 60 })
    put(champion(world, 0), { x: x + 100, y })
    it.match.tick()
    same('until it looks', shown(), [])
  },

  'which Camp has one, and what happens to one out of sight, changes not one byte of what the other Team is sent': () => {
    const views = (act: (it: ReturnType<typeof playing>) => void): string => {
      const it = standing('strong', { x: 900, y: 700 })
      it.world.relics = []
      const sent: string[] = []
      put(champion(it.world, 0), { x: 60, y: 700 })
      put(champion(it.world, 1), { x: worldSize(it.world.map).width - 60, y: 700 })
      act(it)
      for (let i = 0; i < 90; i++) {
        it.match.tick()
        sent.push(JSON.stringify(it.match.view(RED)))
      }
      return sent.join('\n')
    }
    const quiet = views(() => {})
    same('a weak one in a Camp', views((it) => { putRelic(it.world, 'weak', { x: 500, y: 300 }, true) }) === quiet, true)
    same('grabbed', views((it) => { putRelic(it.world, 'weak', { x: 60, y: 700 }) }) === quiet, true)
    same('carried', views((it) => { it.player(0).relics = 1 }) === quiet, true)
    same('in the Core', views((it) => { it.world.teams[0].relics = 1 }) === quiet, true)
    check('and in sight it would', views((it) => { putRelic(it.world, 'weak', { x: worldSize(it.world.map).width - 160, y: 700 }) }) !== quiet)
  },

  'whoever sees the place sees the grab fill up, and whoever sees the carrier sees what it carries': () => {
    const it = standing('strong')
    put(champion(it.world, 0), MIDDLE)
    put(champion(it.world, 1), { x: MIDDLE.x + 200, y: MIDDLE.y })
    it.run(0.5)
    const [mine, theirs] = [BLUE, RED].map((id) => it.match.view(id).relics[0]!)
    same('the same for both', theirs, mine)
    same('of whose', [mine!.grab!.team, Object.keys(mine!.grab!).sort()], [0, ['since', 'team']])
    it.run(1)
    const seen = () => it.match.view(RED).entities.find((e) => e.id === champion(it.world, 0).id)?.relics
    same('carried', seen(), 1)
    put(champion(it.world, 1), { x: MIDDLE.x, y: 60 })
    it.match.tick()
    same('out of sight', seen(), undefined)
  },

  'computer players fetch the weak one they have seen, and the strong one, and carry it home': () => {
    const world = openWorld([{ ...person(0), ai: true }, { ...person(1), ai: true }])
    const match = withComputers(matchFrom(world), [{ team: 0, ai: true, lean: 'hero' }, { team: 1, ai: true, lean: 'army' }], 'normal', 3)
    world.teams[1].size = 1
    champion(world, 1).readyAt = Infinity
    const core = world.entities.get(world.teams[0].core)!
    const weak = putRelic(world, 'weak', { x: core.x + 330, y: core.y })
    for (let i = 0; i < ticks(40) && world.relics.includes(weak); i++) match.tick()
    same('the weak one', world.players.get(BLUE)!.gear.some(({ gear }) => gear === 'weakRelic'), true)
    const strong = putRelic(world, 'strong', { x: core.x + 330, y: core.y + 60 })
    for (let i = 0; i < ticks(60) && !world.teams[0].relics; i++) match.tick()
    same('the strong one', [world.relics.includes(strong), world.teams[0].relics], [false, 1])
  },

  'computer players that choose alike are as good at Relics on either side': () => {
    const setup = ([0, 1] as const).map((team) => ({ ...person(team), ai: true, lean: 'hero' as const }))
    const world = createWorld(4, setup)
    world.bigMonster.backAt = Infinity
    noFinds(world)
    const match = withComputers(matchFrom(world), setup, 'normal', 4, true)
    const { width, height } = worldSize(world.map)
    const where = (team: TeamId): string[] => [...world.entities.values()].filter((e) => e.team === team)
      .map((e) => `${e.kind} ${(team ? width - e.x : e.x).toFixed(2)} ${(team ? height - e.y : e.y).toFixed(2)}`).sort()
    for (let i = 0; i < ticks(120); i++) match.tick()
    same('both found their weak one', [...world.players.values()].map(({ gear }) => gear.some((it) => it.gear === 'weakRelic')), [true, true])
    strongAppears(world)
    for (let i = 0; i < 60; i++) {
      for (let j = 0; j < ticks(1); j++) match.tick()
      same(`mirrored after ${i + 1} s`, where(1), where(0))
    }
  },

  'a computer player goes after whoever carries it off': () => {
    const world = openWorld([{ ...person(0), ai: true }, person(1)])
    const match = withComputers(matchFrom(world), [{ team: 0, ai: true, lean: 'hero' }, { team: 1, ai: false }], 'normal', 3)
    const [me, thief] = [champion(world, 0), champion(world, 1)]
    put(me, { x: MIDDLE.x - 200, y: MIDDLE.y })
    put(thief, { x: MIDDLE.x - 50, y: MIDDLE.y })
    thief.readyAt = Infinity
    world.players.get(RED)!.relics = 1
    for (let i = 0; i < ticks(2); i++) match.tick()
    same('at them', me.task, { do: 'attack', target: thief.id })
  },
}

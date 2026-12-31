// Waves: neutral monsters that attack both bases at set times.

import { TEAMS, ticks, type EntityId, type PlayerId, type Point, type TeamId } from '../src/sim/basics.ts'
import { withComputers } from '../src/ai/computers.ts'
import { bodyOf, BODIES, type BodyKind } from '../src/sim/content/kinds.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { WAVES } from '../src/sim/content/waves.ts'
import { worldSize } from '../src/sim/map/shape.ts'
import { matchFrom, type Match } from '../src/sim/match.ts'
import { sendWave, waveSize } from '../src/sim/systems/waves.ts'
import { tickVision } from '../src/sim/systems/vision.ts'
import { addBody, addBuilding, createWorld, fromCore, type Body, type Building, type World } from '../src/sim/world.ts'
import { away, champion, check, MIDDLE, near, openWorld, person, put, same, type Scenarios } from './harness.ts'

const BLUE = 0 as PlayerId
const RED = 1 as PlayerId

const raiders = (world: World, team?: TeamId): Body[] =>
  [...world.entities.values()].filter((it): it is Body => it.shape === 'body' && it.wave !== null && (team === undefined || it.wave.team === team))
const kindsOf = (bodies: readonly Body[]): BodyKind[] => bodies.map(({ kind }) => kind).sort()
const run = (match: Match, seconds: number, until: () => boolean = () => false): void => {
  for (let i = 0; i < ticks(seconds) && !until(); i++) match.tick()
}
const coreOf = (world: World, team: TeamId): Building => world.entities.get(world.teams[team].core) as Building

/** Open ground with nobody on it, just before the wave after this many. */
function empty(sent = 0): { world: World; match: Match } {
  const world = openWorld()
  for (const player of [0, 1]) world.entities.delete(champion(world, player).id)
  world.tick = ticks(WAVES.first + WAVES.every * sent) - 1
  world.waves = { nextAt: world.tick + 1, sent }
  world.bigMonster.backAt = Infinity
  // nobody comes back
  for (const player of world.players.values()) player.respawnAt = Infinity
  return { world, match: matchFrom(world) }
}

/** One monster of a wave, by itself. */
function raider(world: World, kind: BodyKind, at: Point, team: TeamId = 0): Body {
  const body = addBody(world, kind, null, null, at)
  body.wave = { team, restUntil: 0, breaking: null }
  return body
}

export const waves: Scenarios = {
  'the first wave comes at 4:00, and another every 4 minutes': () => {
    const { world, match } = empty()
    world.tick = ticks(238)
    run(match, 1.9)
    same('not yet', raiders(world).length, 0)
    run(match, 0.2)
    check('here', raiders(world).length > 0)
    for (const it of raiders(world)) world.entities.delete(it.id)
    world.tick = ticks(479)
    run(match, 0.9)
    same('not yet', raiders(world).length, 0)
    run(match, 0.2)
    check('the second', raiders(world).length > 0)
  },

  'both Teams get the same monsters at the same moment, turned half round': () => {
    for (const sent of [0, 1, 4]) {
      const { world, match } = empty(sent)
      match.tick()
      const { width, height } = worldSize(world.map)
      const places = (team: TeamId): string[] => raiders(world, team)
        .map(({ kind, x, y, health }) => `${kind} ${(team ? width - x : x).toFixed(3)} ${(team ? height - y : y).toFixed(3)} ${health}`).sort()
      check('there are some', places(0).length > 0)
      same(`after ${sent}`, places(1), places(0))
    }
  },

  'they come from one side of the map and then the other': () => {
    const sides = [0, 1, 2].map((sent) => {
      const { world, match } = empty(sent)
      match.tick()
      return raiders(world, 0)[0]!.y < MIDDLE.y
    })
    same('by turns', [sides[0] !== sides[1], sides[0] === sides[2]], [true, true])
  },

  'each wave is bigger, up to a most, and grows faster in bigger Teams. The first is the same for all': () => {
    const count = (sent: number, size: number, kind: string): number => waveSize(sent, size).find((it) => it.kind === kind)!.count
    for (const { kind, first, most } of WAVES.monsters) {
      for (const size of [1, 3, 5]) same(`the first ${kind}s`, count(0, size, kind), first)
      check('bigger', count(1, 1, kind) > count(0, 1, kind) && count(2, 1, kind) > count(1, 1, kind))
      check('faster', count(2, 3, kind) > count(2, 1, kind))
      same('no more than', count(500, 5, kind), most)
    }
    const { world, match } = empty(3)
    match.tick()
    const beast = raiders(world).find((it) => it.kind === 'beast')!
    near('and stronger, as every monster gets', beast.maxHealth, BODIES.beast.health * (1 + 960 / TUNING.monsters.growOver), 0.1)
  },

  'a wave walks to its Core and attacks it': () => {
    for (const sent of [0, 1]) {
      const { world, match } = empty(sent)
      match.tick()
      for (const team of TEAMS) coreOf(world, team).readyAt = Infinity
      run(match, 35)
      for (const team of TEAMS) {
        const core = coreOf(world, team)
        check(`Team ${team} hurt`, core.health < core.maxHealth)
        check('all there', raiders(world, team).every((it) => away(it, core) < 260))
      }
    }
  },

  'with nobody defending, the first wave costs a building and the third the match': () => {
    const first = empty()
    const house = addBuilding(first.world, 'house', 0, BLUE, fromCore(first.world, 0, 330, -200))
    run(first.match, 90)
    check('the house fell', !first.world.entities.has(house.id))
    same('the Core held', first.world.winner, null)
    same('and shot them all', raiders(first.world, 0).length, 0)
    const third = empty(2)
    third.match.tick()
    // someone holds Red's
    for (const it of raiders(third.world, 1)) third.world.entities.delete(it.id)
    run(third.match, 120)
    same('Red wins', third.world.winner, 1)
  },

  'a Champion and four Grunts beat the first wave, without the Core': () => {
    for (const team of TEAMS) {
      const world = openWorld()
      world.tick = ticks(WAVES.first) - 1
      world.waves.nextAt = world.tick + 1
      const match = matchFrom(world)
      const owner = team as number as PlayerId
      for (const side of TEAMS) coreOf(world, side).readyAt = Infinity
      put(champion(world, team), fromCore(world, team, 330, -330))
      for (let i = 0; i < 4; i++) addBody(world, 'grunt', team, owner, fromCore(world, team, 370, -390 + i * 30))
      tickVision(world)
      run(match, 90)
      same(`Team ${team}: beaten`, raiders(world, team).length, 0)
      check('the Champion lives', world.players.get(owner)!.stats.deaths === 0)
    }
  },

  'a kill pays as any monster does: the split, once': () => {
    const world = openWorld([person(0), person(0), person(1)])
    const match = matchFrom(world)
    const it = raider(world, 'beast', MIDDLE)
    const before = world.players.get(BLUE)!.gold
    world.hits.push({ victim: it.id, amount: 1e6, team: 0, player: BLUE, by: champion(world, 0).id, byKind: 'champion' })
    match.tick()
    const all = BODIES.beast.value * TUNING.xp.killTimesValue
    near('the killer', world.players.get(BLUE)!.xp, all * 0.75, 1e-6)
    near('a teammate', world.players.get(1 as PlayerId)!.xp, all * 0.25, 1e-6)
    near('gold', world.players.get(BLUE)!.gold - before, BODIES.beast.value * TUNING.income.killTimesValue * 0.75, 0.1)
  },

  'it turns on whoever comes near or hits it, and then goes on': () => {
    const { world, match } = empty()
    world.waves.nextAt = Infinity
    const beast = raider(world, 'beast', MIDDLE)
    const near = addBody(world, 'grunt', 0, BLUE, { x: MIDDLE.x - 100, y: MIDDLE.y })
    near.health = 1
    near.readyAt = Infinity
    run(match, 3)
    check('killed it', !world.entities.has(near.id))
    run(match, 25)
    check('went on', away(beast, coreOf(world, 0)) < 300 || !world.entities.has(beast.id))
  },

  'after breaking something far from where it turned aside, it still turns on whoever comes near': () => {
    const { world, match } = empty()
    world.waves.nextAt = Infinity
    const beast = raider(world, 'beast', MIDDLE)
    beast.post = { x: MIDDLE.x + WAVES.leash + 50, y: MIDDLE.y }
    beast.target = 1 as EntityId // gone
    const grunt = addBody(world, 'grunt', 0, BLUE, { x: MIDDLE.x - 100, y: MIDDLE.y })
    grunt.readyAt = Infinity
    run(match, 1)
    same('the Grunt', beast.target, grunt.id)
  },

  'nobody can lead a wave away': () => {
    const { world, match } = empty()
    world.waves.nextAt = Infinity
    coreOf(world, 0).readyAt = Infinity
    const beast = raider(world, 'beast', { x: MIDDLE.x - 200, y: MIDDLE.y })
    const runner = addBody(world, 'outrider', 1, RED, { x: beast.x + 60, y: beast.y })
    runner.readyAt = Infinity
    let furthest = beast.x
    run(match, 60, () => {
      // always just ahead of it, toward the other base
      put(runner, { x: beast.x + 70, y: beast.y })
      runner.health = runner.maxHealth
      furthest = Math.max(furthest, beast.x)
      return false
    })
    check(`no further than its leash: ${furthest - MIDDLE.x + 200}`, furthest < MIDDLE.x - 200 + WAVES.leash + 10)
    check('and it got nearer all the same', away(beast, coreOf(world, 0)) < 400)
  },

  'it goes round a building it can go round, and breaks in where there is no way': () => {
    for (const team of TEAMS) {
      const { world, match } = empty()
      world.waves.nextAt = Infinity
      const core = coreOf(world, team)
      core.readyAt = Infinity
      core.maxHealth = core.health = 1e6
      // a ring of Walls, two tiles out
      const walls: Building[] = []
      for (let dx = -4; dx < 4; dx++) for (let dy = -4; dy < 4; dy++)
        if (dx === -4 || dx === 3 || dy === -4 || dy === 3) walls.push(addBuilding(world, 'wall', team, null, { x: core.x + (dx + 0.5) * 40, y: core.y + (dy + 0.5) * 40 }))
      const brute = raider(world, 'brute', fromCore(world, team, 500, 0), team)
      run(match, 90, () => core.health < core.maxHealth)
      check('it got in', core.health < core.maxHealth)
      const broken = walls.filter((wall) => !world.entities.has(wall.id)).length
      check(`through ${broken} Walls`, broken >= 1 && broken <= 2)
      check('and lives', world.entities.has(brute.id))
    }
    const { world, match } = empty()
    world.waves.nextAt = Infinity
    const core = coreOf(world, 0)
    core.readyAt = Infinity
    const wall = [-1, 0, 1].map((dy) => addBuilding(world, 'wall', 0, null, { x: core.x + 300, y: core.y + (dy + 0.5) * 40 }))
    raider(world, 'beast', fromCore(world, 0, 500, 0))
    run(match, 20)
    check('round', core.health < core.maxHealth && wall.every((it) => it.health === it.maxHealth))
  },

  'rocks and a Wall between them do not stop it either': () => {
    const { world, match } = empty()
    world.waves.nextAt = Infinity
    const core = coreOf(world, 0)
    core.readyAt = Infinity
    // a line right across the map, with one gap far from the straight way
    const x = 25
    world.map.rocks = [{ x, y: 0, w: 1, h: 8 }, { x, y: 9, w: 1, h: world.map.height - 9 }]
    const wall = addBuilding(world, 'wall', 0, null, { x: (x + 0.5) * 40, y: 8.5 * 40 })
    raider(world, 'beast', fromCore(world, 0, 800, 0))
    run(match, 90, () => core.health < core.maxHealth)
    check('through the gap', core.health < core.maxHealth && !world.entities.has(wall.id))
  },

  'it never touches Belts, so it cannot empty them': () => {
    const { world, match } = empty()
    world.waves.nextAt = Infinity
    const core = coreOf(world, 0)
    core.readyAt = Infinity
    const belts = Array.from({ length: 8 }, (_, i) => addBuilding(world, 'belt', 0, BLUE, { x: core.x + 100 + i * 40, y: core.y + 20 }))
    for (let i = 0; i < 3; i++) raider(world, 'beast', { x: core.x + 450, y: core.y + i * 25 })
    run(match, 20)
    check('at the Core', core.health < core.maxHealth)
    check('Belts whole', belts.every((belt) => belt.health === belt.maxHealth))
  },

  'waves, Camps and the big monster leave each other alone': () => {
    const { world, match } = empty()
    world.waves.nextAt = Infinity
    const [guard, passing] = [addBody(world, 'beast', null, null, MIDDLE), raider(world, 'beast', { x: MIDDLE.x + 40, y: MIDDLE.y })]
    const grunt = addBody(world, 'grunt', 0, BLUE, { x: MIDDLE.x, y: MIDDLE.y - 90 })
    grunt.readyAt = Infinity
    grunt.maxHealth = grunt.health = 1e6
    run(match, 1)
    same('the Camp fights as ever', guard.target, grunt.id)
    put(grunt, { x: 2900, y: 100 })
    run(match, 20)
    check('one went home', away(guard, MIDDLE) < 40)
    check('one went on', away(passing, MIDDLE) > 600 || !world.entities.has(passing.id))
    same('unhurt', guard.health, guard.maxHealth)
  },

  'the Core, Towers and idle Units fight it as they would the other Team, and still leave Camps alone': () => {
    for (const wave of [true, false]) {
      const { world, match } = empty()
      world.waves.nextAt = Infinity
      const core = coreOf(world, 0)
      const make = (at: Point): Body => {
        const it = wave ? raider(world, 'brute', at) : addBody(world, 'brute', null, null, at)
        it.readyAt = Infinity
        return it
      }
      const byCore = make({ x: core.x + 280, y: core.y })
      const tower = addBuilding(world, 'tower', 0, BLUE, { x: 1600, y: 400 })
      const byTower = make({ x: tower.x + 230, y: tower.y })
      const grunt = addBody(world, 'grunt', 0, BLUE, { x: 1600, y: 1600 })
      const byGrunt = make({ x: grunt.x + 200, y: grunt.y })
      byGrunt.stunUntil = Infinity
      byTower.stunUntil = Infinity
      byCore.stunUntil = Infinity
      tickVision(world)
      run(match, 4)
      same('hit', [byCore, byTower, byGrunt].map((it) => it.health < it.maxHealth), [wave, wave, wave])
    }
  },

  'the next wave comes even if the last is still alive': () => {
    const { world, match } = empty()
    for (const team of TEAMS) coreOf(world, team).maxHealth = coreOf(world, team).health = 1e9
    match.tick()
    const first = raiders(world).map((it) => it.id)
    for (const it of raiders(world)) it.maxHealth = it.health = 1e9
    world.tick = ticks(WAVES.first + WAVES.every) - 1
    match.tick()
    check('both', first.every((id) => world.entities.has(id)) && raiders(world).length > first.length * 2)
  },

  'each Team is told 30 seconds before, and shown where only its own comes from': () => {
    const { world, match } = empty()
    world.tick = ticks(WAVES.first - WAVES.warning) - 2
    match.tick()
    same('when the next is due is always known', match.view(BLUE).wave, { number: 1, at: ticks(WAVES.first), coming: null })
    match.tick()
    const [blue, red] = [match.view(BLUE).wave, match.view(RED).wave]
    const { width, height } = worldSize(world.map)
    check('told', blue.coming !== null && red.coming !== null)
    same('turned round', red.coming!.from, { x: width - blue.coming!.from.x, y: height - blue.coming!.from.y })
    run(match, WAVES.warning)
    check('and they come from there', raiders(world, 0).every((it) => away(it, blue.coming!.from) < 260))
    same('still shown', match.view(BLUE).wave.coming, blue.coming)
    same('and the next is known', match.view(BLUE).wave.at, ticks(WAVES.first + WAVES.every))
    for (const it of raiders(world)) world.entities.delete(it.id)
    run(match, WAVES.shownFor + 1)
    same('not for ever', match.view(BLUE).wave.coming, null)
  },

  'a computer player waits for a wave where it comes from, and beats it': () => {
    // maps where nothing calls the army out just then
    for (const seed of [3, 6]) {
      const setup = [{ name: 'AI', team: 0 as TeamId, ai: true }, { name: 'AI', team: 1 as TeamId, ai: true }]
      const world = createWorld(seed, setup)
      const match = withComputers(matchFrom(world), setup, 'normal', seed)
      const play = (seconds: number): void => { for (let i = 0; i < ticks(seconds); i++) match.tick() }
      play(WAVES.first - 1)
      const from = match.view(BLUE).wave.coming!.from
      const core = coreOf(world, 0)
      const home = [...world.entities.values()].filter((it) => it.owner === BLUE && it.shape === 'body' && bodyOf(it.kind).role === 'army' && away(it, core) < 500)
      check(`map ${seed}: Units at home`, home.length > 0)
      // the rally point is ahead of the Core, and this is well to the side
      check(`map ${seed}: on that side`, home.every((it) => (it.y - core.y) * Math.sign(from.y - core.y) > 60))
      play(80)
      for (const team of TEAMS) {
        same(`map ${seed}: Team ${team} beat it`, raiders(world, team).length, 0)
        check('and still has its Core', coreOf(world, team).health > 0)
      }
    }
  },

  'and does not take a Camp near its base for a wave': () => {
    const world = openWorld([{ name: 'AI', team: 0, ai: true }, person(1)])
    world.waves.sent = 1
    const at = fromCore(world, 0, 590, 0)
    world.map.camps = [{ kind: 'beasts2', x: Math.floor(at.x / 40), y: Math.floor(at.y / 40) }]
    const beast = addBody(world, 'beast', null, null, { x: (Math.floor(at.x / 40) + 0.5) * 40, y: (Math.floor(at.y / 40) + 0.5) * 40 })
    beast.maxHealth = beast.health = 1e6
    const mate = addBody(world, 'grunt', 0, BLUE, fromCore(world, 0, 420, 60))
    const match = withComputers(matchFrom(world), [{ team: 0, ai: true }, { team: 1, ai: false }], 'normal', 4)
    for (let i = 0; i < ticks(8); i++) match.tick()
    same('it stays', (world.entities.get(mate.id as EntityId) as Body).task.do, 'idle')
  },

  'sending a wave needs no Camps or Players on the map': () => {
    const { world } = empty()
    sendWave(world)
    same('alike', kindsOf(raiders(world, 0)), kindsOf(raiders(world, 1)))
  },
}

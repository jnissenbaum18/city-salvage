// The monster lord's match (Peter, 31 Dec): with Roles, on a map with crossings. A Lair on each side, minions, a little boss, and himself.

import { distance, TEAMS, ticks, type EntityId, type PlayerId, type Point, type TeamId } from '../src/sim/basics.ts'
import { withComputers } from '../src/ai/computers.ts'
import { AI } from '../src/ai/tuning.ts'
import { bossClock, bossNotes } from '../src/client/boss-marks.ts'
import { groundSays, spotAt } from '../src/client/details.ts'
import { bodyOf, type BodyKind } from '../src/sim/content/kinds.ts'
import { LORD, MINION } from '../src/sim/content/lord.ts'
import { BIG_FROM } from '../src/sim/content/map.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { WAVES } from '../src/sim/content/waves.ts'
import { surveyMap } from '../src/sim/map/generate.ts'
import { walkFrom } from '../src/sim/map/lord-places.ts'
import { matchFrom } from '../src/sim/match.ts'
import { createRandom } from '../src/sim/random.ts'
import { actOn } from '../src/server/dev/acts.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { landOf, mapWith } from '../src/sim/shared/land.ts'
import { inLair, whyNotPlace } from '../src/sim/shared/placement.ts'
import { createTerrain } from '../src/sim/shared/standing.ts'
import { bigMonsterBonus, littleBossBonus, worthOf } from '../src/sim/shared/worth.ts'
import { sendWave, waveFrom, waveSize } from '../src/sim/systems/waves.ts'
import type { View } from '../src/sim/view.ts'
import { addBody, createWorld, refreshTerrain, type Body, type World } from '../src/sim/world.ts'
import { champion, check, near, noFinds, noGates, openWorld, person, put, same, type Scenarios } from './harness.ts'

const ROLES = ['hero', 'army', 'engineer'] as const
const setup = TEAMS.flatMap((team) => ROLES.map((role) => ({ name: role, team, role, ai: false })))
const [BLUE, RED] = [0, 3] as [PlayerId, PlayerId]
const MAPS = 12

const bodies = (world: World, wanted: (it: Body) => boolean): Body[] => [...world.entities.values()].filter((it): it is Body => it.shape === 'body' && wanted(it))
const minions = (world: World, team: TeamId): Body[] => bodies(world, (it) => it.kind === MINION && it.wave?.team === team)
const raiders = (world: World, team: TeamId): Body[] => bodies(world, (it) => it.kind !== MINION && it.wave?.team === team)

/** A 3v3 where nobody hurts anybody: only when and where they come is left. Camps are empty. */
function quiet(seed = 1, change: (world: World) => void = () => {}) {
  const world = createWorld(seed, setup)
  noFinds(world)
  world.camps = []
  change(world)
  const match = matchFrom(world)
  const lord = world.lord!
  /** Nobody is ever hit, and what set out doesn't pile up on the Cores. */
  const run = (seconds: number, every: () => void = () => {}): void => {
    for (let i = 0; i < ticks(seconds); i++) {
      for (const it of world.entities.values()) it.readyAt = Infinity
      match.tick()
      every()
    }
  }
  /** Straight to a while before `at`, with everything that was due by then. */
  const to = (at: number, keep = false): void => {
    if (!keep) for (const it of bodies(world, (body) => body.wave !== null)) world.entities.delete(it.id)
    world.tick = ticks(at)
    const { minions: due } = lord
    while (due.nextAt <= world.tick) { due.nextAt += ticks(LORD.minions.every); due.sent++ }
    while (world.waves.nextAt <= world.tick) { world.waves.nextAt += ticks(WAVES.every); world.waves.sent++ }
  }
  const fell = (id: EntityId | null, team: TeamId | null): void => {
    const by = team === null ? null : champion(world, team === 0 ? BLUE : RED)
    world.hits.push({ victim: id!, amount: 1e9, team, player: by?.owner ?? null, by: by?.id ?? id!, byKind: by?.kind ?? 'bigMonster' })
    match.tick()
  }
  return { world, match, lord, run, to, fell }
}

const turnedAt = ({ map }: World, { x, y }: Point): Point => ({ x: map.width * map.tile - x, y: map.height * map.tile - y })

function bringHim(game: ReturnType<typeof quiet>): Body {
  game.to(LORD.lord.latest - 1)
  game.run(1)
  const him = game.world.entities.get(game.world.bigMonster.id!)
  if (him?.shape !== 'body') throw new Error("He didn't come")
  return him
}

export const lord: Scenarios = {
  'only with Roles, and only on a map with crossings, whatever its size': () => {
    check('3v3 with Roles', createWorld(1, setup).lord !== null)
    const without = createWorld(1, setup.map((it) => ({ ...it, role: null })))
    same('without Roles', without.lord, null)
    same('and its big monster comes as before', without.bigMonster.backAt, ticks(TUNING.gates.firstBigMonster))
    // one a side, whose map has no river or mountain
    const small = createWorld(1, [{ ...person(0), role: 'hero' as const }, { ...person(1), role: 'hero' as const }])
    same('with Roles but no crossings', [small.lord, small.map.lairs, small.bigMonster.backAt], [null, [], ticks(TUNING.bigMonster.first)])
    same('and what everyone is told', matchFrom(small).view(0 as PlayerId).lord, null)
  },

  'without him a wave sets out from the same places as ever, however few they are': () => {
    const world = openWorld()
    same('no lord', world.lord, null)
    const { across, spacing } = WAVES.rows
    const from = waveFrom(world, 0, 0)
    sendWave(world)
    const first = raiders(world, 0)
    check('fewer than a row', first.length > 0 && first.length < across)
    first.forEach((it, i) => near(`number ${i}`, it.x, from.x + world.teams[0].forward * (i - (across - 1) / 2) * spacing, 0.01))
  },

  'every map has a Lair on each side: out of the way, on open ground, with a way to its own Core, and the same turned round': () => {
    const { lair } = LORD.places
    for (let seed = 0; seed < MAPS; seed++) {
      const { map, gateways } = surveyMap(createRandom(seed), BIG_FROM)
      same('two', map.lairs.length, 2)
      const [ours, theirs] = [map.lairs[0]!, map.lairs[1]!]
      same('turned round', theirs, { x: map.width - 1 - ours.x, y: map.height - 1 - ours.y })
      // with every crossing shut
      const shut = createTerrain({ ...map, thorns: gateways.flatMap(({ tiles }) => tiles.map((tile) => ({ x: tile % map.width, y: Math.floor(tile / map.width), w: 1, h: 1 }))) })
      const core = map.cores[0]!
      const walk = walkFrom(shut, { x: core.x + core.w + 0.5, y: core.y + core.h / 2 })
      const far = walk[ours.y * map.width + ours.x]!
      check(`map ${seed}: a way home that crosses no river, ${far} tiles long`, far >= lair.walk.from && far <= lair.walk.to)
      check('and none from the other', walk[theirs.y * map.width + theirs.x] === Infinity)
      check('away from the crossings', gateways.every((way) => Math.hypot(way.x - ours.x - 0.5, way.y - ours.y - 0.5) >= lair.fromCrossings))
      check('and from Camps', map.camps.every((camp) => Math.hypot(camp.x - ours.x, camp.y - ours.y) >= lair.fromCamps))
      check('no Team starts knowing it', createWorld(seed, setup).teams[0].map.lairs.length === 0)
    }
  },

  'the bosses have a spot each, as far for one Team as for the other, out of sight of the crossings and of the middle': () => {
    const { spot } = LORD.places
    for (let seed = 0; seed < MAPS; seed++) {
      const { map, gateways, spots } = surveyMap(createRandom(seed), BIG_FROM)
      const core = map.cores[0]!
      const walk = walkFrom(createTerrain(map), { x: core.x + core.w + 0.5, y: core.y + core.h / 2 })
      for (const at of [spots!.little, spots!.lord]) {
        const [mine, theirs] = [walk[Math.floor(at.y) * map.width + Math.floor(at.x)]!, walk[(map.height - 1 - Math.floor(at.y)) * map.width + map.width - 1 - Math.floor(at.x)]!]
        near(`map ${seed}: the walk`, mine, theirs, spot.walkApart)
        check('not at a crossing', gateways.every((way) => Math.hypot(way.x - at.x, way.y - at.y) >= spot.fromCrossings))
        check('nor in the middle', Math.hypot(at.x - map.width / 2, at.y - map.height / 2) >= spot.fromMiddle)
      }
      check('not the same one', distance(spots!.little, spots!.lord) >= spot.betweenThem)
    }
  },

  'four minions come out of each Lair at 1:00 and every 30 seconds, stronger as the match goes on, and both sides are the same': () => {
    const { world, run, to, lord } = quiet()
    run(LORD.minions.first - 1)
    same('none yet', minions(world, 0).length, 0)
    run(1)
    const [ours, theirs] = [minions(world, 0), minions(world, 1)]
    same('four each', [ours.length, theirs.length], [LORD.minions.count, LORD.minions.count])
    ours.forEach((it, i) => {
      check('at its Lair', distance(it, lord.lairs[0]) < 90)
      near('turned round', distance(turnedAt(world, it), theirs[i]!), 0, 0.01)
    })
    const early = ours[0]!.maxHealth
    run(LORD.minions.every)
    same('four more', minions(world, 0).length, 2 * LORD.minions.count)
    to(LORD.lord.latest - 65)
    run(LORD.minions.every)
    check('stronger', minions(world, 0)[0]!.maxHealth > early * 1.5)
  },

  "they walk to their own side's Core, from the Lair, by themselves": () => {
    const { world, run } = quiet()
    run(LORD.minions.first)
    const first = TEAMS.map((team) => minions(world, team)[0]!)
    run(60)
    TEAMS.forEach((team) => check(`Team ${team}`, distance(first[team]!, world.entities.get(world.teams[team].core)!) < 200))
  },

  'no more come out while this many are on their way': () => {
    const { world, run } = quiet()
    let most = 0
    run(LORD.minions.first + LORD.minions.every * 8, () => { most = Math.max(most, minions(world, 0).length, minions(world, 1).length) })
    same('and then none', most, LORD.minions.atOnce)
  },

  'the bigger wave comes out of the same Lair, at the times it always did': () => {
    const { world, run, to, lord } = quiet()
    to(WAVES.first - 1)
    run(1)
    const size = waveSize(0, 3).reduce((sum, { count }) => sum + count, 0)
    for (const team of TEAMS) {
      const all = raiders(world, team)
      same('all of it', all.length, size)
      for (const it of all) check('from its Lair', distance(it, lord.lairs[team]) < 200)
    }
  },

  'anyone is paid for a minion by the one split': () => {
    const { world, fell } = quiet()
    const minion = addBody(world, MINION, null, null, { x: 2000, y: 2000 })
    const before = [0, 1, 2].map((id) => world.players.get(id as PlayerId)!.xp)
    fell(minion.id, 0)
    const { xp } = worthOf(MINION)
    ;[2 / 3, 1 / 6, 1 / 6].forEach((share, id) => near(`Player ${id}`, world.players.get(id as PlayerId)!.xp - before[id]!, xp * share, 0.01))
  },

  'the little boss comes at 8:00 to its spot, told to both Teams a minute ahead, and holds its ground': () => {
    const { world, match, run, to, lord } = quiet()
    to(LORD.little.at - LORD.little.warning - 1)
    run(0.5)
    same('nobody is told where', [match.view(BLUE).lord!.spots, match.view(RED).lord!.spots], [{ little: null, lord: null }, { little: null, lord: null }])
    run(1)
    const { little } = match.view(BLUE).lord!.spots
    near('a minute ahead', distance(little!, lord.spots.little), 0, 1)
    same('and the same to both', match.view(RED).lord, match.view(BLUE).lord)
    same('not here yet', lord.little.id, null)
    to(LORD.little.at - 1)
    run(1)
    const boss = world.entities.get(lord.little.id!) as Body
    check('there', distance(boss, lord.spots.little) < 60)
    // somebody who runs from it
    const hero = champion(world, BLUE)
    put(hero, { x: boss.x + 120, y: boss.y })
    run(1)
    same('it goes for whoever is near', boss.target, hero.id)
    put(hero, { x: boss.x + 2000, y: boss.y })
    run(20)
    check('and no further than its leash', distance(boss, lord.spots.little) < 60)
  },

  'beating the little boss gives a share of what the big monster does, and only its bonus against buildings': () => {
    const { world, lord, run, to, fell } = quiet()
    to(LORD.little.at - 1)
    run(1)
    const before = world.players.get(2 as PlayerId)!.gold
    fell(lord.little.id, 0)
    const team = world.teams[0]
    near('gold, and its part of the split', world.players.get(2 as PlayerId)!.gold - before, littleBossBonus().gold + worthOf('littleBoss').gold / 6, 1)
    check('less than half', littleBossBonus().xp < bigMonsterBonus(0).xp / 2)
    same('against buildings', [team.breakingUntil - world.tick, team.breakingTimes], [ticks(TUNING.bigMonster.breaking.seconds), TUNING.bigMonster.breaking.times])
    same('and nothing else', [team.buffUntil, team.trophies, world.teams[1].breakingUntil], [0, 0, 0])
    same('it never comes back', [lord.little.done, lord.little.id], [true, null])
  },

  'dev mode calls up either of them, marked for both Teams at once': () => {
    const { world, match } = quiet()
    const ok = (type: 'littleBoss' | 'bigMonster'): void => same(type, actOn(world, { type }), null)
    ok('littleBoss')
    match.tick()
    for (const id of [BLUE, RED]) check('the little boss', match.view(id).lord!.spots.little !== null && match.view(id).lord!.little.here)
    check('only one at a time', actOn(world, { type: 'littleBoss' }) !== null)
    ok('bigMonster')
    match.tick()
    for (const id of [BLUE, RED]) check('the lord', match.view(id).lord!.spots.lord !== null)
    check('and he ends the rest', world.lord!.over && world.lord!.little.id === null)
  },

  'the lord comes five minutes after the little boss falls, whoever did it': () => {
    const { world, match, lord, run, to, fell } = quiet()
    to(LORD.little.at - 1)
    run(1)
    fell(lord.little.id, 1)
    const { tick } = world
    same('due', world.bigMonster.backAt, tick + ticks(LORD.lord.after))
    same('everyone is told when', [match.view(BLUE).bigMonster.backAt, match.view(RED).bigMonster.backAt], [world.bigMonster.backAt, world.bigMonster.backAt])
    world.tick = world.bigMonster.backAt - 1
    match.tick()
    const him = world.entities.get(world.bigMonster.id!)!
    check('at his own spot', distance(him, lord.spots.lord) < 60)
  },

  'or at 18:00 at the latest, and then the little boss leaves': () => {
    const game = quiet()
    const { world, lord } = game
    game.to(LORD.little.at - 1)
    game.run(1)
    const { id } = lord.little
    check('it still lives', world.entities.has(id!))
    bringHim(game)
    check('gone', !world.entities.has(id!) && lord.little.done)
    same('and nobody was paid', [world.teams[0].breakingUntil, world.teams[1].breakingUntil], [0, 0])
  },

  'once he comes no minion and no wave sets out any more, on either side, and those on their way go on': () => {
    const game = quiet()
    const { world, match } = game
    game.to(LORD.lord.latest - LORD.minions.every - 1)
    game.run(LORD.minions.every)
    const walking = minions(world, 0).length
    check('some are on their way', walking > 0)
    game.run(1)
    check('he is here', world.bigMonster.id !== null)
    const sent = [world.waves.sent, world.lord!.minions.sent]
    game.run(WAVES.every + 40)
    same('nobody else', [world.waves.sent, world.lord!.minions.sent], sent)
    same('they go on', minions(world, 0).length, walking)
    same('and no wave is told of', match.view(BLUE).wave.coming, null)
    same('that is told to all', match.view(RED).lord!.over, true)
  },

  'he is as strong as the big monster is, and never leaves his spot for a base': () => {
    const game = quiet()
    const him = bringHim(game)
    near('health for three a side', him.maxHealth, bodyOf('bigMonster').health * (1 + 2 * TUNING.bigMonster.forEachTeammate), 0.01)
    game.run(60)
    check('there', distance(him, game.lord.spots.lord) < 60)
  },

  'beating him gives the whole Team three minutes of much more damage, and to buildings most of all': () => {
    const game = quiet()
    const { world } = game
    const him = bringHim(game)
    game.fell(him.id, 0)
    const team = world.teams[0]
    same('for three minutes', [team.buffUntil - world.tick, team.breakingUntil - world.tick], [ticks(180), ticks(180)])
    const hits = (victim: Body | 'core'): number => {
      const it = victim === 'core' ? world.entities.get(world.teams[1].core)! : victim
      const [buff, breaking] = [team.buffUntil, team.breakingUntil]
      const hit = (): number => {
        const mine = addBody(world, 'grunt', 0, 1 as PlayerId, { x: it.x + (victim === 'core' ? 110 : 25), y: it.y })
        it.health = it.maxHealth
        for (const other of world.entities.values()) other.readyAt = Infinity
        mine.readyAt = 0
        mine.task = { do: 'attack', target: it.id } as Body['task']
        let took = 0
        for (let i = 0; i < 40 && !took; i++) {
          game.match.tick()
          took = it.maxHealth - it.health
        }
        world.entities.delete(mine.id)
        return took
      }
      const helped = hit()
      Object.assign(team, { buffUntil: 0, breakingUntil: 0 })
      const usual = hit()
      Object.assign(team, { buffUntil: buff, breakingUntil: breaking })
      check('it was hit', usual > 0)
      return helped / usual
    }
    const theirs = addBody(world, 'giant', 1, 4 as PlayerId, { x: world.map.width * 20, y: world.map.height * 20 })
    near('against a Unit', hits(theirs), 1.4, 0.02)
    near('against a building', hits('core'), 2, 0.02)
    check('and the rest of what the big monster gives', world.players.get(0 as PlayerId)!.gold > bigMonsterBonus(0).gold)
  },

  'he comes back six minutes after he falls, stronger, and the minions do not': () => {
    const game = quiet()
    const { world, match } = game
    const first = bringHim(game)
    game.fell(first.id, 1)
    same('due', world.bigMonster.backAt, world.tick + ticks(LORD.lord.back))
    for (const it of bodies(world, (body) => body.wave !== null)) world.entities.delete(it.id)
    world.tick = world.bigMonster.backAt - ticks(35)
    game.run(35)
    const again = world.entities.get(world.bigMonster.id!) as Body
    near('stronger', again.maxHealth, first.maxHealth * TUNING.bigMonster.growHealth, 0.01)
    check('at the same spot', distance(again, game.lord.spots.lord) < 60)
    same('no minions', [...minions(world, 0), ...minions(world, 1)].length, 0)
    check('told to both', match.view(RED).bigMonster.here)
  },

  'what is told of when both are due and where is the same to both Teams, and nothing in it is about a Lair': () => {
    const { world, match, run, lord } = quiet()
    run(1)
    const view = match.view(BLUE)
    same('the same', match.view(RED).lord, view.lord)
    same('no more than this', Object.keys(view.lord!).sort(), ['little', 'minions', 'over', 'spots'])
    for (const { x } of Object.values(lord.lairs)) check('not where', !JSON.stringify(view.lord).includes(String(Math.round(x))))
    check('nothing on the map', !view.land.some(({ is }) => is === 'lair'))
    same('nor does the Team remember one', world.teams[0].map.lairs, [])
  },

  'a Lair is found by seeing it, stays known, and says what it is': () => {
    const { world, match, lord, run } = quiet()
    put(champion(world, BLUE), { x: lord.lairs[0].x + 100, y: lord.lairs[0].y })
    run(0.2)
    put(champion(world, BLUE), { x: 900, y: 3900 })
    run(0.2)
    const known = knownFrom(match.view(BLUE), match.mapFor(BLUE))
    same('its own', known.map.lairs, [world.map.lairs[0]])
    same('not to the other Team', match.view(RED).land.some(({ is }) => is === 'lair'), false)
    same('clicked', spotAt(known, lord.lairs[0])?.is, 'lair')
    same('named', groundSays('lair')!.name, 'Lair')
  },

  'nothing can be built on a Lair': () => {
    const { world, match, lord, run } = quiet()
    put(champion(world, BLUE), { x: lord.lairs[0].x + 60, y: lord.lairs[0].y })
    addBody(world, 'builder', 0, 2 as PlayerId, { x: lord.lairs[0].x + 60, y: lord.lairs[0].y + 40 })
    run(0.2)
    const known = knownFrom(match.view(2 as PlayerId), match.mapFor(2 as PlayerId))
    const { x, y } = world.map.lairs[0]!
    // wherever a Wall may be set down from there
    same('why not', whyNotPlace({ ...known.site(), hands: [lord.lairs[0]] }, 'wall', { x: x + 1, y }), 'Nothing can be built on a Lair')
    for (const [dx, free] of [[3, false], [4, true]] as const) same(`${dx} tiles from its middle`, inLair(world.map, { x: x + dx, y: y - dx }), !free)
  },

  'the clock always shows the next: the little boss, then the lord': () => {
    const game = quiet()
    const { world, match, lord } = game
    const clock = (): [BodyKind, number, boolean] => {
      const { kind, left, here } = bossClock(match.view(BLUE), world.map)
      return [kind, left, here]
    }
    game.to(100)
    game.run(1)
    same('at first', clock(), ['littleBoss', LORD.little.at - 101, false])
    game.to(LORD.little.at - 1)
    game.run(1)
    same('here', clock(), ['littleBoss', 0, true])
    game.to(LORD.lord.latest - LORD.lord.warning)
    game.run(1)
    same('and the lord a minute ahead', clock(), ['bigMonster', LORD.lord.warning - 1, false])
    game.fell(lord.little.id, 0)
    bringHim(game)
    same('he is here', clock(), ['bigMonster', 0, true])
    game.fell(world.bigMonster.id, 0)
    same('and when he returns', clock(), ['bigMonster', LORD.lord.back, false])
  },

  'he says a few words at each turn, once': () => {
    const game = quiet()
    const { match } = game
    const said: string[] = []
    let before: View = match.view(BLUE)
    const step = (): void => {
      const now = match.view(BLUE)
      said.push(...bossNotes(before, now).map(({ text }) => text))
      before = now
    }
    const turn = (at: number): void => { game.to(at - 1); before = match.view(BLUE); game.run(2, step) }
    turn(LORD.minions.first)
    turn(LORD.little.at - LORD.little.warning)
    turn(LORD.little.at)
    game.fell(game.lord.little.id, 0)
    step()
    const due = game.world.bigMonster.backAt / ticks(1)
    turn(due - LORD.lord.warning)
    turn(due)
    game.fell(game.world.bigMonster.id, 1)
    step()
    const again = game.world.bigMonster.backAt / ticks(1)
    turn(again - LORD.lord.warning)
    turn(again)
    const his = said.filter((text) => text.startsWith('Monster lord:'))
    same('in his voice', [his.length, new Set(his).size, said.length], [8, 8, 10])
    check('a few words each', his.every((text) => text.split(' ').length <= 9))
  },

  'a computer Hero fights the minions on its side while they give it Levels, and later leaves them': () => {
    const ai = setup.map((it) => ({ ...it, ai: true }))
    // not on every map: HANDOFF.md, known bugs
    const world = createWorld(5, ai)
    noFinds(world)
    world.camps = []
    const match = withComputers(matchFrom(world), ai, 'normal', 3)
    const hits = new Set<EntityId>()
    for (let i = 0; i < ticks(230); i++) {
      match.tick()
      for (const it of minions(world, 0)) if (it.hitBy === champion(world, BLUE).id) hits.add(it.id)
    }
    // whoever hit it last is all that's kept, so more were fought than this
    check(`it hit ${hits.size}`, hits.size >= LORD.minions.count)
    check('they are only for its first Levels', AI.waves.minionsLater < AI.waves.minions / 4)
  },

  'a strong computer army and its Hero go for whichever boss is here, at its own spot': () => {
    const ai = setup.map((it) => ({ ...it, ai: true }))
    for (const which of ['little', 'lord'] as const) {
      const world = createWorld(5, ai)
      noFinds(world)
      world.camps = []
      noGates(world)
      refreshTerrain(world)
      world.waves.nextAt = world.lord!.minions.nextAt = Infinity
      const inner = matchFrom(world)
      world.tick = ticks(400)
      const core = world.entities.get(world.teams[0].core)!
      for (let i = 0; i < 14; i++) addBody(world, 'giant', 0, 1 as PlayerId, { x: core.x + 220 + (i % 10) * 24, y: core.y - 80 + Math.floor(i / 10) * 24 })
      if (which === 'little') world.lord!.little.at = world.tick + 1
      else world.bigMonster.backAt = world.tick + 1
      // it knows the ground between
      const team = world.teams[0]
      const land = landOf(world.map)
      Object.assign(team, { land, map: mapWith(world.map, 0, land) })
      team.explored.fill(1)
      team.found.fill(1)
      const match = withComputers(inner, ai, 'normal', 5)
      const spot = world.lord!.spots[which]
      const away = (): number => Math.min(...bodies(world, (it) => it.team === 0 && it.owner === 1).map((it) => distance(it, spot)))
      let nearest = away()
      for (let i = 0; i < ticks(240) && nearest > 320; i++) {
        match.tick()
        nearest = Math.min(nearest, away())
      }
      check(`${which}: they came as near as ${Math.round(nearest)}`, nearest <= 320)
    }
  },
}

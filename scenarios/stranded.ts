import { distance, seconds, vec, type PlayerId, type Vec3 } from '../src/sim/basics.ts'
import type { Shout } from '../src/sim/content/index.ts'
import type { GameEvent } from '../src/sim/events.ts'
import { hit, shoot } from '../src/sim/systems/combat.ts'
import { weaponStats } from '../src/sim/systems/gear.ts'
import { addWreckage, countIn, newItem } from '../src/sim/systems/items.ts'
import { addCrew, spawnPracticeTargets } from '../src/sim/systems/stranded.ts'
import type { Crew, Gear, Stranded, Unit, World } from '../src/sim/world.ts'
import { PRACTICE_TARGETS, SHAPES } from '../src/sim/content/index.ts'
import { BALANCE, CREWS, RECIPES, ROLES, STRANDED, WEAPONS } from './shared.ts'

const STRANDED_SIZE = SHAPES.stranded
import { check, dummy, feet, openField, play, same, STRANDED_SHOT, type Person } from './harness.ts'
import { newMatchWorld } from '../src/sim/match.ts'

type M = ReturnType<typeof play>

const membersOf = (world: World, crew: Crew) =>
  [...world.entities.values()].filter((e): e is Stranded => e.kind === 'stranded' && e.crew === crew.id)
const machinesOf = (world: World, crew: Crew) =>
  [...world.entities.values()].filter((e): e is Unit => e.kind === 'unit' && e.crew === crew.id)
const provoked = (world: World, crew: Crew) => crew.rushing || world.tick < crew.provokedUntil
const stand = (m: M, p: Person, at: Vec3) => { m.player(p).place = { at: 'foot', body: { position: at, falling: 0, grounded: true } } }
/** Runs a while, keeping every event, since each tick clears the last tick's. */
function runAndHear(m: M, ticks: number): GameEvent[] {
  const heard: GameEvent[] = []
  for (let i = 0; i < ticks; i++) {
    m.run(1)
    heard.push(...m.world.events)
  }
  return heard
}
const said = (events: GameEvent[], line: Shout) => events.some((e) => e.type === 'shout' && e.says === line)
/** As if a player had shot it. */
const shotBy = (m: M, p: Person) => ({ side: 'team' as const, self: { kind: 'player' as const, id: m.player(p).id } })

export const stranded: Record<string, () => void> = {
  'one of the Stranded is a bigger target than a player: hit anywhere up to 2.2 m'() {
    const m = play(['Ana'])
    const target = dummy(m.world, vec(50, 0, 20)) // well away from the Truck
    const heard = (height: number) => {
      shoot(m.world, shotBy(m, m.a), vec(50, height, 0), vec(0, 0, 1), 50, 1)
      return m.world.events.at(-1)
    }
    const hp = target.hp
    heard(2.1)
    check('hit near the top of the head', target.hp < hp)
    heard(2.3)
    check('missed just above it', target.hp === hp - 1)
    m.world.events.length = 0
    const shot = heard(1)
    check('each shot is told to clients, with where it stopped', shot?.type === 'shot' && Math.abs(shot.to.z - (20 - STRANDED_SIZE.radius)) < 0.01)
  },

  'each of the Stranded knows its full health, so the team can see how hurt it is'() {
    const m = play(['Ana'])
    const target = dummy(m.world, vec(50, 0, 20))
    same('unhurt', target.hp, target.maxHp)
    hit(m.world, { kind: 'entity', id: target.id }, 30, shotBy(m, m.a))
    check(`hurt (${target.hp} of ${target.maxHp})`, target.hp < target.maxHp)
    m.run(seconds(1)) // long enough for the team to have looked around
    const told = m.a.view.entities.find((e) => e.id === target.id)
    check('players in sight are told both', told?.kind === 'stranded' && told.hp === target.hp && told.maxHp === target.maxHp)
  },

  'while testing, every player spawns with an assault rifle and rocket launcher after the pistol, loaded and with spare ammunition'() {
    const world = newMatchWorld(openField, 1, [{ id: 'p1' as PlayerId, name: 'Ana' }], true)
    const ana = world.players.get('p1' as PlayerId)!
    const guns = ana.inventory.filter((i): i is Gear => 'id' in i)
    same('slots 1 to 3', guns.map((g) => g.item), ['pistol', 'assaultRifle', 'rocketLauncher'])
    check('loaded', guns.every((g) => g.loaded === WEAPONS[g.item].magazine))
    check('with rockets', countIn(ana.inventory, 'rockets') === 6)
    same('and Stranded to shoot at', [...world.entities.values()].filter((e) => e.kind === 'stranded').length, PRACTICE_TARGETS.length)
    const real = newMatchWorld(openField, 1, [{ id: 'p1' as PlayerId, name: 'Ana' }])
    same('a real match: just the pistol', real.players.get('p1' as PlayerId)!.inventory.filter((i) => 'id' in i).length, 1)
  },

  'practice targets stand in the open around the Truck, and never fight back'() {
    const m = play(['Ana'])
    spawnPracticeTargets(m.world)
    const targets = [...m.world.entities.values()].filter((e): e is Stranded => e.kind === 'stranded')
    same('how many', targets.length, PRACTICE_TARGETS.length)
    check('all near the Truck', targets.every((t) => distance(t.position, m.world.truck.position) < 25))
    const spots = targets.map((t) => ({ ...t.position }))
    m.bringToTruck(m.a)
    for (const t of targets) hit(m.world, { kind: 'entity', id: t.id }, 10, shotBy(m, m.a))
    m.run(seconds(5))
    same('nobody shot back', m.player(m.a).hp, BALANCE.playerHp)
    check('they stayed put', targets.every((t, i) => distance(t.position, spots[i]!) < 0.1))
  },

  'a calm Crew leaves the team alone at a distance, and fights once someone comes close'() {
    const m = play(['Ana'])
    const crew = addCrew(m.world, 'scavengers', vec(0, 0, 90))
    stand(m, m.a, vec(0, 0, 40)) // in plain sight, 50 m from them
    const quiet = runAndHear(m, seconds(5))
    check('left alone', !provoked(m.world, crew) && m.player(m.a).hp === BALANCE.playerHp && !said(quiet, 'contact'))
    stand(m, m.a, vec(0, 0, 62)) // too close
    const loud = runAndHear(m, seconds(5))
    check('now they fight', provoked(m.world, crew) && m.player(m.a).hp < BALANCE.playerHp)
    check('and shout about it', said(loud, 'contact'))
  },

  'hurting one of them provokes the whole Crew, and they go to where the shot came from'() {
    const m = play(['Ana'])
    const crew = addCrew(m.world, 'scavengers', vec(0, 0, 90))
    m.player(m.a).place = { at: 'cab', seat: 'passenger' } // out of harm's way in the Cab, at the Truck
    const rifleman = membersOf(m.world, crew).find((s) => s.role === 'rifleman')!
    const before = distance(rifleman.position, m.world.truck.position)
    hit(m.world, { kind: 'entity', id: rifleman.id }, 10, { side: 'team', self: { kind: 'truck' } })
    check('provoked', provoked(m.world, crew))
    m.run(seconds(8))
    check(`they come for the Truck (${before.toFixed(0)} m, now ${distance(rifleman.position, m.world.truck.position).toFixed(0)} m)`,
      distance(rifleman.position, m.world.truck.position) < before - 15)
  },

  'gunfire near a Crash Site brings them to look'() {
    const m = play(['Ana'])
    const crew = addCrew(m.world, 'scavengers', vec(0, 0, 90))
    const them = membersOf(m.world, crew)
    stand(m, m.a, vec(-75, 0, 90)) // out of sight, but in earshot
    const start = them.map((s) => distance(s.position, feet(m.player(m.a))))
    m.a.hold({ fire: true, pitch: 1.2 })
    const events = runAndHear(m, 10)
    m.a.hold({})
    events.push(...runAndHear(m, seconds(3)))
    check('they heard it', said(events, 'heardSomething') && them.some((s) => s.mind.state !== 'calm'))
    check('and some came closer', them.some((s, i) => distance(s.position, feet(m.player(m.a))) < start[i]! - 5))
  },

  'a Downed Stranded is revived by their Engineer, and finishing one off leaves its gear on a Corpse'() {
    const m = play(['Ana'])
    const crew = addCrew(m.world, 'garrison', vec(0, 0, 90))
    m.player(m.a).place = { at: 'cab', seat: 'passenger' }
    const rifleman = membersOf(m.world, crew).find((s) => s.role === 'rifleman')!
    const away = { side: 'team' as const, self: { kind: 'truck' as const } }
    const events: GameEvent[] = []
    m.run(1)
    hit(m.world, { kind: 'entity', id: rifleman.id }, 9999, away)
    events.push(...m.world.events)
    check('Downed', rifleman.downed !== null)
    events.push(...runAndHear(m, seconds(ROLES.engineer.revives + 6)))
    check('the Engineer got them back up', rifleman.downed === null && rifleman.hp > 0)
    check('with a shout from both', said(events, 'manDown') && said(events, 'reviving'))
    hit(m.world, { kind: 'entity', id: rifleman.id }, 9999, away)
    hit(m.world, { kind: 'entity', id: rifleman.id }, BALANCE.downed.health, away)
    check('finished off', !m.world.entities.has(rifleman.id))
    const corpse = [...m.world.entities.values()].find((e) => e.kind === 'corpse')
    check('their rifle is on the Corpse', corpse?.kind === 'corpse' && corpse.of === null && corpse.contents.some((i) => i.item === 'assaultRifle'))
  },

  'a Downed player can be revived by a teammate who stays beside them'() {
    const m = play(['Ana', 'Ben'])
    const { a, b, run } = m
    stand(m, a, vec(50, 0, 50))
    stand(m, b, vec(51, 0, 50))
    const ana = m.player(a)
    hit(m.world, { kind: 'player', id: ana.id }, 9999, STRANDED_SHOT)
    run(1)
    same('Downed', a.screen, 'downed')
    same('they can do nothing', a.do({ type: 'reload' }), 'You have to be on foot')
    hit(m.world, { kind: 'player', id: ana.id }, 9999, STRANDED_SHOT)
    same('and nothing more can hurt them', ana.place.at, 'downed')
    same('revive', b.do({ type: 'revive', player: ana.id }), null)
    b.hold({ forward: 1 })
    run(5)
    b.hold({})
    same('walking off stops it', m.player(b).reviving, null)
    stand(m, b, vec(51, 0, 50))
    b.do({ type: 'revive', player: ana.id })
    run(seconds(BALANCE.downed.reviveSeconds) + 1)
    same('back up', [a.screen, Math.round(ana.hp)], ['firstPerson', BALANCE.playerHp * BALANCE.downed.revivedHealth])
    same('nobody to revive now', b.do({ type: 'revive', player: ana.id }), "They aren't Downed")
  },

  'the chaingun needs Research, spins up before it fires, cannot be steadied by aiming, and slows you while firing'() {
    same('Research first', RECIPES.chaingun.needs, 'chaingun')
    const m = play(['Ana'])
    const ana = m.player(m.a)
    const gun = newItem(m.world, 'chaingun', 1) as Gear
    ana.inventory.push(gun)
    ana.held = gun.id
    stand(m, m.a, vec(50, 0, 0))
    m.a.hold({ fire: true })
    m.run(seconds(WEAPONS.chaingun.spinUp) - 2)
    same('spinning up', gun.loaded, WEAPONS.chaingun.magazine)
    m.run(seconds(1))
    check('then it fires', gun.loaded < WEAPONS.chaingun.magazine - 10)
    check('from the hip only', !weaponStats(gun).aims)
    const from = { ...feet(ana) }
    m.a.hold({ fire: true, forward: 1 })
    m.run(seconds(1))
    const firing = distance(from, feet(ana))
    check(`slower while firing (${firing.toFixed(1)} m in a second)`, Math.abs(firing - BALANCE.walkSpeed * WEAPONS.chaingun.walking) < 0.3)
  },

  'the Stranded walk into the back of the Truck to get at someone inside'() {
    const m = play(['Ana'])
    const { world } = m
    const ana = m.player(m.a)
    ana.hp = 1e9 // so they keep at it
    m.player(m.a).place = { at: 'foot', body: { position: vec(0.7, 1, -0.7), falling: 0, grounded: true, aboard: { x: 0.7, z: -0.7 } } }
    const crew = addCrew(world, 'scavengers', vec(0, 0, -30))
    for (const machine of machinesOf(world, crew)) world.entities.delete(machine.id)
    hit(world, { kind: 'entity', id: membersOf(world, crew)[0]!.id }, 1, shotBy(m, m.a))
    let boarded = false
    for (let i = 0; i < seconds(20) && !boarded; i++) {
      m.run(1)
      boarded = membersOf(world, crew).some((s) => s.body.aboard !== undefined)
    }
    check('one of them climbed in at the open end', boarded)
  },

  'their Robots strip Wreckage into the Stash, and a machine destroyed is never replaced'() {
    const m = play(['Ana'])
    const { world } = m
    const crew = addCrew(world, 'scavengers', vec(0, 0, 90))
    addWreckage(world, 'car', [{ item: 'metalIngots', count: 30 }], vec(0, 0, 120))
    const stash = () => { const e = world.entities.get(crew.stash!); return e?.kind === 'item' ? countIn(e.contents, 'metalIngots') : 0 }
    const start = stash()
    m.run(seconds(60))
    check(`more in the Stash (${start} then ${stash()})`, stash() > start)
    const robots = machinesOf(world, crew).filter((u) => u.unit === 'robot')
    hit(world, { kind: 'entity', id: robots[0]!.id }, 9999, { side: 'team', self: { kind: 'truck' } })
    m.run(seconds(30))
    same('one Robot fewer, for good', machinesOf(world, crew).filter((u) => u.unit === 'robot').length, robots.length - 1)
  },

  'an Engineer in a fight puts up a Sentry, which fires while its Crew is provoked'() {
    const m = play(['Ana'])
    const { world } = m
    const crew = addCrew(world, 'garrison', vec(0, 0, 70))
    const ana = m.player(m.a)
    ana.hp = 1e9
    stand(m, m.a, vec(0, 0, 45))
    const events = runAndHear(m, seconds(12))
    const sentry = [...world.entities.values()].find((e) => e.kind === 'sentry' && e.crew === crew.id)
    check('a Sentry', sentry !== undefined && said(events, 'buildingCover'))
    check('firing', sentry?.kind === 'sentry' && sentry.ammo < STRANDED.sentry.ammo)
  },

  'a calm Crew picks up what lies near its Crash Site, and puts Salvage in its Stash'() {
    const m = play(['Ana'])
    const { world } = m
    const crew = addCrew(world, 'scavengers', vec(0, 0, 90))
    for (const machine of machinesOf(world, crew)) world.entities.delete(machine.id)
    const id = 99_999 as never
    world.entities.set(id, { kind: 'item', id, position: vec(10, 0, 100), contents: [{ item: 'metalIngots', count: 25 }, { item: 'bullets', count: 50 }] })
    const stash = () => { const e = world.entities.get(crew.stash!); return e?.kind === 'item' ? countIn(e.contents, 'metalIngots') : 0 }
    const start = stash()
    m.run(seconds(30))
    check('picked up', !world.entities.has(id))
    same('the Salvage is in the Stash', stash(), start + 25)
    check('and someone kept the bullets', membersOf(world, crew).some((s) => countIn(s.inventory, 'bullets') > ROLES[s.role].ammo))
  },

  'only Crews close enough to hear the Rocket being built come for it'() {
    const m = play(['Ana'])
    const { world } = m
    m.player(m.a).place = { at: 'cab', seat: 'passenger' }
    const near = addCrew(world, 'scavengers', vec(0, 0, 80))
    const far = addCrew(world, 'scavengers', vec(0, 0, -180))
    world.phase = { name: 'deployed' }
    const before = membersOf(world, near).map((s) => distance(s.position, world.truck.position))
    const events = runAndHear(m, seconds(6))
    check('the near one comes', near.rushing && said(events, 'forTheRocket'))
    const riflemen = membersOf(world, near).map((s, i) => ({ s, i })).filter(({ s }) => s.role === 'rifleman')
    check('and is on its way', riflemen.every(({ s, i }) => distance(s.position, world.truck.position) < before[i]! - 10))
    check('the far one never hears it', !far.rushing && !provoked(world, far))
  },

  'smaller teams meet fewer of each Crew, but always one of each role'() {
    for (const [names, most] of [[['1'], 4], [['1', '2', '3', '4', '5'], 5]] as const) {
      const m = play([...names])
      const crew = addCrew(m.world, 'garrison', vec(0, 0, 90))
      const roles = membersOf(m.world, crew).map((s) => s.role)
      same(`${names.length} player(s)`, roles.length, most)
      check('every role', new Set(roles).size === new Set(CREWS.garrison.members).size)
    }
  },
}

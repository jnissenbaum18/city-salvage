// The Stranded: crews who landed before the team and lost their Truck. The game's enemy.
//
// They're built like players (a Body, a Suit, a backpack and a gun) and move by the same rules. Each tick, every
// Stranded decides which keys to hold, just as a player would, and then walks, reloads and fires exactly like one.
// So they board the Truck the same way players do, and their guns and Suit Upgrades work the same.
//
// A Crew keeps to itself. It leaves the team alone unless the team comes within STRANDED.engageRange, hurts any of
// it, or parks a big Truck near its Crash Site. Then it's provoked: it fights the team on sight, and goes to where it
// last saw them, until it hasn't seen them for a while. Crews close to a Deployed Truck come for the Rocket.
//
// Each Crew still has a few Drones and Robots from its Truck (tickMachine, below). It can repair them, never replace them.

import { distance, seconds, TICK, vec, type EntityId, type Vec3 } from '../basics.ts'
import { findPath, freeSpotNear, groundHeight, hasLineOfSight } from '../city/index.ts'
import { NO_INPUT } from '../commands.ts'
import { BALANCE, CREWS, PRACTICE_TARGETS, ROLES, SALVAGE, SHAPES, STRANDED, UNITS, UPGRADES, isRocketPart, type Shout, type CrewKind, type RoleKind } from '../content/index.ts'
import { emit } from '../events.ts'
import {
  addUnit, forTeamSize, isHostile, newId, roll, truckShape,
  type Crew, type CrewId, type Gear, type Item, type Sentry, type Stranded, type Target, type Unit, type World,
} from '../world.ts'
import { EYE, eyeOf } from './aim.ts'
import { chest, fireGun, shoot, towards } from './combat.ts'
import { suitStats, tickReload, walkingPace, weaponStats } from './gear.ts'
import { dropOnGround, newItem, putStack, roomFor } from './items.ts'
import { walk } from './players.ts'
import { back, fromTruck, toTruck } from './truck-back.ts'
import { closeIn, fireAt, gunOf, haul, isRobot, maxHealthOf, stripping, travel, type Home } from './units.ts'

const THINK_EVERY = 5 // ticks between a Crew looking around: six times a second

// ---------- Creating ----------

/** At the start of a match: a Crew at every Crash Site on the map. */
export function spawnStranded(world: World): void {
  for (const site of world.city.plan.crashSites) addCrew(world, site.crew, vec(site.x, groundHeight(world.city, site.x, site.z), site.z))
}

/** Target practice: lone Stranded around the Truck that just stand there (content/practice.ts). */
export function spawnPracticeTargets(world: World): void {
  const { x, z } = world.truck.position
  PRACTICE_TARGETS.forEach((t, i) => {
    const spot = vec(x + t.x, groundHeight(world.city, x + t.x, z + t.z), z + t.z)
    addStranded(world, t.role, freeSpotNear(world.city, spot, 3, SHAPES.player, i))
  })
}

/**
 * A Crew, its leftover machines and its Stash. Smaller teams meet fewer of each Crew (team-size.ts), but every Crew
 * keeps one of each of its roles.
 */
export function addCrew(world: World, kind: CrewKind, home: Vec3): Crew {
  const crew: Crew = { id: world.crews.length + 1, kind, home, stash: null, provokedUntil: 0, enemy: null, rushing: false }
  world.crews.push(crew)
  const { members, machines, stash } = CREWS[kind]
  const count = Math.max(new Set(members).size, Math.round(members.length * forTeamSize(world).enemies))
  members.slice(0, count).forEach((role, i) => addStranded(world, role, freeSpotNear(world.city, home, 4, SHAPES.player, i * 3), crew))
  machines.forEach((machine, i) => addUnit(world, machine, freeSpotNear(world.city, home, 7, SHAPES.robot, i * 5), crew.id))
  crew.stash = dropOnGround(world, stash.map((s) => ({ ...s })), home)
  return crew
}

/** Every Stranded human is created here, so smaller teams meet weaker ones. With no Crew, it just stands there. */
export function addStranded(world: World, role: RoleKind, position: Vec3, crew: Crew | null = null): Stranded {
  const { gun, ammo, suit } = ROLES[role]
  const weapon = newItem(world, gun, 1) as Gear
  const it: Stranded = {
    kind: 'stranded', id: newId<EntityId>(world), position, role, crew: crew?.id ?? null,
    body: { position, falling: 0, grounded: true }, downed: null,
    hp: maxHealthOf_(world, role), maxHp: maxHealthOf_(world, role), inventory: [weapon, { item: weaponStats(weapon).ammo, count: ammo }], held: weapon.id,
    suit: Object.fromEntries(suit.map((u) => [UPGRADES[u].slot, u])), hurtAt: 0, nextShotAt: 0, spin: 0, reloading: null,
    input: { ...NO_INPUT },
    mind: { state: 'calm', post: position, target: null, readyAt: 0, goal: null, route: null, since: 0, job: null, lastSaid: null, builtAt: -Infinity },
  }
  world.entities.set(it.id, it)
  return it
}

const maxHealthOf_ = (world: World, role: RoleKind): number => ROLES[role].hp * forTeamSize(world).enemyHealth

// ---------- Every tick ----------

export function tickStranded(world: World): void {
  if (world.tick % THINK_EVERY === 0) {
    for (const crew of world.crews) lookAround(world, crew)
    comeForTheRocket(world)
  }
  listen(world)
  for (const e of world.entities.values()) {
    if (e.kind === 'stranded') act(world, e)
    if (e.kind === 'sentry') fireSentry(world, e)
  }
}

const crewOf = (world: World, id: CrewId | null): Crew | undefined => (id === null ? undefined : world.crews[id - 1])
const membersOf = (world: World, crew: Crew): Stranded[] =>
  [...world.entities.values()].filter((e): e is Stranded => e.kind === 'stranded' && e.crew === crew.id)
const isProvoked = (world: World, crew: Crew): boolean => crew.rushing || world.tick < crew.provokedUntil
const eyeOfStranded = (s: Stranded): Vec3 => vec(s.position.x, s.position.y + EYE, s.position.z)

// ---------- Seeing, hearing and being provoked ----------

/** What the team has that the Stranded can see and shoot: players on foot or at a turret, Units, and the Truck. */
type Sighting = { target: Target; aim: Vec3; feet: Vec3 }

function teamInSight(world: World, eye: Vec3, range: number): Sighting[] {
  const seen: Sighting[] = []
  const consider = (target: Target, aim: Vec3, feet: Vec3) => {
    if (distance(eye, aim) <= range && hasLineOfSight(world.city, eye, aim)) seen.push({ target, aim, feet })
  }
  for (const p of world.players.values()) {
    const at = aimPoint(world, { kind: 'player', id: p.id })
    if (at) consider({ kind: 'player', id: p.id }, at, p.place.at === 'foot' ? p.place.body.position : world.truck.position)
  }
  for (const e of world.entities.values())
    if (e.kind === 'unit' && e.crew === null) consider({ kind: 'entity', id: e.id }, chest(e.position), e.position)
  consider({ kind: 'truck' }, aimPoint(world, { kind: 'truck' })!, world.truck.position)
  return seen
}

/** Where to shoot at something of the team's. Null if it can't be shot: Downed, in the Cab, dead or gone. */
function aimPoint(world: World, target: Target): Vec3 | null {
  switch (target.kind) {
    case 'truck':
    case 'module': {
      const { x, y, z } = world.truck.position
      return vec(x, y + truckShape(world).height / 2 + 0.3, z)
    }
    case 'player': {
      const p = world.players.get(target.id)
      if (p?.place.at === 'foot') return chest(p.place.body.position)
      return p?.place.at === 'turret' ? eyeOf(world, p)!.eye : null
    }
    case 'entity': {
      const e = world.entities.get(target.id)
      return e?.kind === 'unit' && e.crew === null ? chest(e.position) : null
    }
  }
}

/** Six times a second: everything the Crew's people and Drones can see. Coming too close provokes them. */
function lookAround(world: World, crew: Crew): void {
  const members = membersOf(world, crew).filter((m) => !m.downed)
  const eyes: { at: Vec3; range: number; who: Stranded | null }[] = members.map((m) => ({ at: eyeOfStranded(m), range: ROLES[m.role].sight, who: m }))
  for (const e of world.entities.values())
    if (e.kind === 'unit' && e.crew === crew.id && UNITS[e.unit].flies) eyes.push({ at: e.position, range: UNITS[e.unit].visionRadius, who: null })

  let nearest: { sighting: Sighting; away: number; who: Stranded | null } | null = null
  for (const eye of eyes)
    for (const sighting of teamInSight(world, eye.at, eye.range)) {
      // How close it is to the Crew: to whichever of them is nearest, or the Crash Site.
      const away = Math.min(distance(sighting.feet, crew.home), ...members.map((m) => distance(sighting.feet, m.position)))
      if (!nearest || away < nearest.away) nearest = { sighting, away, who: eye.who }
    }
  if (!nearest) return

  const { sighting, away, who } = nearest
  const truckReach = STRANDED.truckProvokes.base + STRANDED.truckProvokes.perSize * world.truck.size
  const tooClose = away <= STRANDED.engageRange || (sighting.target.kind === 'truck' && distance(world.truck.position, crew.home) <= truckReach)
  if (!isProvoked(world, crew) && !tooClose) return
  const fresh = !crew.enemy || world.tick - crew.enemy.seenAt > STRANDED.searchFor
  crew.enemy = { target: sighting.target, at: sighting.feet, seenAt: world.tick }
  if (!crew.rushing) crew.provokedUntil = world.tick + STRANDED.provokedFor
  if (fresh) shout(world, who ?? members[0], sighting.target.kind === 'truck' ? 'truckSpotted' : 'contact')
}

/** Hurting anything of a Crew's provokes the whole Crew, and they know where the shot came from. */
export function provoke(world: World, id: EntityId, by: Target): void {
  const e = world.entities.get(id)
  const crew = isHostile(e) ? crewOf(world, e.crew) : undefined
  if (!crew) return
  const target: Target = by.kind === 'module' ? { kind: 'truck' } : by
  const at = target.kind === 'player' ? world.players.get(target.id) : null
  const feet = at?.place.at === 'foot' ? at.place.body.position
    : target.kind === 'entity' ? world.entities.get(target.id)?.position ?? world.truck.position
    : world.truck.position
  crew.enemy = { target, at: feet, seenAt: world.tick }
  if (!crew.rushing) crew.provokedUntil = world.tick + STRANDED.provokedFor
}

/** Gunfire close to a Crew makes those who hear it go and look. A provoked Crew knows where to go. */
function listen(world: World): void {
  for (const event of world.events) {
    if (event.type !== 'noise' || event.side !== 'team') continue
    const heard = BALANCE.hearing * event.loudness
    for (const e of world.entities.values()) {
      if (e.kind !== 'stranded' || e.downed || distance(e.position, event.at) > heard) continue
      const crew = crewOf(world, e.crew)
      if (!crew) continue
      if (isProvoked(world, crew)) {
        if (!crew.enemy || world.tick - crew.enemy.seenAt > seconds(1)) crew.enemy = { target: crew.enemy?.target ?? { kind: 'truck' }, at: event.at, seenAt: crew.enemy?.seenAt ?? world.tick }
        continue
      }
      // A calm Crew only looks into gunfire near its own ground.
      if (e.mind.state !== 'calm' || distance(event.at, crew.home) > STRANDED.territory * 2) continue
      e.mind.state = 'suspicious'
      e.mind.goal = event.at
      e.mind.since = world.tick
      shout(world, e, 'heardSomething')
    }
  }
}

/** Building the Rocket is loud. Every Crew close enough to hear it comes for it, and won't stop. */
function comeForTheRocket(world: World): void {
  if (world.phase.name !== 'deployed' && world.phase.name !== 'countdown') return
  for (const crew of world.crews) {
    if (crew.rushing || distance(crew.home, world.truck.position) > STRANDED.endgameRange) continue
    const members = membersOf(world, crew)
    if (members.length === 0) continue
    crew.rushing = true
    crew.enemy = { target: { kind: 'truck' }, at: world.truck.position, seenAt: world.tick }
    shout(world, members[0], 'forTheRocket')
  }
}

// ---------- Deciding what to do, then doing it like a player ----------

function act(world: World, s: Stranded): void {
  s.input = { ...NO_INPUT, yaw: s.input.yaw }
  if (s.downed) {
    bleed(world, s)
    return
  }
  const crew = crewOf(world, s.crew)
  if (crew) decide(world, s, crew)

  walk(world, s.body, s.input, suitStats(s).speedTimes * walkingPace(s))
  s.position = s.body.position
  const wasReloading = s.reloading !== null
  tickReload(world, s, true)
  if (s.input.fire) {
    const moving = s.input.forward !== 0 || s.input.right !== 0
    const direction = directionOf(s.input.yaw, s.input.pitch)
    fireGun(world, s, { eye: eyeOfStranded(s), direction }, { side: 'stranded', self: { kind: 'entity', id: s.id } }, ROLES[s.role].aimError * (moving ? 2 : 1))
    if (!wasReloading && s.reloading) shout(world, s, 'reloading')
  } else s.spin = 0
}

const directionOf = (yaw: number, pitch: number): Vec3 =>
  vec(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))

function decide(world: World, s: Stranded, crew: Crew): void {
  const { mind } = s
  if (doJob(world, s, crew)) return
  if (isProvoked(world, crew) && crew.enemy) {
    mind.state = 'fighting'
    if (findJob(world, s, crew)) return // reviving and building, even in a fight
    return fight(world, s, crew)
  }
  if (mind.state === 'fighting') {
    // The Crew has calmed down. Everyone goes back to where they were.
    mind.state = 'calm'
    mind.target = null
    shout(world, s, 'lostThem')
  }
  if (mind.state === 'suspicious' && mind.goal) {
    if (goTo(world, s, mind.goal, 2) !== 'going' || world.tick - mind.since > STRANDED.searchFor) {
      mind.state = 'calm'
      mind.goal = null
    }
    return
  }
  if (findJob(world, s, crew)) return
  goTo(world, s, mind.post, 1.5)
}

/** Fighting: shoot whoever of the team it can see, from the distance it likes. If it can't see anyone, hunt. */
function fight(world: World, s: Stranded, crew: Crew): void {
  const { mind } = s
  const role = ROLES[s.role]
  const eye = eyeOfStranded(s)
  const sightings = teamInSight(world, eye, role.sight)
  // The Crew's target if it can see it, otherwise the nearest it can see.
  const seen = sightings.find((x) => sameTarget(x.target, crew.enemy!.target))
    ?? sightings.sort((a, b) => distance(eye, a.aim) - distance(eye, b.aim))[0]

  if (seen) {
    if (!mind.target || !sameTarget(mind.target, seen.target)) mind.readyAt = world.tick + STRANDED.reaction
    mind.target = seen.target
    aimAt(s, seen.aim)
    const d = distance(eye, seen.aim)
    s.input.fire = world.tick >= mind.readyAt && d <= weaponRange(s)
    if (s.hp < s.maxHp * STRANDED.retreatBelow && !role.holds) {
      if (distance(s.position, crew.home) > 5) shout(world, s, 'fallingBack')
      return moveTowards(world, s, crew.home)
    }
    if (role.holds) return
    if (d > role.keepAt * 1.2 || inTheTruck(world, seen.target)) return moveTowards(world, s, boardingPoint(world, s, seen))
    if (d < role.keepAt * 0.5) return stepAway(s, seen.aim)
    // In range: sidestep now and then, so they're harder to hit.
    if (Math.floor(world.tick / seconds(2) + s.id) % 3 === 0) s.input.right = (s.id % 2) * 2 - 1
    s.input.aim = s.input.right === 0
    return
  }

  mind.target = null
  const enemy = crew.enemy!
  // A Heavy keeps firing for a moment where it last saw them.
  if (s.role === 'heavy' && world.tick - enemy.seenAt < seconds(1.5) && distance(eye, enemy.at) < weaponRange(s)) {
    aimAt(s, chest(enemy.at))
    s.input.fire = true
    return
  }
  if (role.holds && !crew.rushing) {
    goTo(world, s, mind.post, 1.5)
    return
  }
  // Hunt: go to where the team was last seen. Rushing Crews go for the Truck.
  const goal = crew.rushing ? world.truck.position : enemy.at
  if (goTo(world, s, goal, crew.rushing ? truckShape(world).radius + 2 : 3) === 'there' && !crew.rushing && mind.state === 'fighting') {
    if (world.tick - enemy.seenAt > STRANDED.searchFor) goTo(world, s, mind.post, 1.5)
  }
}

const sameTarget = (a: Target, b: Target): boolean =>
  a.kind === b.kind && (!('id' in a) || !('id' in b) || a.id === b.id)

const weaponRange = (s: Stranded): number => {
  const gun = s.inventory.find((i): i is Gear => 'id' in i && i.id === s.held)
  return gun ? weaponStats(gun).range : 0
}

function inTheTruck(world: World, target: Target): boolean {
  if (target.kind !== 'player') return false
  const p = world.players.get(target.id)
  return p?.place.at === 'foot' && p.place.body.aboard !== undefined
}

/**
 * To get at someone in the back of the Truck, go round to its open end, in line with them, and walk in like a player.
 * Once lined up, walking straight at them takes it in.
 */
function boardingPoint(world: World, s: Stranded, seen: Sighting): Vec3 {
  const p = seen.target.kind === 'player' ? world.players.get(seen.target.id) : undefined
  const aboard = p?.place.at === 'foot' ? p.place.body.aboard : undefined
  if (!aboard || s.body.aboard) return seen.feet
  const behind = fromTruck(world, vec(aboard.x, 0, back(world).rear - 1.5))
  const ahead = fromTruck(world, vec(aboard.x, 0, aboard.z))
  return distance(s.position, behind) > 0.5 && !linedUp(world, s, aboard.x) ? behind : ahead
}

/** Just behind the open end, in line with someone inside. */
function linedUp(world: World, s: Stranded, x: number): boolean {
  const at = toTruck(world, s.position)
  return Math.abs(at.x - x) < 0.3 && at.z < back(world).rear + 0.5 && at.z > back(world).rear - 2.5
}

// ---------- Jobs: reviving, building, repairing and picking things up ----------

/** Carries on with a job already started. False if there's none, so it's free to fight or wander. */
function doJob(world: World, s: Stranded, crew: Crew): boolean {
  const { mind } = s
  const job = mind.job
  if (!job) return false
  switch (job.do) {
    case 'revive': {
      const patient = world.entities.get(job.who)
      if (patient?.kind !== 'stranded' || !patient.downed) break
      if (goTo(world, s, patient.position, BALANCE.reach - 0.5) !== 'there') return true
      if (job.doneAt === null) {
        job.doneAt = world.tick + seconds(ROLES[s.role].revives)
        shout(world, s, 'reviving')
      }
      if (world.tick < job.doneAt) return true
      patient.downed = null
      patient.hp = patient.maxHp * BALANCE.downed.revivedHealth
      break
    }
    case 'build': {
      if (goTo(world, s, job.at, 1.5) !== 'there') return true
      const { buildSeconds } = job.what === 'sentry' ? STRANDED.sentry : STRANDED.barricade
      job.doneAt ??= world.tick + seconds(buildSeconds)
      if (world.tick < job.doneAt) return true
      const id = newId<EntityId>(world)
      if (job.what === 'sentry') world.entities.set(id, { kind: 'sentry', id, crew: crew.id, position: job.at, hp: STRANDED.sentry.hp, ammo: STRANDED.sentry.ammo, nextShotAt: 0 })
      else world.entities.set(id, { kind: 'barricade', id, crew: crew.id, position: job.at, hp: STRANDED.barricade.hp })
      break
    }
    case 'loot': {
      const pile = world.entities.get(job.item)
      if ((pile?.kind !== 'item' && pile?.kind !== 'corpse') || pile.id === crew.stash) break
      if (goTo(world, s, pile.position, BALANCE.reach - 0.5) !== 'there') return true
      pickUp(world, s, pile.contents)
      if (pile.contents.length === 0 && pile.kind === 'item') world.entities.delete(pile.id)
      break
    }
  }
  mind.job = null
  return true
}

/** Looks for something useful to do. In a fight, only Engineers do anything but fight, and only reviving and building. */
function findJob(world: World, s: Stranded, crew: Crew): boolean {
  const { mind } = s
  const role = ROLES[s.role]
  const provoked = isProvoked(world, crew)
  const taken = new Set<EntityId>()
  for (const e of world.entities.values()) if (e.kind === 'stranded' && e.mind.job && 'who' in e.mind.job) taken.add(e.mind.job.who)

  // Reviving: Engineers go a long way for it; anyone else only for someone right beside them.
  const reach = role.builds ? 40 : 10
  const patient = membersOf(world, crew).find((m) => m.downed && !taken.has(m.id) && distance(m.position, s.position) <= reach)
  if (patient) {
    mind.job = { do: 'revive', who: patient.id, doneAt: null }
    return true
  }
  if (role.builds && provoked && crew.enemy && world.tick - mind.builtAt >= STRANDED.barricade.every) {
    mind.builtAt = world.tick
    const sentries = [...world.entities.values()].filter((e) => e.kind === 'sentry' && e.crew === crew.id).length
    const toward = towards(s.position, crew.enemy.at)
    const at = freeSpotNear(world.city, vec(s.position.x + toward.x * 2, s.position.y, s.position.z + toward.z * 2), 0, SHAPES.barricade)
    mind.job = { do: 'build', what: sentries < STRANDED.sentry.most ? 'sentry' : 'barricade', at, doneAt: null }
    shout(world, s, 'buildingCover')
    return true
  }
  if (provoked) return false
  if (role.builds && repairSomething(world, s, crew)) return true
  const pile = somethingToPickUp(world, s, crew)
  if (pile) {
    mind.job = { do: 'loot', item: pile }
    return true
  }
  return putInStash(world, s, crew)
}

/** The Engineer fixes the Crew's machines, Sentries and Barricades. It can't build new machines. */
function repairSomething(world: World, s: Stranded, crew: Crew): boolean {
  let worst: { thing: Unit | { hp: number; position: Vec3 }; full: number } | null = null
  for (const e of world.entities.values()) {
    if (!isHostile(e) || e.crew !== crew.id || e.kind === 'stranded' || distance(e.position, s.position) > 30) continue
    const full = e.kind === 'unit' ? maxHealthOf(world, e) : e.kind === 'sentry' ? STRANDED.sentry.hp : STRANDED.barricade.hp
    if (e.hp < full && (!worst || e.hp / full < worst.thing.hp / worst.full)) worst = { thing: e, full }
  }
  if (!worst) return false
  if (goTo(world, s, worst.thing.position, 3) === 'there') worst.thing.hp = Math.min(worst.full, worst.thing.hp + STRANDED.repairs * TICK)
  return true
}

/** Something lying on the ground near the Crash Site, or right beside this one. Never the Crew's own Stash. */
function somethingToPickUp(world: World, s: Stranded, crew: Crew): EntityId | null {
  if (roomFor(s.inventory, backpackOf(s), 'bullets') === 0) return null
  const taken = new Set<EntityId>()
  for (const e of world.entities.values()) if (e.kind === 'stranded' && e.mind.job?.do === 'loot') taken.add(e.mind.job.item)
  for (const e of world.entities.values()) {
    if ((e.kind !== 'item' && e.kind !== 'corpse') || e.id === crew.stash || taken.has(e.id) || e.contents.length === 0) continue
    const near = distance(e.position, s.position) <= STRANDED.lootRange || distance(e.position, crew.home) <= STRANDED.territory
    if (near && hasLineOfSight(world.city, chest(s.position), chest(e.position))) return e.id
  }
  return null
}

const backpackOf = (s: Stranded): number => BALANCE.backpackCapacity * suitStats(s).backpackTimes

/** Takes whatever fits in the backpack, as a player would. */
function pickUp(world: World, s: Stranded, contents: Item[]): void {
  for (const item of [...contents]) {
    const fits = Math.min(roomFor(s.inventory, backpackOf(s), item.item), 'count' in item ? item.count : 1)
    if (fits <= 0) continue
    if ('count' in item) {
      putStack(s.inventory, item.item, fits)
      item.count -= fits
      if (item.count === 0) contents.splice(contents.indexOf(item), 1)
    } else {
      contents.splice(contents.indexOf(item), 1)
      s.inventory.push(item)
    }
  }
}

/** Salvage and Rocket Parts they've picked up go in the Crew's Stash, where the team can take them back. */
function putInStash(world: World, s: Stranded, crew: Crew): boolean {
  const loot = s.inventory.filter((i) => i.item in SALVAGE || isRocketPart(i.item))
  if (loot.length === 0) return false
  if (goTo(world, s, crew.home, 2) !== 'there') return true
  for (const item of loot) {
    s.inventory.splice(s.inventory.indexOf(item), 1)
    intoStash(world, crew, item)
  }
  return true
}

function intoStash(world: World, crew: Crew, item: Item): void {
  const pile = crew.stash === null ? undefined : world.entities.get(crew.stash)
  if (pile?.kind !== 'item') {
    crew.stash = dropOnGround(world, [item], crew.home)
    return
  }
  if ('count' in item) putStack(pile.contents, item.item, item.count)
  else pile.contents.push(item)
}

// ---------- Getting about ----------

/** Walks towards a place, finding a way round buildings. 'there' once within `near` metres. */
function goTo(world: World, s: Stranded, to: Vec3, near: number): 'there' | 'going' {
  if (Math.hypot(to.x - s.position.x, to.z - s.position.z) <= near) {
    s.mind.route = null
    return 'there'
  }
  moveTowards(world, s, to)
  return 'going'
}

/** One tick's keys for walking towards somewhere, by a route round the buildings, refreshed now and then. */
function moveTowards(world: World, s: Stranded, to: Vec3): void {
  const { mind } = s
  const age = mind.route ? world.tick - mind.route.madeAt : Infinity
  const moved = !mind.route || distance(mind.route.to, to) > 2
  // Inside the Truck, or about to walk into it, there are no buildings in the way: straight there.
  const straight = s.body.aboard !== undefined || hasLineOfSight(world.city, chest(s.position), chest(to))
  if (!straight && ((moved && age >= seconds(1)) || age >= seconds(5))) {
    const points = findPath(world.city, s.position, to, SHAPES.player)
    mind.route = { to, points: points ?? [to], madeAt: world.tick }
  }
  let next = straight ? to : mind.route?.points[0] ?? to
  if (!straight && mind.route && Math.hypot(next.x - s.position.x, next.z - s.position.z) < 0.6) {
    mind.route.points.shift()
    next = mind.route.points[0] ?? to
  }
  heading(s, next.x - s.position.x, next.z - s.position.z)
}

/** Sets forward and right to walk this way, whichever way they're looking. If not fighting, they look where they go. */
function heading(s: Stranded, dx: number, dz: number): void {
  const length = Math.hypot(dx, dz)
  if (length < 1e-6) return
  const [x, z] = [dx / length, dz / length]
  if (!s.mind.target) {
    s.input.yaw = Math.atan2(x, z)
    s.input.pitch = 0
  }
  const { yaw } = s.input
  s.input.forward = x * Math.sin(yaw) + z * Math.cos(yaw)
  s.input.right = x * Math.cos(yaw) - z * Math.sin(yaw)
}

function stepAway(s: Stranded, from: Vec3): void {
  heading(s, s.position.x - from.x, s.position.z - from.z)
}

function aimAt(s: Stranded, at: Vec3): void {
  const eye = eyeOfStranded(s)
  const [dx, dy, dz] = [at.x - eye.x, at.y - eye.y, at.z - eye.z]
  s.input.yaw = Math.atan2(dx, dz)
  s.input.pitch = Math.atan2(dy, Math.hypot(dx, dz))
}

// ---------- The Crew's machines ----------

/** Robots strip Wreckage into the Stash. Drones stay over the Crash Site, and go after the team once provoked. */
export function tickMachine(world: World, unit: Unit): void {
  const crew = crewOf(world, unit.crew)
  if (!crew) return
  if (isRobot(unit)) return scavenge(world, unit, crew)
  const target = isProvoked(world, crew) && crew.enemy ? crew.enemy : null
  if (target && gunOf(unit)) {
    const aim = aimPoint(world, target.target)
    if (aim && hasLineOfSight(world.city, unit.position, aim) && distance(unit.position, aim) < gunOf(unit)!.range) fireAt(world, unit, vec(aim.x, aim.y - 1, aim.z))
    else closeIn(world, unit, target.at)
    return
  }
  // The Spotter Drone goes to look where the team was last seen; otherwise every Drone circles home.
  travel(world, unit, target && unit.unit === 'scoutDrone' ? target.at : crew.home, 4)
}

function scavenge(world: World, unit: Unit, crew: Crew): void {
  const home: Home = { goTo: (w, u) => travel(w, u, crew.home, 3), store: (w, item) => (intoStash(w, crew, item), null) }
  const current = unit.order.do === 'gather' ? world.entities.get(unit.order.wreckage) : undefined
  let wreckage = current?.kind === 'wreckage' ? current : undefined
  if (!wreckage && !unit.returning) {
    let best: number = STRANDED.scavengeRange
    for (const e of world.entities.values())
      if (e.kind === 'wreckage' && distance(e.position, crew.home) < best) [wreckage, best] = [e, distance(e.position, crew.home)]
    if (wreckage) unit.order = { do: 'gather', wreckage: wreckage.id }
  }
  if (wreckage || unit.returning || unit.carrying.length > 0) {
    if (!wreckage) unit.returning = true
    haul(world, unit, wreckage, stripping(world, unit), home)
    if (!wreckage && unit.carrying.length === 0) unit.order = { do: 'idle' }
    return
  }
  travel(world, unit, crew.home, 4)
}

/** A Sentry fires at the nearest of the team it can see, while its Crew is provoked, until its ammunition runs out. */
function fireSentry(world: World, sentry: Sentry): void {
  const crew = crewOf(world, sentry.crew)
  if (!crew || !isProvoked(world, crew) || sentry.ammo <= 0 || world.tick < sentry.nextShotAt) return
  const { range, damage, shotsPerSecond } = STRANDED.sentry
  const gun = vec(sentry.position.x, sentry.position.y + SHAPES.sentry.height + 0.1, sentry.position.z)
  const seen = teamInSight(world, gun, range).sort((a, b) => distance(gun, a.aim) - distance(gun, b.aim))[0]
  if (!seen) return
  sentry.ammo--
  sentry.nextShotAt = world.tick + seconds(1 / shotsPerSecond)
  shoot(world, { side: 'stranded', self: { kind: 'entity', id: sentry.id } }, gun, towards(gun, seen.aim), range, damage)
  emit(world, { type: 'noise', at: gun, loudness: 1, side: 'stranded' })
}

// ---------- Damage, Downed and death ----------

/** Like a player: the Suit stops some of it. At zero they go Downed; hurting someone Downed finishes them sooner. */
export function damageStranded(world: World, s: Stranded, amount: number): void {
  if (s.downed) {
    s.downed.bleed -= amount
    if (s.downed.bleed <= 0) die(world, s)
    return
  }
  s.hp -= amount * (1 - suitStats(s).absorbs)
  s.hurtAt = world.tick
  if (s.hp > 0) return
  s.hp = 0
  s.downed = { bleed: BALANCE.downed.health }
  s.reloading = null
  s.mind.job = null
  s.spin = 0
  const crew = crewOf(world, s.crew)
  const buddy = crew && membersOf(world, crew).find((m) => !m.downed)
  if (buddy) shout(world, buddy, 'manDown')
}

function bleed(world: World, s: Stranded): void {
  const { health, bleedSeconds } = BALANCE.downed
  s.downed!.bleed -= (health / bleedSeconds) * TICK
  if (s.downed!.bleed <= 0) die(world, s)
}

/** Leaves a Corpse with what they carried. Each Suit Upgrade has a chance of surviving onto it. */
function die(world: World, s: Stranded): void {
  const contents = s.inventory
  for (const upgrade of Object.values(s.suit)) if (roll(world) < STRANDED.upgradeDrop) putStack(contents, upgrade, 1)
  world.entities.delete(s.id)
  if (contents.length === 0) return
  const id = newId<EntityId>(world)
  world.entities.set(id, { kind: 'corpse', id, position: s.position, of: null, contents, despawnsAt: world.tick + BALANCE.corpseLifetime })
}

/** Sentries and Barricades: gone at zero. */
export function damageStructure(world: World, thing: { id: EntityId; hp: number }, amount: number): void {
  thing.hp -= amount
  if (thing.hp <= 0) world.entities.delete(thing.id)
}

// ---------- Shouts ----------

/** What they shout, so players nearby can hear what they're up to. Nobody repeats the same line too often. */
function shout(world: World, s: Stranded | undefined, says: Shout): void {
  const last = s?.mind.lastSaid
  if (!s || (last?.says === says && world.tick - last.at < STRANDED.shoutEvery)) return
  s.mind.lastSaid = { says, at: world.tick }
  emit(world, { type: 'shout', by: s.id, at: s.position, says })
}

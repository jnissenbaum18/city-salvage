// Ready-made situations, each in one click: two armies about to meet, a big base with its factories running, and a late match.

import { atlasOf, openSpot } from '../../ai/atlas.ts'
import { buildBase } from '../../ai/base.ts'
import { createMind, createTeamMind, lookAround } from '../../ai/mind.ts'
import { TEAMS, ticks, type Point, type TeamId } from '../../sim/basics.ts'
import { STARTING_FORMATION } from '../../sim/content/formations.ts'
import { abilitiesFor } from '../../sim/content/heroes.ts'
import { GOODS } from '../../sim/content/items.ts'
import type { BodyKind } from '../../sim/content/kinds.ts'
import { BRANCHES, stepsOf, type TalentId } from '../../sim/content/talents.ts'
import { TUNING } from '../../sim/content/tuning.ts'
import { WAVES } from '../../sim/content/waves.ts'
import { lordCame } from '../../sim/systems/lord.ts'
import { canStand } from '../../sim/map/terrain.ts'
import { applyOrder, type Order } from '../../sim/orders.ts'
import { createRandom } from '../../sim/random.ts'
import { standInRows } from '../../sim/shared/formation.ts'
import { knownFrom } from '../../sim/shared/known.ts'
import { startOf } from '../../sim/shared/land.ts'
import { hasChampion, leadsUnits, mayDo } from '../../sim/shared/roles.ts'
import { tileUnder } from '../../sim/shared/tiles.ts'
import { finishSites } from '../../sim/systems/building.ts'
import { fillCamp } from '../../sim/systems/monsters.ts'
import { middleOf, refreshHealth } from '../../sim/systems/stats.ts'
import { tickVision } from '../../sim/systems/vision.ts'
import { viewFor } from '../../sim/view.ts'
import { addBody, championOf, fromCore, refreshTerrain, spawnChampion, type Player, type World } from '../../sim/world.ts'
import { clear, fillStore, moveTo, putBuilding, setLevel, setTalents, setTeamLevel, stepOff, takeAway } from './acts.ts'
import { lateItems } from './items.ts'
import { seeAllFor } from './sight.ts'

type Some = readonly (readonly [BodyKind, number])[]
const each = (some: Some): BodyKind[] => some.flatMap(([kind, count]) => Array.from({ length: count }, () => kind))

/** Some of each, so that every row of a formation has somebody in it. */
const MIXED: Some = [['grunt', 8], ['shieldbearer', 4], ['giant', 2], ['outrider', 4], ['archer', 7], ['healer', 2], ['catapult', 2]]
/** Between the two front rows: out of each other's notice, and a few seconds apart. */
const APART = 460
const ROWS_DEEP = 90
/** Seconds in which nothing comes to spoil it. */
const QUIET = 240

const teamOf = (world: World, team: TeamId): Player[] => [...world.players.values()].filter((player) => player.team === team)
/** Their Champion, up again and here, for whoever has one. */
function back(world: World, player: Player, at: Point): void {
  if (hasChampion(player.role)) moveTo(world, championOf(world, player.id) ?? spawnChampion(world, player), at)
}

/** One Team's base, gone but for its Core, which is whole again. */
function emptyBase(world: World, team: TeamId): void {
  for (const thing of [...world.entities.values()]) {
    if (thing.shape !== 'building' || thing.team !== team) continue
    if (thing.id === world.teams[team].core) thing.health = thing.maxHealth
    else takeAway(world, thing)
  }
  for (const wreck of [...world.wrecks.values()]) if (wreck.team === team) world.wrecks.delete(wreck.id)
}

/** Only Cores and Champions left. */
function emptyMap(world: World): void {
  for (const team of TEAMS) emptyBase(world, team)
  clear(world, 'units')
  clear(world, 'monsters')
  world.lying.clear()
  Object.assign(world, { bolts: [], meteors: [], zones: [], strikes: [], hits: [], heals: [] })
  refreshTerrain(world)
}

function quiet(world: World): void {
  const later = world.tick + ticks(QUIET)
  world.waves.nextAt = Math.max(world.waves.nextAt, later)
  world.bigMonster.backAt = Math.max(world.bigMonster.backAt, later)
  if (world.lord) {
    world.lord.minions.nextAt = Math.max(world.lord.minions.nextAt, later)
    world.lord.little.at = Math.max(world.lord.little.at, later)
  }
  for (const camp of world.camps) Object.assign(camp, { monsters: [], backAt: world.ownCamps ? Infinity : later })
}

function addInRows(world: World, owner: Player, kinds: readonly BodyKind[], at: Point): void {
  const { forward } = world.teams[owner.team]
  // as if they had come from home, so that they face the other Team
  const members = kinds.map((kind, i) => ({ kind, formation: STARTING_FORMATION, x: at.x - forward * 500, y: at.y + i - (kinds.length - 1) / 2 }))
  const { places, facing } = standInRows(world.terrain, members, at, undefined, forward)
  kinds.forEach((kind, i) => { addBody(world, kind, owner.team, owner.id, places[i]!).facing = facing })
}

/** The openest ground on the line between the bases. */
function openGround(world: World): Point {
  const middle = middleOf(world)
  let best = middle
  let most = -1
  for (const aside of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
    const at = { x: middle.x, y: middle.y + aside * 130 }
    let free = 0
    for (let x = -APART / 2 - ROWS_DEEP * 2; x <= APART / 2 + ROWS_DEEP * 2; x += 40)
      for (let y = -220; y <= 220; y += 40) if (canStand(world.terrain, { x: at.x + x, y: at.y + y }, 20)) free++
    if (free <= most) continue
    best = at
    most = free
  }
  return best
}

/** Whoever's job it is on their Team: with Roles that may be somebody else. */
const whoCan = (world: World, by: Player, type: 'build' | 'formation'): Player => (mayDo(by.role, type) ? by : teamOf(world, by.team).find(({ role }) => mayDo(role, type)) ?? by)

/** A mixed army each side, in rows, face to face. Yours is all yours, or your Army player's, and the other Team's belongs to its first Player who may have one. */
export function twoArmies(world: World, by: Player): Point {
  emptyMap(world)
  quiet(world)
  const at = openGround(world)
  for (const team of TEAMS) {
    const first = team === by.team ? by : teamOf(world, team)[0]
    if (!first) continue
    const owner = whoCan(world, first, 'formation')
    const out = world.teams[team].forward * (APART / 2 + ROWS_DEEP)
    addInRows(world, owner, each(MIXED), { x: at.x - out, y: at.y })
    back(world, owner, { x: at.x - out * 1.5, y: at.y })
  }
  return at
}

const ENOUGH = 100_000
/** Looks in a row with nothing to build before it's done, and looks in all. */
const GIVE_UP = 14
const MOST_LOOKS = 90
/** Ahead of the Core and aside: a few Houses, and Walls. */
const HOUSES: readonly [number, number][] = [[-330, -40], [-330, 160], [-330, -200]]
const WALLS = { ahead: 520, each: 3 }

/** Work done a little at a time, so that a server with other matches on it never waits long: each step is a few ms. */
export type Steps = Generator<void, void, void>

/**
 * The base a computer player would build with all the gold and time it wants, finished as it goes: they already know how to
 * lay a factory out on any map. The Player keeps the gold, points and talents they had.
 */
export function* bigBase(world: World, by: Player): Steps {
  const owner = whoCan(world, by, 'build')
  const team = world.teams[owner.team]
  emptyBase(world, owner.team)
  refreshTerrain(world)
  setTeamLevel(world, team, 4)
  const { gold, picks, points, abilities } = owner
  setTalents(world, owner, true)
  const { map } = world
  const start = startOf(map, team.id)
  const mind = createMind(owner.id, createRandom(1), 'engineer', 1, true, { ...createTeamMind(), lead: owner.id })
  const order = (it: Order): void => applyOrder(world, owner.id, it)
  const lookNow = () => {
    tickVision(world)
    const known = knownFrom(viewFor(world, owner.id), start)
    const atlas = atlasOf(known)
    return atlas && lookAround(mind, known, atlas, order)
  }
  try {
    yield* seeAllFor(world, team, function* () {
      for (let i = 0, idle = 0; i < MOST_LOOKS && idle < GIVE_UP; i++) {
        owner.gold = ENOUGH
        for (const good of GOODS) team.goods[good] = ENOUGH
        const look = lookNow()
        if (!look) break
        mind.planAt = 0
        const had = world.entities.size
        // late enough that it wants everything
        buildBase({ ...look, seconds: 3600 })
        finishAll(world)
        idle = world.entities.size > had || mind.pending.length ? 0 : idle + 1
        yield
      }
      for (const [ahead, aside] of HOUSES) {
        const look = lookNow()
        const first = look && openSpot(look.atlas, 'house', fromCore(world, team.id, ahead, aside), mind.team.keptClear ?? new Set())
        if (first) putBuilding(world, owner, 'house', first, 0)
      }
      for (let i = -WALLS.each; i <= WALLS.each; i++) putBuilding(world, owner, 'wall', tileUnder(map, fromCore(world, team.id, WALLS.ahead, i * map.tile)), 0)
    })
  } finally {
    Object.assign(owner, { gold, picks, points, abilities, told: [] })
  }
  fillStore(world, team, true)
  const { ahead, aside } = TUNING.spawnBuilders
  for (let i = 0; i < 3; i++) addBody(world, 'builder', team.id, owner.id, fromCore(world, team.id, ahead, aside + i * TUNING.formation))
  stepOff(world)
}

function finishAll(world: World): void {
  for (const thing of world.entities.values()) if (thing.shape === 'building' && thing.built < 1) Object.assign(thing, { built: 1, health: thing.maxHealth })
  finishSites(world)
}

const LATE = { minutes: 20, level: 11, levelWithRoles: 16, teamLevel: 3, gold: 1200, fallen: 3 }
/** For each Player. */
const LATE_ARMY: Some = [['grunt', 4], ['archer', 4], ['shieldbearer', 2], ['giant', 1], ['healer', 1], ['outrider', 2], ['catapult', 1], ['trebuchet', 1]]
/** Out of a pair, these instead of the first. */
const SOONER: readonly TalentId[] = ['trebuchets', 'catapults', 'steelworks']

/** One talent of every Step, as if they'd had the points. */
function oneOfEach(player: Player): void {
  player.picks = BRANCHES.filter((branch) => player.role === null || branch === player.role).flatMap((branch) => stepsOf(player.hero, branch, player.role).map(({ options }) => (options.find(({ id }) => SOONER.includes(id)) ?? options[0]!).id))
  player.abilities = abilitiesFor(player.hero, player.picks, player.role)
}

/** Twenty minutes in: both bases up, and everyone with Levels, talents, items and an army at home. */
export function* lateMatch(world: World): Steps {
  emptyMap(world)
  world.tick = Math.max(world.tick, ticks(LATE.minutes * 60))
  world.waves = { nextAt: world.tick + ticks(90), sent: Math.max(world.waves.sent, Math.floor((LATE.minutes * 60 - WAVES.first) / WAVES.every) + 1) }
  Object.assign(world.bigMonster, { fallen: LATE.fallen, backAt: world.tick + ticks(120) })
  // he has come by then, and nobody else sets out
  if (world.lord) lordCame(world)
  for (const team of TEAMS) {
    const players = teamOf(world, team)
    if (!players[0]) continue
    yield* bigBase(world, players[0])
    setTeamLevel(world, world.teams[team], LATE.teamLevel)
    for (const player of players) {
      setLevel(world, player, player.role === null ? LATE.level : LATE.levelWithRoles)
      oneOfEach(player)
      if (mayDo(player.role, 'buyGear')) lateItems(world, player)
      Object.assign(player, { gold: LATE.gold, points: 0 })
      back(world, player, fromCore(world, team, TUNING.spawnAhead + 60, TUNING.spawnAside[player.place]!))
      if (leadsUnits(player.role)) addInRows(world, player, each(LATE_ARMY), fromCore(world, team, 330, TUNING.rally.aside[player.place]! * 1.4))
    }
  }
  for (const camp of world.camps) fillCamp(world, camp)
  refreshHealth(world)
}

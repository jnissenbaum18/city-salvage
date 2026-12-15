// Players on foot: spawning, moving, going Downed, being revived, dying and coming back.

import { distance, seconds, TICK, vec, type EntityId, type ModuleId, type PlayerId, type Vec3 } from '../basics.ts'
import { NO_INPUT, type HandlersFor } from '../commands.ts'
import { moveBody } from '../city/index.ts'
import { BALANCE, ITEMS, PRACTICE_KIT, SHAPES } from '../content/index.ts'
import { emit } from '../events.ts'
import { besideTruck, findModule, forTeamSize, newId, positionOf, type Body, type Gear, type Player, type World } from '../world.ts'
import { eyeOf } from './aim.ts'
import { fireTurret, fireWeapon } from './combat.ts'
import { backpackSize, heldWeapon, maxHealth, suitStats, tickReload, walkingPace, weaponStats } from './gear.ts'
import { countIn, newItem, putStack, spaceLeft, takeStack } from './items.ts'
import { isNearTruck } from './truck.ts'
import { climbIn, walkInBack } from './truck-back.ts'

export function spawnPlayer(world: World, id: PlayerId, name: string): void {
  const player: Player = {
    id, name, connected: true, hp: 0, input: NO_INPUT,
    place: { at: 'dead', respawnsAt: 0 }, inventory: [], held: null, suit: {}, hurtAt: 0, nextShotAt: 0, spin: 0, reloading: null, reviving: null,
  }
  world.players.set(id, player)
  respawn(world, player)
}

export function putOnFoot(player: Player, position: Vec3): void {
  player.place = { at: 'foot', body: { position, falling: 0, grounded: true } }
}

function respawn(world: World, player: Player): void {
  const pistol = newItem(world, 'pistol', 1)
  player.hp = maxHealth(world)
  player.inventory = [pistol, { item: 'bullets', count: BALANCE.startingBullets }]
  player.held = 'id' in pistol ? pistol.id : null
  if (world.practice) for (const { gun, spare } of PRACTICE_KIT) {
    const it = newItem(world, gun, 1) as Gear
    player.inventory.push(it)
    putStack(player.inventory, weaponStats(it).ammo, spare)
  }
  putOnFoot(player, besideTruck(world, [...world.players.keys()].indexOf(player.id) * 3 + 1))
}

export function tickPlayers(world: World): void {
  for (const player of world.players.values()) {
    const { place, input } = player
    if (place.at === 'downed') {
      bleed(world, player, place)
      continue
    }
    if (place.at === 'foot') walk(world, place.body, input, suitStats(player).speedTimes * walkingPace(player))
    if (place.at === 'foot' || place.at === 'turret') lifeSupport(world, player)
    tickReload(world, player, place.at === 'foot')
    tickRevive(world, player)
    if (!input.fire) {
      player.spin = 0
      continue
    }
    if (place.at === 'foot') fireWeapon(world, player)
    const module = place.at === 'turret' ? findModule(world, place.module) : undefined
    if (module) fireTurret(world, module, eyeOf(world, player)!.direction)
  }
}

/** Life Support heals you once nothing has hurt you for a while. */
function lifeSupport(world: World, player: Player): void {
  const { heals, after } = suitStats(player)
  if (heals > 0 && world.tick - player.hurtAt >= seconds(after)) player.hp = Math.min(maxHealth(world), player.hp + heals * TICK)
}

/** One tick of walking, for players and the Stranded alike. */
export function walk(world: World, body: Body, { forward, right, yaw, jump }: Player['input'], speedTimes: number): void {
  if (body.grounded) body.falling = jump ? -BALANCE.jumpSpeed : 0
  else body.falling += BALANCE.gravity * TICK
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)]
  const pace = (BALANCE.walkSpeed * speedTimes * TICK) / Math.max(1, Math.hypot(forward, right)) // diagonals aren't faster
  const step = vec((right * cos + forward * sin) * pace, -body.falling * TICK, (forward * cos - right * sin) * pace)
  if (body.aboard) return walkInBack(world, body as Body & { aboard: { x: number; z: number } }, step) // no jumping in there
  const moved = moveBody(world.city, body.position, step, SHAPES.player)
  body.position = moved.position
  body.grounded = moved.grounded
  climbIn(world, body, step)
}

/** The Cab is invulnerable, and so is the Rocket. Once Downed, nothing more can hurt you. Everyone else can be hurt. */
export function damagePlayer(world: World, player: Player, amount: number): void {
  if (player.place.at !== 'foot' && player.place.at !== 'turret') return
  player.hp -= amount * (1 - suitStats(player).absorbs)
  player.hurtAt = world.tick
  if (player.hp <= 0) goDown(world, player)
}

// ---------- Downed and revived ----------

/** On the ground where they fell. Someone at a turret falls beside the Truck. */
function goDown(world: World, player: Player): void {
  const body = player.place.at === 'foot' ? player.place.body : { position: besideTruck(world), falling: 0, grounded: true }
  player.hp = 0
  player.place = { at: 'downed', body, bleed: BALANCE.downed.health }
  player.reloading = null
  player.reviving = null
  player.spin = 0
  emit(world, { type: 'playerDowned', player: player.id })
}

function bleed(world: World, player: Player, place: Extract<Player['place'], { at: 'downed' }>): void {
  const { health, bleedSeconds } = BALANCE.downed
  place.bleed -= (health / bleedSeconds) * TICK
  if (place.bleed <= 0) die(world, player)
}

/** Kneeling beside a Downed teammate. Moving, firing or either of them going elsewhere stops it. */
function tickRevive(world: World, player: Player): void {
  const { reviving, place, input } = player
  if (!reviving) return
  const patient = world.players.get(reviving.who)
  const busy = place.at !== 'foot' || input.forward !== 0 || input.right !== 0 || input.fire
  if (busy || patient?.place.at !== 'downed' || !withinReach(place, patient.place.body.position)) {
    player.reviving = null
    return
  }
  if (world.tick < reviving.doneAt) return
  patient.place = { at: 'foot', body: patient.place.body }
  patient.hp = maxHealth(world) * BALANCE.downed.revivedHealth
  player.reviving = null
  emit(world, { type: 'playerRevived', player: patient.id, by: player.id })
}

const withinReach = (place: Player['place'], at: Vec3): boolean => place.at === 'foot' && distance(place.body.position, at) <= BALANCE.reach

function die(world: World, player: Player): void {
  const id = newId<EntityId>(world)
  const contents = player.inventory
  // The Suit stays with them, but its Upgrades stay on the Corpse with everything else.
  for (const upgrade of Object.values(player.suit)) putStack(contents, upgrade, 1)
  world.entities.set(id, {
    kind: 'corpse', id, position: positionOf(world, player)!, of: player.id, contents,
    despawnsAt: world.tick + BALANCE.corpseLifetime,
  })
  player.inventory = []
  player.suit = {}
  player.held = null
  player.reviving = null
  player.place = { at: 'dead', respawnsAt: world.tick + seconds(forTeamSize(world).respawnSeconds) }
  emit(world, { type: 'playerDied', player: player.id })
}

export function tickRespawns(world: World): void {
  for (const player of world.players.values())
    if (player.place.at === 'dead' && world.tick >= player.place.respawnsAt) respawn(world, player)
}

/** Called when a Turret Mount goes with someone at it. */
export function throwOffTurret(world: World, module: ModuleId): void {
  for (const player of world.players.values())
    if (player.place.at === 'turret' && player.place.module === module) putOnFoot(player, besideTruck(world))
}

export const playerCommands: HandlersFor<'useResupplyPack' | 'mountTurret' | 'leaveTurret' | 'revive'> = {
  /** Starts getting a Downed teammate back up. Stay beside them, still, until it's done. */
  revive(world, player, { player: id }) {
    const patient = world.players.get(id)
    if (patient?.place.at !== 'downed') return "They aren't Downed"
    if (!withinReach(player.place, patient.place.body.position)) return 'Too far away'
    player.reviving = { who: id, doneAt: world.tick + seconds(BALANCE.downed.reviveSeconds) }
    return null
  },
  /** Heals, fills the gun in your hands, and adds spare ammunition for it, as much as there's room for. */
  useResupplyPack(world, player) {
    if (countIn(player.inventory, 'resupplyPack') < 1) return 'You need a Resupply Pack'
    takeStack(player.inventory, 'resupplyPack', 1)
    player.hp = Math.min(maxHealth(world), player.hp + BALANCE.resupplyPack.health)
    const gun = heldWeapon(player)
    const stats = gun && weaponStats(gun)
    if (!stats) return null
    gun.loaded = stats.magazine
    const room = Math.floor(spaceLeft(player.inventory, backpackSize(player)) / ITEMS[stats.ammo].space + 1e-6)
    putStack(player.inventory, stats.ammo, Math.max(0, Math.min(room, stats.magazine * BALANCE.resupplyPack.magazines)))
    return null
  },
  mountTurret(world, player, { module: id }) {
    const module = findModule(world, id)
    if (module?.state !== 'working' || module.turret !== 'manned') return "That isn't a Manned Turret"
    if (!isNearTruck(world, player)) return 'Too far from the Truck'
    if ([...world.players.values()].some((p) => p.place.at === 'turret' && p.place.module === id)) return 'Someone is using it'
    player.place = { at: 'turret', module: id }
    return null
  },
  leaveTurret(world, player) {
    putOnFoot(player, besideTruck(world))
    return null
  },
}

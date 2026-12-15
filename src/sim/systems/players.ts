// Players on foot: spawning, moving, dying and coming back.

import { seconds, TICK, vec, type EntityId, type ModuleId, type PlayerId, type Vec3 } from '../basics.ts'
import { NO_INPUT, type HandlersFor } from '../commands.ts'
import { moveBody } from '../city/index.ts'
import { BALANCE, ITEMS, SHAPES } from '../content/index.ts'
import { emit } from '../events.ts'
import { besideTruck, findModule, forTeamSize, newId, positionOf, type Body, type Player, type World } from '../world.ts'
import { eyeOf } from './aim.ts'
import { fireTurret, fireWeapon } from './combat.ts'
import { backpackSize, heldWeapon, maxHealth, suitStats, tickReload, weaponStats } from './gear.ts'
import { countIn, newItem, putStack, spaceLeft, takeStack } from './items.ts'
import { isNearTruck } from './truck.ts'
import { climbIn, walkInBack } from './truck-back.ts'

export function spawnPlayer(world: World, id: PlayerId, name: string): void {
  const player: Player = {
    id, name, connected: true, hp: 0, input: NO_INPUT,
    place: { at: 'dead', respawnsAt: 0 }, inventory: [], held: null, suit: {}, hurtAt: 0, nextShotAt: 0, reloading: null,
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
  putOnFoot(player, besideTruck(world, [...world.players.keys()].indexOf(player.id) * 3 + 1))
}

export function tickPlayers(world: World): void {
  for (const player of world.players.values()) {
    const { place, input } = player
    if (place.at === 'foot') walk(world, place.body, input, suitStats(player).speedTimes)
    if (place.at === 'foot' || place.at === 'turret') lifeSupport(world, player)
    tickReload(world, player)
    if (!input.fire) continue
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

function walk(world: World, body: Body, { forward, right, yaw, jump }: Player['input'], speedTimes: number): void {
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

/** The Cab is invulnerable, and so is the Rocket. Everyone else can be hurt. */
export function damagePlayer(world: World, player: Player, amount: number): void {
  if (player.place.at !== 'foot' && player.place.at !== 'turret') return
  player.hp -= amount * (1 - suitStats(player).absorbs)
  player.hurtAt = world.tick
  if (player.hp <= 0) die(world, player)
}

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

export const playerCommands: HandlersFor<'useResupplyPack' | 'mountTurret' | 'leaveTurret'> = {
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

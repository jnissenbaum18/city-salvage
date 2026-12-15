import { vec, type ModuleId } from '../src/sim/basics.ts'
import { buildCity } from '../src/sim/city/index.ts'
import { BALANCE, CITY_ROCKET_PARTS, MODULES, RECIPES, RESEARCH, TEAM_SIZE, TRUCK_SIZES } from './shared.ts'
import { seconds } from '../src/sim/basics.ts'
import { CITY } from '../src/sim/content/map.ts'
import { fireTurret, hit } from '../src/sim/systems/combat.ts'
import { backpackSize, weaponStats } from '../src/sim/systems/gear.ts'
import { countIn, dropOnGround, newItem } from '../src/sim/systems/items.ts'
import { addModule, createWorld, type Gear } from '../src/sim/world.ts'
import { spawnLoot } from '../src/sim/systems/items.ts'
import { check, feet, play, same, type Person, STRANDED_SHOT } from './harness.ts'

const gearOf = (p: Person, item: string) => p.view.you.inventory.find((i) => i.item === item) as Gear
const robots = (world: ReturnType<typeof play>['world']) => [...world.entities.values()].filter((e) => e.kind === 'unit' && e.unit === 'robot')

function readyForRocket(m: ReturnType<typeof play>) {
  addModule(m.world, 'cargoHold', vec(1, 0, 0), 'working')
  addModule(m.world, 'launchPad', vec(0, 0, 1), 'working')
  m.store({ item: 'metalIngots', count: 500 })
  m.store({ item: 'rareMetals', count: 50 })
  for (const item of CITY_ROCKET_PARTS) m.store({ item, count: 1 })
  m.a.do({ type: 'enterCab', seat: 'passenger' })
  same('Deploy', m.a.do({ type: 'deploy' }), null)
}

export const match: Record<string, () => void> = {
  // ---------- The Cab ----------
  'a second player drives while the Operator is in Scanner Mode'() {
    const m = play(['Ana', 'Ben'])
    const { a, b, run } = m
    a.do({ type: 'enterCab', seat: 'driver' })
    check('alone in the Cab, the Driver is the Operator', a.view.operator === a.view.you.id && a.screen === 'drive')
    a.hold({ forward: 1 })
    run(60)
    a.do({ type: 'switchSeat' })
    same('Scanner Mode', a.screen, 'scanner')
    const { speed } = a.view.truck
    run(10)
    check('the Truck slows gradually', a.view.truck.speed < speed && a.view.truck.speed > 0)
    run(200)
    same('then stops', a.view.truck.speed, 0)
    same('order the Truck', a.do({ type: 'orderTruck', to: vec(100, 0, 0) }), null)
    m.bringToTruck(b)
    same('Ben takes the wheel', b.do({ type: 'enterCab', seat: 'driver' }), null)
    check('which cancels the order', b.view.truck.route === null && b.screen === 'drive')
    same('Ana is still the Operator', b.view.operator, a.view.you.id)
    b.hold({ forward: 1 })
    run(30)
    check('the Truck moves', b.view.truck.speed > 0)
    same('the Driver cannot give Operator commands', b.do({ type: 'deploy' }), 'Only the Operator can do that')
  },

  'leaving the Cab cancels the Truck order'() {
    const { a, run } = play(['Ana'])
    a.do({ type: 'enterCab', seat: 'passenger' })
    a.do({ type: 'orderTruck', to: vec(0, 0, 100) })
    run(60)
    check('it drives itself', a.view.truck.speed > 0)
    a.do({ type: 'leaveCab' })
    run(200)
    check('it stops', a.view.truck.speed === 0 && a.view.truck.position.z < 90)
  },

  'the Operator loses their connection, then comes back'() {
    const { a, b, connect, run } = play(['Ana', 'Ben'])
    a.do({ type: 'enterCab', seat: 'passenger' })
    a.dropConnection()
    run(1)
    same('the seat is free', b.do({ type: 'enterCab', seat: 'passenger' }), null)
    const again = connect('Ana', 'friends')
    run(1)
    check('same player', again.view.you.name === 'Ana' && again.view.you.connected && again.view.team.length === 1)
  },

  // ---------- Queues ----------
  'the three queues run side by side, one job at a time, with nobody in the Cab'() {
    const { world, a, run, stock, inTruck } = play(['Ana'])
    stock(1200, 100)
    world.researched.push('fieldRifles')
    a.do({ type: 'enterCab', seat: 'passenger' })
    same('bullets', a.do({ type: 'fabricate', recipe: 'bullets' }), null)
    same('rifle', a.do({ type: 'fabricate', recipe: 'assaultRifle' }), null)
    same('Cargo Hold', a.do({ type: 'buildModule', module: 'cargoHold', slot: vec(1, 0, 0) }), null)
    same('research', a.do({ type: 'research', tech: 'gunUpgrades' }), null)
    a.do({ type: 'leaveCab' })
    run(seconds(RECIPES.bullets.seconds))
    same('bullets are done, the rifle is next', [inTruck('bullets'), a.view.queues.fabrication.length], [60, 1])
    run(seconds(RECIPES.assaultRifle.seconds))
    check('the rifle is in the Truck', world.truck.hold.some((i) => i.item === 'assaultRifle'))
    run(seconds(MODULES.cargoHold.seconds))
    same('Cargo Hold', a.view.truck.modules.at(-1)!.state, 'working')
    run(seconds(RESEARCH.gunUpgrades.seconds))
    same('researched', a.view.researched, ['fieldRifles', 'gunUpgrades'])
  },

  'Research unlocks recipes, and can be queued in order'() {
    const { a, stock } = play(['Ana'])
    stock(1200, 100)
    a.do({ type: 'enterCab', seat: 'passenger' })
    same('locked', a.do({ type: 'fabricate', recipe: 'scope' }), 'Research Gun Upgrades first')
    same('too early', a.do({ type: 'research', tech: 'marksman' }), 'Research Field Rifles first')
    same('first', a.do({ type: 'research', tech: 'fieldRifles' }), null)
    same('then', a.do({ type: 'research', tech: 'marksman' }), null)
    same('cannot pull out the first', a.do({ type: 'cancelJob', job: a.view.queues.research[0]!.id }), 'Something later in the queue needs it')
  },

  'a locked job can only be cancelled by whoever queued it'() {
    const { a, b, stock, inTruck, run } = play(['Ana', 'Ben'])
    stock(1200)
    a.do({ type: 'enterCab', seat: 'passenger' })
    a.do({ type: 'fabricate', recipe: 'pistol' })
    a.do({ type: 'fabricate', recipe: 'repairKit' })
    const [rifle, vest] = a.view.queues.fabrication.map((j) => j.id)
    same('Ana locks the rifle', a.do({ type: 'lockJob', job: rifle!, locked: true }), null)
    a.do({ type: 'leaveCab' })
    b.do({ type: 'enterCab', seat: 'passenger' })
    same('Ben cannot cancel it', b.do({ type: 'cancelJob', job: rifle! }), 'Locked by Ana')
    same('or unlock it', b.do({ type: 'lockJob', job: rifle!, locked: false }), 'Only the player who queued it can lock or unlock it')
    same('or lock hers', b.do({ type: 'lockJob', job: vest!, locked: true }), 'Only the player who queued it can lock or unlock it')
    same('but can cancel the unlocked one', b.do({ type: 'cancelJob', job: vest! }), null)
    same('for a full refund', inTruck('metalIngots'), 1200 - RECIPES.pistol.cost.metalIngots)
    b.do({ type: 'leaveCab' })
    a.do({ type: 'enterCab', seat: 'passenger' })
    same('Ana can cancel her own', a.do({ type: 'cancelJob', job: rifle! }), null)

    a.do({ type: 'research', tech: 'gunUpgrades' })
    const upgrades = a.view.queues.research[0]!.id
    a.do({ type: 'lockJob', job: upgrades, locked: true })
    a.dropConnection()
    run(1)
    b.do({ type: 'enterCab', seat: 'passenger' })
    same('a lock lapses while its owner is gone', b.do({ type: 'cancelJob', job: upgrades }), null)
  },

  'Modules need free slots, and cancelling one frees them'() {
    const { world, a, stock, inTruck } = play(['Ana'])
    stock(1200, 100)
    world.researched.push('rocketEngineering')
    a.do({ type: 'enterCab', seat: 'passenger' })
    same('taken', a.do({ type: 'buildModule', module: 'cargoHold', slot: vec(0, 0, 0) }), 'Something is already there')
    same('outside', a.do({ type: 'buildModule', module: 'launchPad', slot: vec(1, 0, 1) }), "It doesn't fit in the Truck there")
    same('fits', a.do({ type: 'buildModule', module: 'launchPad', slot: vec(0, 0, 1) }), null)
    same('its slots are reserved', a.do({ type: 'buildModule', module: 'cargoHold', slot: vec(1, 0, 2) }), 'Something is already there')
    a.do({ type: 'cancelJob', job: a.view.queues.construction[0]!.id })
    same('refunded and gone', [inTruck('metalIngots'), a.view.truck.modules.some((x) => x.kind === 'launchPad')], [1200, false])
  },

  'a Truck Expansion keeps the Truck still, then makes it bigger'() {
    const { world, a, run, stock } = play(['Ana'])
    stock(1200)
    a.do({ type: 'enterCab', seat: 'driver' })
    same('needs Research', a.do({ type: 'expandTruck' }), 'Research Truck Expansion I first')
    world.researched.push('truckExpansion')
    same('expand', a.do({ type: 'expandTruck' }), null)
    a.hold({ forward: 1 })
    run(30)
    same('still', a.view.truck.speed, 0)
    run(seconds(TRUCK_SIZES[1].seconds))
    check('bigger, and moving again', a.view.truck.size === 1 && a.view.truck.speed > 0)
  },

  'taking a Module apart never loses what is in it'() {
    const { world, a, run } = play(['Ana'])
    const hold = addModule(world, 'cargoHold', vec(1, 0, 0), 'working')
    a.do({ type: 'enterCab', seat: 'passenger' })
    same('empty, so it can be queued', a.do({ type: 'deconstructModule', module: hold.id }), null)
    hold.contents.push({ item: 'engine', count: 1 })
    run(seconds(MODULES.cargoHold.seconds))
    check('gone', !world.truck.modules.includes(hold))
    same('the engine is in the built-in hold', countIn(world.truck.hold, 'engine'), 1)
  },

  // ---------- Gear ----------
  'a printed upgrade is taken from the Truck and fitted to a gun'() {
    const { a, world, run, stock } = play(['Ana'])
    stock(1200, 100)
    world.researched.push('gunUpgrades')
    a.do({ type: 'enterCab', seat: 'passenger' })
    a.do({ type: 'fabricate', recipe: 'extendedMagazine' })
    a.do({ type: 'fabricate', recipe: 'scope' })
    run(seconds(20))
    a.do({ type: 'leaveCab' })
    for (const item of ['extendedMagazine', 'scope'] as const)
      same('take it', a.do({ type: 'moveStack', item, count: 1, from: { in: 'truckHold' }, to: { in: 'backpack' } }), null)
    const pistol = gearOf(a, 'pistol').id
    same('fit it', a.do({ type: 'fitUpgrade', gear: pistol, upgrade: 'extendedMagazine' }), null)
    same('bigger magazine', weaponStats(gearOf(a, 'pistol'))!.magazine, 18)
    same('pistols take no scope', a.do({ type: 'fitUpgrade', gear: pistol, upgrade: 'scope' }), 'It has no sight slot')
    same('take it off', a.do({ type: 'removeUpgrade', gear: pistol, slot: 'magazine' }), null)
    same('back to normal', [weaponStats(gearOf(a, 'pistol'))!.magazine, countIn(a.view.you.inventory, 'extendedMagazine')], [12, 1])
  },

  "the Suit's Upgrades stop damage, carry more and heal, and stay on the Corpse when you die"() {
    const m = play(['Ana'])
    const { world, a, run } = m
    const ana = m.player(a)
    for (const item of ['lightPlating', 'servos', 'lifeSupport'] as const) ana.inventory.push({ item, count: 1 })
    same('not on a gun', a.do({ type: 'fitUpgrade', gear: gearOf(a, 'pistol').id, upgrade: 'lightPlating' }), 'That goes on your Suit')
    for (const upgrade of ['lightPlating', 'servos', 'lifeSupport'] as const) same(upgrade, a.do({ type: 'fitSuitUpgrade', upgrade }), null)
    same('fitted', Object.keys(ana.suit).sort(), ['lifeSupport', 'plate', 'servos'])
    same('a bigger backpack', backpackSize(ana), BALANCE.backpackCapacity * 1.5)
    hit(world, { kind: 'player', id: ana.id }, 100, STRANDED_SHOT)
    same('15% stopped', Math.round(ana.hp), 15)
    run(seconds(4))
    same('no healing straight after being hurt', Math.round(ana.hp), 15)
    run(seconds(6))
    check('then it heals, 2 a second', ana.hp > 20 && ana.hp < 30)
    hit(world, { kind: 'player', id: ana.id }, 1000, STRANDED_SHOT)
    same('Downed first', ana.place.at, 'downed')
    run(seconds(BALANCE.downed.bleedSeconds) + 1)
    const corpse = [...world.entities.values()].find((e) => e.kind === 'corpse')!
    check('the Upgrades are on the Corpse', corpse.kind === 'corpse' && ['lightPlating', 'servos', 'lifeSupport'].every((u) => countIn(corpse.contents, u as never) === 1))
    run(seconds(30))
    same('back in a bare Suit', [ana.place.at, ana.suit], ['foot', {}])
  },

  'a gun keeps its Upgrades when handed over'() {
    const m = play(['Ana', 'Ben'])
    const { world, a, b } = m
    const [ana, ben] = [m.player(a), m.player(b)]
    const pistol = gearOf(a, 'pistol').id
    ana.inventory.push({ item: 'extendedMagazine', count: 1 })
    a.do({ type: 'fitUpgrade', gear: pistol, upgrade: 'extendedMagazine' })
    same('drop it', a.do({ type: 'moveGear', gear: pistol, from: { in: 'backpack' }, to: { in: 'ground' } }), null)
    same('no longer held', ana.held, null)
    const onGround = [...world.entities.values()].find((e) => e.kind === 'item')!
    ben.place = structuredClone(ana.place)
    same('Ben picks it up', b.do({ type: 'moveGear', gear: pistol, from: { in: 'entity', id: onGround.id }, to: { in: 'backpack' } }), null)
    same('with the magazine in it', (ben.inventory.find((i) => 'id' in i && i.id === pistol) as Gear).fitted, { magazine: 'extendedMagazine' })
    check('nothing left on the ground', !world.entities.has(onGround.id))
  },

  // ---------- The Truck under attack ----------
  'Modules and the Truck have separate health, and Repair Kits fix either'() {
    const m = play(['Ana'])
    const { world, a } = m
    const fabricator = world.truck.modules[0]!
    hit(world, { kind: 'module', id: fabricator.id }, 400, STRANDED_SHOT)
    hit(world, { kind: 'truck' }, 1000, STRANDED_SHOT)
    same('separate', [fabricator.hp, world.truck.hp], [100, 4000])
    same('no kit', a.do({ type: 'repair', what: { the: 'truck' } }), 'You need a Repair Kit')
    m.player(a).inventory.push({ item: 'repairKit', count: 3 })
    a.do({ type: 'repair', what: { the: 'module', id: fabricator.id } })
    a.do({ type: 'repair', what: { the: 'truck' } })
    same('both repaired', [fabricator.hp, world.truck.hp], [350, 4500])
    fabricator.hp = MODULES.fabricator.hp
    same('undamaged', a.do({ type: 'repair', what: { the: 'module', id: fabricator.id } }), "It isn't damaged")
    same('one kit left', countIn(a.view.you.inventory, 'repairKit'), 1)
  },

  'a Manned Turret uses turret ammo from any Cargo Hold'() {
    const { world, a, run } = play(['Ana'])
    const mount = addModule(world, 'turretMount', vec(1, 0, 0), 'working')
    mount.turret = 'manned'
    const hold = addModule(world, 'cargoHold', vec(1, 0, 1), 'working')
    hold.contents.push({ item: 'turretAmmo', count: 3 })
    same('get on', a.do({ type: 'mountTurret', module: mount.id }), null)
    a.hold({ fire: true })
    run(10)
    same('one shot every sixth of a second, not every tick', countIn(hold.contents, 'turretAmmo'), 1)
    run(30)
    same('empty', countIn(hold.contents, 'turretAmmo'), 0)
    check('no ammo, no shot', !fireTurret(world, mount, vec(0, 0, 1)))
  },

  // ---------- Nothing can make the match unwinnable ----------
  'losing every Robot with no way to make one brings a free one'() {
    const m = play(['Ana'])
    const { world, run } = m
    same('five to start', robots(world).length, 5)
    m.stock(60)
    for (const r of robots(world)) hit(world, { kind: 'entity', id: r.id }, 999, STRANDED_SHOT)
    run(BALANCE.freeRobotDelay + 5)
    same('they can afford one, so none is free', robots(world).length, 0)
    for (const x of world.truck.modules) x.contents = []
    run(BALANCE.freeRobotDelay + 5)
    same('now it comes', robots(world).length, 1)
    run(BALANCE.freeRobotDelay * 2)
    same('only one', robots(world).length, 1)
  },

  'Rocket Parts survive a despawned Corpse and a lost player, and a destroyed Cargo Hold spills everything in it'() {
    const m = play(['Ana', 'Ben'])
    const { world, a, b, run } = m
    const onGround = (item: string) => [...world.entities.values()].some((e) => e.kind === 'item' && e.contents.some((i) => i.item === item))
    m.player(a).inventory.push({ item: 'engine', count: 1 })
    hit(world, { kind: 'player', id: a.view.you.id }, 999, STRANDED_SHOT)
    run(seconds(BALANCE.downed.bleedSeconds) + 1 + BALANCE.corpseLifetime + 1)
    check('engine', onGround('engine') && ![...world.entities.values()].some((e) => e.kind === 'corpse'))
    const hold = addModule(world, 'cargoHold', vec(1, 0, 0), 'working')
    hold.contents.push({ item: 'fuelCell', count: 1 }, { item: 'metalIngots', count: 100 })
    hit(world, { kind: 'module', id: hold.id }, 9999, STRANDED_SHOT)
    check('the fuel cell and the Salvage, for anyone to pick up', onGround('fuelCell') && onGround('metalIngots'))
    m.player(b).inventory.push({ item: 'flightComputer', count: 1 })
    b.dropConnection()
    check('flight computer', onGround('flightComputer'))
  },

  'loot changes between matches, but there is always one of each Rocket Part'() {
    const city = buildCity({ ...CITY, crashSites: [] })
    const found = new Set<string>()
    for (let seed = 0; seed < 200; seed++) {
      const world = createWorld(city, seed)
      spawnLoot(world)
      const items = [...world.entities.values()].filter((e) => e.kind === 'item')
      for (const part of CITY_ROCKET_PARTS) same(part, items.filter((e) => e.contents[0]!.item === part).length, 1)
      const { x, z } = city.lootSpots[0]!.at
      found.add(items.find((e) => e.position.x === x && e.position.z === z)?.contents[0]?.item ?? 'nothing')
    }
    check(`different things at the same point (${[...found]})`, found.size >= 6)
  },

  // ---------- Pings ----------
  'anyone can Ping on the map, or at what they are looking at'() {
    const m = play(['Ana', 'Ben'])
    const { world, a, b } = m
    same('map', b.do({ type: 'pingMap', meaning: 'go', at: vec(50, 0, 50), follows: null }), null)
    same('everyone sees it', a.view.pings[0]!.by, b.view.you.id)
    m.player(a).place = { at: 'foot', body: { position: vec(50, 0, 0), falling: 0, grounded: true } }
    dropOnGround(world, [{ item: 'engine', count: 1 }], vec(50, 0, 20))
    const engine = [...world.entities.keys()].at(-1)
    a.hold({ pitch: -0.05 })
    same('look at the engine', a.do({ type: 'pingAim', meaning: 'loot' }), null)
    same('it marks the engine', a.view.pings[1]!.follows, engine)
    a.hold({ yaw: 1, pitch: -0.3 })
    a.do({ type: 'pingAim', meaning: 'danger' })
    const ground = a.view.pings[2]!
    check('or the ground', ground.follows === null && Math.abs(ground.at.y) < 0.1)
    a.hold({ pitch: 1 })
    same('but not the sky', a.do({ type: 'pingAim', meaning: 'go' }), 'Nothing there to Ping')
    for (let i = 0; i < 5; i++) b.do({ type: 'pingMap', meaning: 'go', at: vec(i, 0, 0), follows: null })
    same('three each', b.view.pings.filter((p) => p.by === b.view.you.id).map((p) => p.at.x), [2, 3, 4])
  },

  // ---------- Winning and losing ----------
  'alone, from Deploy to Extraction, with one aborted countdown'() {
    const m = play(['Ana'])
    const { a, run } = m
    readyForRocket(m)
    same('Hull first', a.do({ type: 'installPart', part: 'engine' }), 'Finish the Rocket Hull first')
    same('Hull', a.do({ type: 'buildHull' }), null)
    run(BALANCE.hullBuildTime)
    for (const part of CITY_ROCKET_PARTS) same(part, a.do({ type: 'installPart', part }), null)
    same('countdown starts with the last part', a.view.phase.name, 'countdown')
    run(BALANCE.launchCountdown)
    same('aborted, because the Operator in the Cab is not aboard', a.view.phase.name, 'deployed')
    a.do({ type: 'restartCountdown' })
    a.do({ type: 'leaveCab' })
    a.do({ type: 'boardRocket' })
    same('aboard', a.screen, 'aboard')
    run(BALANCE.launchCountdown)
    const { phase } = a.view
    check('Extraction', phase.name === 'ended' && phase.outcome.result === 'extraction')
  },

  'someone aboard is enough, and the others are left behind'() {
    const m = play(['Ana', 'Ben'])
    const { a, b, run } = m
    readyForRocket(m)
    a.do({ type: 'buildHull' })
    run(BALANCE.hullBuildTime)
    for (const part of CITY_ROCKET_PARTS) a.do({ type: 'installPart', part })
    same('board', b.do({ type: 'boardRocket' }), null)
    run(BALANCE.launchCountdown)
    const { phase } = a.view
    check('only Ben survives', phase.name === 'ended' && phase.outcome.result === 'extraction' && phase.outcome.survivors.join() === b.view.you.id)
  },

  'once Deployed, damage to the Launch Pad is damage to the Truck'() {
    const m = play(['Ana'])
    readyForRocket(m)
    const pad = m.world.truck.modules.find((x) => x.kind === 'launchPad')!
    hit(m.world, { kind: 'module', id: pad.id as ModuleId }, 1000, STRANDED_SHOT)
    same('Truck', [m.world.truck.hp, pad.hp], [4000, MODULES.launchPad.hp])
    same('it cannot be taken apart', m.a.do({ type: 'deconstructModule', module: pad.id }), 'The Launch Pad has been Deployed')
  },

  'a player goes Downed, bleeds out, leaves a Corpse, and respawns; the Cab is safe'() {
    const m = play(['Ana', 'Ben'])
    const { world, a, b, run } = m
    a.do({ type: 'enterCab', seat: 'driver' })
    hit(world, { kind: 'player', id: a.view.you.id }, 999, STRANDED_SHOT)
    hit(world, { kind: 'player', id: b.view.you.id }, 999, STRANDED_SHOT)
    run(1)
    same('Ana is safe, Ben is not', [a.screen, b.screen], ['drive', 'downed'])
    run(seconds(BALANCE.downed.bleedSeconds) + 1)
    same('nobody revived him', b.screen, 'dead')
    run(seconds(TEAM_SIZE[2].respawnSeconds))
    same('Ben is back', b.screen, 'firstPerson')
    check('with a pistol in hand', b.view.you.held === gearOf(b, 'pistol').id && Number.isFinite(feet(m.player(b)).x))
  },
}

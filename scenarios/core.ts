import { distance, seconds, vec, type EntityId, type Vec3 } from '../src/sim/basics.ts'
import { buildCity, groundHeight } from '../src/sim/city/index.ts'
import type { Command } from '../src/sim/commands.ts'
import type { WeaponKind } from '../src/sim/content/index.ts'
import { CITY } from '../src/sim/content/map.ts'
import { explode } from '../src/sim/systems/combat.ts'
import { addWreckage, countIn, dropOnGround, newItem } from '../src/sim/systems/items.ts'
import { shotIntoTruck } from '../src/sim/systems/truck-back.ts'
import { addModule, addUnit, type Stranded, type Gear, type Unit, type World } from '../src/sim/world.ts'
import { BALANCE, FALLING_WRECKAGE, FALLS, ROLES, TEAM_SIZE, UNITS, WEAPONS } from './shared.ts'
import { check, feet, play, same, dummy, down } from './harness.ts'

type M = ReturnType<typeof play>
const city = buildCity({ ...CITY, crashSites: [] }) // the real city, without the Stranded (they have their own scenarios)
const on = (x: number, z: number): Vec3 => vec(x, groundHeight(city, x, z), z)
const units = (world: World, kind = 'robot') => [...world.entities.values()].filter((e): e is Unit => e.kind === 'unit' && e.unit === kind)
const put = (m: M, p: M['a'], at: Vec3) => { m.player(p).place = { at: 'foot', body: { position: at, falling: 0, grounded: true } } }
const latest = (world: World) => [...world.entities.keys()].at(-1)!
/** One long building east of the Truck, 6 m tall, with its only doorway on the far side. */
const hangar = buildCity({ size: 200, truckStart: { x: 0, z: 0 }, hills: [], streetLoot: [], wreckage: [], crashSites: [],
  buildings: [{ x: 40, z: 0, width: 30, depth: 60, height: 6, rooms: 1, doors: ['east'], inside: [] }] })

/** Puts a gun in someone's hands, 100 m from the Truck so nothing else is in the way. */
function arm(m: M, kind: WeaponKind, p = m.a): Gear {
  const gun = newItem(m.world, kind, 1) as Gear
  m.player(p).inventory.push(gun)
  m.player(p).held = gun.id
  put(m, p, vec(100, 0, 0))
  return gun
}
/** An enemy this far in front of them, too tough to die unless told otherwise. */
function enemyAt(m: M, away: number, hp = 10_000): Stranded {
  const it = dummy(m.world, vec(100, 0, away))
  it.hp = hp
  return it
}
const level = { pitch: -0.03 } // at something's chest rather than over its head

export const core: Record<string, () => void> = {
  // ---------- Shooting ----------
  'a gun fires at its own rate, empties, reloads itself, and needs ammunition'() {
    const m = play(['Ana'])
    const gun = arm(m, 'assaultRifle')
    const enemy = enemyAt(m, 10)
    m.player(m.a).inventory.find((i) => i.item === 'bullets' && 'count' in i && (i.count = 10))
    m.a.hold({ ...level, fire: true })
    m.run(30)
    same('ten shots in a second', [gun.loaded, 10_000 - enemy.hp], [20, 200])
    m.run(62)
    check('empty, so it is reloading', gun.loaded === 0 && m.player(m.a).reloading !== null)
    m.a.hold({})
    m.run(seconds(WEAPONS.assaultRifle.reload))
    same('with the ten that were left', [gun.loaded, countIn(m.player(m.a).inventory, 'bullets')], [10, 0])
    same('no more', m.a.do({ type: 'reload' }), 'You have no ammunition for it')
  },

  'a quick click fires once, even when it is let go before the next tick'() {
    const m = play(['Ana'])
    const gun = arm(m, 'assaultRifle')
    m.a.hold({ ...level, fire: true })
    m.a.hold({ ...level }) // pressed and let go between two ticks
    m.run(1)
    same('one shot', gun.loaded, WEAPONS.assaultRifle.magazine - 1)
    m.run(30)
    same('and no more after it', gun.loaded, WEAPONS.assaultRifle.magazine - 1)
  },

  'changing guns stops a reload'() {
    const m = play(['Ana'])
    const rifle = arm(m, 'assaultRifle')
    rifle.loaded = 5
    const pistol = m.player(m.a).inventory.find((i) => i.item === 'pistol') as Gear
    pistol.loaded = 3
    same('reload', m.a.do({ type: 'reload' }), null)
    m.a.do({ type: 'equip', gear: pistol.id })
    m.run(seconds(5))
    same('neither was filled', [rifle.loaded, pistol.loaded], [5, 3])
    pistol.loaded = WEAPONS.pistol.magazine
    same('a full gun does not reload', m.a.do({ type: 'reload' }), "It's full")
  },

  'a shotgun is strong close up and weak further away'() {
    const damageAt = (away: number, ticks = 150) => {
      const m = play(['Ana'])
      arm(m, 'shotgun')
      const enemy = enemyAt(m, away)
      m.a.hold({ ...level, fire: true })
      m.run(ticks)
      return 10_000 - enemy.hp
    }
    same('every pellet of one shot, point blank', damageAt(1, 1), WEAPONS.shotgun.damage * WEAPONS.shotgun.pellets)
    const [close, far, beyond] = [damageAt(3), damageAt(20), damageAt(40)]
    check(`close ${close}, far ${far}, beyond its range ${beyond}`, close > far * 2 && far > 0 && beyond === 0)
  },

  'a sniper rifle sees and kills from where the others cannot'() {
    const m = play(['Ana'])
    arm(m, 'sniperRifle')
    const enemy = enemyAt(m, 95, 100)
    m.a.hold({ pitch: -0.005 })
    m.run(3)
    check('too far to see', !m.a.view.entities.some((e) => e.id === enemy.id))
    m.a.hold({ pitch: -0.005, aim: true, yaw: 1 })
    m.run(3)
    check('or with the scope pointing elsewhere', !m.a.view.entities.some((e) => e.id === enemy.id))
    m.a.hold({ pitch: -0.005, aim: true })
    m.run(3)
    check('but in the scope, there it is', m.a.view.entities.some((e) => e.id === enemy.id))
    m.a.hold({ pitch: -0.005, aim: true, fire: true })
    m.run(1)
    check('one shot', down(m.world, enemy.id))
  },

  'a rocket flies, then hurts everything near where it lands, but not the team'() {
    const m = play(['Ana', 'Ben'])
    arm(m, 'rocketLauncher')
    const [middle, edge, away] = [enemyAt(m, 40), dummy(m.world, vec(103, 0, 40)), dummy(m.world, vec(110, 0, 40))]
    const before = [edge.hp, away.hp]
    put(m, m.b, vec(97, 0, 40))
    m.a.hold({ ...level, pitch: -0.015, fire: true })
    m.run(1)
    m.a.hold({})
    m.run(20)
    same('not there yet', middle.hp, 10_000)
    m.run(20)
    check('most in the middle, less at the edge, none beyond', 10_000 - middle.hp > 100 && edge.hp < before[0]! && away.hp === before[1])
    same('Ben is fine', m.player(m.b).hp, BALANCE.playerHp)
  },

  'the team cannot shoot itself, but enemies can shoot it'() {
    const m = play(['Ana', 'Ben'])
    arm(m, 'assaultRifle')
    put(m, m.b, vec(100, 0, 5))
    m.a.hold({ ...level, fire: true })
    m.run(30)
    same('Ben is fine', m.player(m.b).hp, BALANCE.playerHp)
    explode(m.world, { side: 'stranded', self: { kind: 'entity', id: -1 as EntityId } }, vec(100, 1, 5), 4, 50)
    check('now he is not', m.player(m.b).hp < BALANCE.playerHp)
  },

  'walls stop bullets and explosions'() {
    const m = play(['Ana'], city)
    arm(m, 'assaultRifle')
    put(m, m.a, on(-44, 18)) // north of a building with its only door on the east side
    const enemy = dummy(m.world, on(-44, 9))
    const { hp } = enemy
    m.a.hold({ yaw: Math.PI, fire: true })
    m.run(30)
    explode(m.world, { side: 'team', self: { kind: 'truck' } }, vec(-44, on(-44, 13).y + 1, 13), 8, 100)
    same('untouched inside', enemy.hp, hp)
  },

  'a rocket that hits a wall hurts whoever is standing beside it'() {
    const m = play(['Ana'], city)
    arm(m, 'rocketLauncher')
    put(m, m.a, on(-44, 24)) // facing the north wall of a building, at z = 12
    const beside = dummy(m.world, on(-41.5, 13))
    const { hp } = beside
    m.a.hold({ yaw: Math.PI, fire: true })
    m.run(30)
    check('hurt or dead', beside.hp < hp)
  },

  'you hear gunfire nearby, and a silencer keeps it close'() {
    const m = play(['Ana', 'Ben'])
    const gun = arm(m, 'pistol')
    const heard = (away: number) => {
      put(m, m.b, vec(100, 0, -away))
      m.player(m.a).nextShotAt = 0
      m.a.hold({ fire: true })
      m.run(1)
      return m.b.view.events.some((e) => e.type === 'noise')
    }
    same('loud', [heard(50), heard(150)], [true, false])
    gun.fitted.muzzle = 'silencer'
    same('silenced', [heard(10), heard(50)], [true, false])
  },

  'a Resupply Pack heals you and refills the gun in your hands'() {
    const m = play(['Ana'])
    const gun = arm(m, 'shotgun')
    const me = m.player(m.a)
    ;[gun.loaded, me.hp] = [0, 20]
    same('none', m.a.do({ type: 'useResupplyPack' }), 'You need a Resupply Pack')
    me.inventory.push({ item: 'resupplyPack', count: 1 })
    same('use it', m.a.do({ type: 'useResupplyPack' }), null)
    same('health, loaded, spare, packs', [me.hp, gun.loaded, countIn(me.inventory, 'shells'), countIn(me.inventory, 'resupplyPack')], [100, 6, 12, 0])
  },

  // ---------- The Truck ----------
  'an Auto Turret fires at enemies the team can see, while it has ammo'() {
    const m = play(['Ana'])
    addModule(m.world, 'turretMount', vec(1, 0, 0), 'working').turret = 'auto'
    const near = dummy(m.world, vec(0, 0, 25))
    m.run(30)
    same('no ammo', near.hp, TEAM_SIZE[1].enemyHealth * ROLES.rifleman.hp)
    m.store({ item: 'turretAmmo', count: 100 })
    m.run(90)
    check('down', down(m.world, near.id))
    const left = m.inTruck('turretAmmo')
    dummy(m.world, vec(0, 0, 80))
    m.run(30)
    same('too far away to waste any on', m.inTruck('turretAmmo'), left)
  },

  'a shot at the Truck hits the Module at that spot, whichever way the Truck faces'() {
    const { world } = play(['Ana'])
    const fabricator = world.truck.modules[0]! // back left corner, bottom
    const north = vec(0, 0, 1)
    const shot = (x: number, y: number, z: number, d = north) => shotIntoTruck(world, vec(x, y, z), d, 100)?.target
    same('into the open end, back left', shot(-0.7, 1.5, -10), { kind: 'module', id: fabricator.id })
    same('back right is empty, so it flies through to the Cab', shot(0.7, 1.5, -10), { kind: 'truck' })
    same('the wheels', shot(-0.7, 0.5, -10), { kind: 'truck' })
    check('the side is solid', Math.abs(shotIntoTruck(world, vec(10, 1.5, -1.4), vec(-1, 0, 0), 100)!.t - (10 - 1.4)) <= 0.15)
    world.truck.heading = Math.PI // now facing south
    same('it turned with the Truck', [shot(0.7, 1.5, 10, vec(0, 0, -1)), shot(-0.7, 1.5, 10, vec(0, 0, -1))].map((t) => t?.kind), ['module', 'truck'])
  },

  'the Truck bumps people and Robots aside without hurting them'() {
    const m = play(['Ana', 'Ben'])
    const { world, a, b, run } = m
    put(m, b, vec(0.3, 0, 12))
    const robot = units(world)[0]!
    robot.position = vec(0, 0, 18)
    a.do({ type: 'enterCab', seat: 'driver' })
    a.hold({ forward: 1 })
    for (let i = 0; i < 120; i++) {
      run(1)
      for (const at of [feet(m.player(b)), robot.position])
        check(`never inside the Truck (tick ${i})`, Math.hypot(at.x - world.truck.position.x, at.z - world.truck.position.z) > 2.4)
    }
    check('it drove past', world.truck.position.z > 25)
    same('unhurt', [m.player(b).hp, robot.hp], [BALANCE.playerHp, UNITS.robot.hp])
  },

  'an ordered Truck turns at a limited rate, and still gets round corners'() {
    const m = play(['Ana'], city)
    m.a.do({ type: 'enterCab', seat: 'passenger' })
    for (const [x, z] of [[-66, -66], [66, 88], [-110, 20]] as const) {
      same('order', m.a.do({ type: 'orderTruck', to: on(x, z) }), null)
      let { heading } = m.world.truck
      for (let i = 0; i < 3600 && m.world.truck.route; i++) {
        m.run(1)
        check('never snaps round', Math.abs(m.world.truck.heading - heading) < 0.04)
        heading = m.world.truck.heading
      }
      const { position } = m.world.truck
      check(`at ${x},${z} (${position.x.toFixed(1)},${position.z.toFixed(1)})`, Math.hypot(position.x - x, position.z - z) < 3)
    }
  },

  // ---------- Vision ----------
  'enemies show only while someone can see them, and what was seen stays Mapped'() {
    const m = play(['Ana', 'Ben'], city)
    const { world, a, b, run } = m
    const enemy = dummy(world, on(-44, 5)) // inside a building with its only door on the east side
    const shown = () => b.view.entities.some((e) => e.id === enemy.id)
    put(m, a, on(-44, 20))
    run(3)
    check('hidden by the wall', !shown())
    put(m, a, on(-40, 0))
    run(3)
    check('Ana walks in, and Ben sees it too', shown())
    const floor = city.surfaces.find((s) => s.kind === 'wall' && s.normal.x > 0 && Math.abs(s.centre.x + 53.6) < 0.1 && Math.abs(s.centre.z) < 3)!.id
    check('the inside wall is bright', b.view.observedSurfaces.includes(floor) && b.state.mapped.has(floor))
    put(m, a, on(22, 66))
    run(3)
    check('then it is gone, and the wall is only Mapped', !shown() && !b.view.observedSurfaces.includes(floor) && b.state.mapped.has(floor))
  },

  'a teammate is a Silhouette only when someone else can see them'() {
    const m = play(['Ana', 'Ben', 'Cat'], city)
    const cat = m.people[2]!
    put(m, m.b, on(-44, 4))
    put(m, cat, on(88, 88))
    m.run(3)
    const ben = () => m.a.view.team.find((t) => t.name === 'Ben')!.silhouette
    same('alone indoors', ben(), false)
    put(m, cat, on(-40, 0))
    m.run(3)
    same('Cat is with him', ben(), true)
  },

  // ---------- Units ----------
  'Robots strip Wreckage, carry it to the Truck, then wait beside it'() {
    const m = play(['Ana'])
    const { world, a, run } = m
    addWreckage(world, 'car', [{ item: 'metalIngots', count: 60 }, { item: 'rareMetals', count: 5 }], vec(20, 0, 10))
    const wreckage = latest(world)
    run(3)
    a.do({ type: 'enterCab', seat: 'passenger' })
    same('gather', a.do({ type: 'orderUnits', units: units(world).map((r) => r.id), order: { do: 'gather', wreckage } }), null)
    a.do({ type: 'leaveCab' })
    run(seconds(60))
    same('all of it, with nobody in the Cab', [m.inTruck('metalIngots'), m.inTruck('rareMetals'), world.entities.has(wreckage)], [60, 5, false])
    check('idle beside the Truck', units(world).every((r) => r.order.do === 'idle' && r.carrying.length === 0 && distance(r.position, world.truck.position) < 6))
  },

  'with no room in the Truck, a Robot waits with its load and carries on once there is'() {
    const m = play(['Ana'])
    const { world, a, run } = m
    m.store({ item: 'metalIngots', count: 145 }) // five short of full
    addWreckage(world, 'scrapHeap', [{ item: 'metalIngots', count: 30 }], vec(15, 0, 0))
    const wreckage = latest(world)
    run(3)
    const robot = units(world)[0]!
    a.do({ type: 'enterCab', seat: 'passenger' })
    a.do({ type: 'orderUnits', units: [robot.id], order: { do: 'gather', wreckage } })
    run(seconds(40))
    same('waiting with the rest', [countIn(robot.carrying, 'metalIngots'), m.inTruck('metalIngots'), robot.order.do], [15, 150, 'gather'])
    world.truck.hold = []
    run(seconds(40))
    same('then it finishes the job', [m.inTruck('metalIngots'), robot.order.do], [25, 'idle'])
    world.truck.hold = [{ item: 'metalIngots', count: 150 }]
    robot.carrying = [{ item: 'metalIngots', count: 7 }]
    a.do({ type: 'orderUnits', units: [robot.id], order: { do: 'drop' } })
    run(1)
    const dropped = world.entities.get(latest(world))!
    check('or drops it when told', robot.carrying.length === 0 && dropped.kind === 'item' && countIn(dropped.contents, 'metalIngots') === 7)
  },

  'a Robot fetches a Rocket Part from inside a building, while the Truck moves away'() {
    const m = play(['Ana', 'Ben'], city)
    const { world, a, b, run } = m
    dropOnGround(world, [{ item: 'engine', count: 1 }], on(-50, -8))
    const engine = latest(world)
    const before = m.inTruck('engine')
    a.do({ type: 'enterCab', seat: 'passenger' })
    const robot = units(world)[0]!
    const fetch: Command = { type: 'orderUnits', units: [robot.id], order: { do: 'fetch', item: engine } }
    run(3)
    same('nobody has seen it', a.do(fetch), "The team can't see that")
    put(m, b, on(-44, 0))
    run(3)
    same('Ben finds it', a.do(fetch), null)
    a.do({ type: 'orderTruck', to: on(66, 22) })
    run(seconds(120))
    same('it caught up with the Truck', [m.inTruck('engine') - before, robot.order.do], [1, 'idle'])
  },

  'each Unit only does what it can'() {
    const m = play(['Ana'])
    const { world, a, run } = m
    addUnit(world, 'scoutDrone', vec(5, 2.5, 5))
    addUnit(world, 'combatDrone', vec(5, 2.5, 0))
    addWreckage(world, 'scrapHeap', [{ item: 'metalIngots', count: 10 }], vec(15, 0, 0))
    const wreckage = latest(world)
    run(3)
    const [scout, combat, robot] = [units(world, 'scoutDrone')[0]!, units(world, 'combatDrone')[0]!, units(world)[0]!]
    const gather = { do: 'gather', wreckage } as const
    same('on foot', a.do({ type: 'orderUnits', units: [robot.id], order: gather }), 'Only the Operator in Scanner Mode can do that')
    a.do({ type: 'enterCab', seat: 'passenger' })
    same('Drones do not gather', a.do({ type: 'orderUnits', units: [scout.id, combat.id], order: gather }), 'None of those Units can do that')
    same('with everything selected, the Robot goes', a.do({ type: 'orderUnits', units: [scout.id, combat.id, robot.id], order: gather }), null)
    same('only the Robot', [scout.order.do, robot.order.do], ['idle', 'gather'])
    same('nor can you gather a player’s loot', a.do({ type: 'orderUnits', units: [robot.id], order: { do: 'attack', target: wreckage } }), "That isn't one of the Stranded")
    a.do({ type: 'orderUnits', units: [scout.id], order: { do: 'move', to: vec(60, 0, 0) } })
    run(seconds(8))
    check('the Scout Drone is there, off the ground', Math.abs(scout.position.x - 60) < 1 && scout.position.y > 2 && scout.order.do === 'idle')
  },

  'a Combat Drone hunts down what it is sent after, and a Repair Drone spends Salvage on the Truck'() {
    const m = play(['Ana'])
    const { world, a, run } = m
    addUnit(world, 'combatDrone', vec(5, 2.5, 0))
    addUnit(world, 'repairDrone', vec(-5, 2.5, 0))
    const enemy = dummy(world, vec(0, 0, 38))
    run(3)
    a.do({ type: 'enterCab', seat: 'passenger' })
    same('attack', a.do({ type: 'orderUnits', units: [units(world, 'combatDrone')[0]!.id], order: { do: 'attack', target: enemy.id } }), null)
    run(seconds(8))
    check('down, and the Drone stops', down(world, enemy.id) && units(world, 'combatDrone')[0]!.order.do === 'idle')
    world.truck.hp -= 100
    m.store({ item: 'metalIngots', count: 3 })
    a.do({ type: 'orderUnits', units: [units(world, 'repairDrone')[0]!.id], order: { do: 'repairTruck' } })
    run(seconds(10))
    same('three Ingots’ worth', [BALANCE.truckHp - world.truck.hp, m.inTruck('metalIngots')], [40, 0])
  },

  'Drones fly straight over buildings, not round them'() {
    const m = play(['Ana'], hangar)
    const { world, a, run } = m
    addUnit(world, 'scoutDrone', vec(10, 2.5, 0))
    run(1)
    const scout = units(world, 'scoutDrone')[0]!
    a.do({ type: 'enterCab', seat: 'passenger' })
    same('across the hangar', a.do({ type: 'orderUnits', units: [scout.id], order: { do: 'move', to: vec(70, 0, 0) } }), null)
    let overRoof = 0
    for (let t = 0; t < seconds(8); t++) {
      run(1)
      if (Math.abs(scout.position.x - 40) < 15 && Math.abs(scout.position.z) < 30) overRoof = Math.max(overRoof, scout.position.y)
    }
    check('it went over the 6 m roof', overRoof > 6.3)
    check('and came down on the far side in time', Math.abs(scout.position.x - 70) < 1 && scout.position.y < 3 && scout.order.do === 'idle')
  },

  'a Drone above a roof cannot see inside, so it comes down and flies in through the doorway'() {
    const m = play(['Ana'], hangar)
    const { world, a, run } = m
    dropOnGround(world, [{ item: 'engine', count: 1 }], vec(40, 0, 20))
    const engine = latest(world)
    addUnit(world, 'scoutDrone', vec(40, 9, 20))
    run(4)
    const scout = units(world, 'scoutDrone')[0]!
    check('the roof hides it', !world.knowledge.observedEntities.has(engine))
    a.do({ type: 'enterCab', seat: 'passenger' })
    a.do({ type: 'orderUnits', units: [scout.id], order: { do: 'move', to: vec(38, 0, 18) } })
    run(seconds(20))
    check('it is inside, low down', Math.abs(scout.position.x - 38) < 1 && Math.abs(scout.position.z - 18) < 1 && scout.position.y < 4)
    check('and sees it', world.knowledge.observedEntities.has(engine))
  },

  'something under a parked Truck can still be reached'() {
    const m = play(['Ana'])
    const { world, a, run } = m
    world.truck.size = 2 // the biggest, so its middle is out of arm's reach
    dropOnGround(world, [{ item: 'engine', count: 1 }], world.truck.position)
    const engine = latest(world)
    m.bringToTruck(a)
    run(3)
    const robot = units(world)[0]!
    a.do({ type: 'enterCab', seat: 'passenger' })
    same('a Robot', a.do({ type: 'orderUnits', units: [robot.id], order: { do: 'fetch', item: engine } }), null)
    run(seconds(10))
    same('got it', m.inTruck('engine'), 1)
    dropOnGround(world, [{ item: 'fuelCell', count: 1 }], world.truck.position)
    a.do({ type: 'leaveCab' })
    same('a player', a.do({ type: 'moveStack', item: 'fuelCell', count: 1, from: { in: 'entity', id: latest(world) }, to: { in: 'backpack' } }), null)
  },

  // ---------- Falling Wreckage ----------
  'spaceship Wreckage keeps falling: everyone sees it coming, and Robots and players can use it'() {
    const m = play(['Ana'], city)
    const { world, a, run } = m
    const start = world.entities.size
    let falls = 0
    for (let t = 0; t < 20 * 60 && falls < 4; t++) {
      run(30)
      const falling = [...world.entities.values()].find((e) => e.kind === 'falling')
      if (!falling || falling.kind !== 'falling') continue
      falls++
      check('everyone can see it', a.view.entities.some((e) => e.id === falling.id))
      check('it misses the Truck', distance(falling.position, world.truck.position) >= FALLS.clearOfTruck - 1)
      const before = world.entities.size
      run(seconds(FALLS.visibleFor))
      const landed = [...world.entities.values()].find((e) => e.kind === 'wreckage' && e.wreck === falling.wreck)!
      check('Wreckage', landed.kind === 'wreckage' && countIn(landed.contents, 'rareMetals') > 0)
      same('and loot around it', world.entities.size, before + FALLING_WRECKAGE[falling.wreck].scatters.length)
    }
    same('again and again', falls, 4)
    check('nothing else appeared', world.entities.size > start)
    same('chances', Object.values(FALLING_WRECKAGE).reduce((sum, w) => sum + w.chance, 0), 100)
  },

  // ---------- Team size ----------
  'smaller teams meet weaker enemies and respawn sooner'() {
    const alone = play(['1'])
    const four = play(['1', '2', '3', '4'])
    const hp = (m: M) => dummy(m.world, vec(50, 0, 50)).hp
    check('weaker', hp(alone) < hp(four))
    for (const m of [alone, four]) m.player(m.a).hp = 1
    for (const m of [alone, four]) explode(m.world, { side: 'stranded', self: { kind: 'truck' } }, vec(feet(m.player(m.a)).x, 1, feet(m.player(m.a)).z), 3, 900)
    for (const m of [alone, four]) m.run(seconds(BALANCE.downed.bleedSeconds + TEAM_SIZE[1].respawnSeconds) + 1)
    same('back sooner', [alone.a.screen, four.a.screen], ['firstPerson', 'dead'])
    four.people[3]!.dropConnection()
    four.people[2]!.dropConnection()
    const { hp: now } = dummy(four.world, vec(50, 0, 50))
    same('it follows who is left', now, ROLES.rifleman.hp * TEAM_SIZE[2].enemyHealth)
  },
}

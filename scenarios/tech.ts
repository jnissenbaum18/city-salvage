import { seconds, vec } from '../src/sim/basics.ts'
import { MODULES, RECIPES, RESEARCH, TRUCK_SIZES, keysOf, type TechKind } from '../src/sim/content/index.ts'
import { addWreckage } from '../src/sim/systems/items.ts'
import { addUnit, type Unit, type World } from '../src/sim/world.ts'
import { BALANCE, UNITS } from './shared.ts'
import { check, play, same, dummy, down } from './harness.ts'

const units = (world: World, kind: string) => [...world.entities.values()].filter((e): e is Unit => e.kind === 'unit' && e.unit === kind)

export const tech: Record<string, () => void> = {
  'the tech tree has three branches of 10 to 15 steps, and everything it unlocks names a real step'() {
    const steps = keysOf(RESEARCH)
    for (const branch of ['armory', 'engineering', 'robotics']) {
      const count = steps.filter((t) => RESEARCH[t].branch === branch).length
      check(`${branch} has ${count}`, count >= 10 && count <= 15)
    }
    const unlocks = [...Object.values(RECIPES), ...Object.values(MODULES), ...TRUCK_SIZES].map((it) => it.needs)
    for (const needs of unlocks) check(`${needs} is a step`, needs === null || steps.includes(needs))
    // Every step can be reached: its needs come from earlier in the list, so there are no loops.
    steps.forEach((t, i) => check(`${t} needs only earlier steps`, (RESEARCH[t].needs as readonly TechKind[]).every((n) => steps.indexOf(n) < i)))
    check('every step is used', steps.every((t) => 'boost' in RESEARCH[t] || (unlocks as unknown[]).includes(t) || t === 'fieldRepair'))
  },

  'a step that needs two others waits for both, but they can be queued together'() {
    const { a, stock } = play(['Ana'])
    stock(3000, 300)
    a.do({ type: 'enterCab', seat: 'passenger' })
    a.do({ type: 'research', tech: 'suitPlating' })
    a.do({ type: 'research', tech: 'suitServos' })
    same('Exosuit needs Plating II too', a.do({ type: 'research', tech: 'exosuit' }), 'Research Suit Plating II first')
    a.do({ type: 'research', tech: 'suitPlating2' })
    same('now it can go in the queue', a.do({ type: 'research', tech: 'exosuit' }), null)
    same('neither can be pulled out from under it', a.do({ type: 'cancelJob', job: a.view.queues.research[2]!.id }), 'Something later in the queue needs it')
  },

  'boosts help the whole team at once, including what was there already'() {
    const m = play(['Ana'])
    const { world, a, run, stock } = m
    stock(1200, 100) // leaves room in the built-in hold for what's Fabricated
    const robot = units(world, 'robot')[0]!
    a.do({ type: 'enterCab', seat: 'passenger' })
    for (const t of ['truckExpansion', 'reinforcedHull', 'cargoRacks', 'efficientFabrication'] as const) a.do({ type: 'research', tech: t })
    run(seconds(200))
    same('done', a.view.researched.length, 4)
    same('the Truck is half as tough again, at full health', world.truck.hp, BALANCE.truckHp * 1.5)
    same('and the Robots that were already out', robot.hp, UNITS.robot.hp)
    a.do({ type: 'fabricate', recipe: 'bullets' })
    run(seconds(RECIPES.bullets.seconds / 1.25) + 1)
    same('Fabrication is a quarter faster', a.view.queues.fabrication.length, 0)
    addWreckage(world, 'scrapHeap', [{ item: 'metalIngots', count: 100 }], vec(10, 0, 0))
    run(3)
    const wreckage = [...world.entities.values()].find((e) => e.kind === 'wreckage')!
    a.do({ type: 'orderUnits', units: [robot.id], order: { do: 'gather', wreckage: wreckage.id } })
    let most = 0
    for (let t = 0; t < seconds(40); t++) {
      run(1)
      most = Math.max(most, robot.carrying.reduce((n, i) => n + ('count' in i ? i.count : 0), 0))
    }
    same('Cargo Racks: a Robot carries 30 instead of 20', most, 30)
  },

  'with Mass Fabrication, building is cheaper and taking it apart refunds only what was paid'() {
    const { world, a, run, stock, inTruck } = play(['Ana'])
    stock(1200)
    world.researched.push('efficientFabrication', 'truckExpansion', 'rapidConstruction', 'massFabrication')
    a.do({ type: 'enterCab', seat: 'passenger' })
    a.do({ type: 'buildModule', module: 'cargoHold', slot: vec(1, 0, 0) })
    same('paid 80%', 1200 - inTruck('metalIngots'), MODULES.cargoHold.cost.metalIngots * 0.8)
    run(seconds(MODULES.cargoHold.seconds))
    const hold = world.truck.modules.at(-1)!
    a.do({ type: 'deconstructModule', module: hold.id })
    run(seconds(MODULES.cargoHold.seconds))
    same('back where it started', inTruck('metalIngots'), 1200)
  },

  'a Large Cargo Hold is a Cargo Hold with three times the room'() {
    const { world, a, run, stock } = play(['Ana'])
    stock(600, 20)
    world.researched.push('truckExpansion', 'largeCargoHold')
    a.do({ type: 'enterCab', seat: 'passenger' })
    same('two slots long', a.do({ type: 'buildModule', module: 'largeCargoHold', slot: vec(1, 0, 0) }), null)
    run(seconds(MODULES.largeCargoHold.seconds))
    const large = world.truck.modules.at(-1)!
    const small = world.truck.modules.find((x) => x.kind === 'cargoHold')!
    same('it takes things like any Cargo Hold', a.do({ type: 'moveStack', item: 'metalIngots', count: 40, from: { in: 'cargoHold', module: small.id }, to: { in: 'cargoHold', module: large.id } }), null)
    same('three times the room', MODULES.largeCargoHold.capacity, 3 * MODULES.cargoHold.capacity)
  },

  'a Hauler gathers like a Robot but carries three times as much, and a Gunship hunts like a Combat Drone'() {
    const { world, a, run } = play(['Ana'])
    addUnit(world, 'hauler', vec(5, 0, 5))
    addUnit(world, 'gunship', vec(-5, 2.5, 0))
    addWreckage(world, 'scrapHeap', [{ item: 'metalIngots', count: 100 }], vec(10, 0, 0))
    const enemy = dummy(world, vec(0, 0, 30))
    run(3)
    const [hauler, gunship] = [units(world, 'hauler')[0]!, units(world, 'gunship')[0]!]
    const wreckage = [...world.entities.values()].find((e) => e.kind === 'wreckage')!
    a.do({ type: 'enterCab', seat: 'passenger' })
    same('gather', a.do({ type: 'orderUnits', units: [hauler.id], order: { do: 'gather', wreckage: wreckage.id } }), null)
    same('attack', a.do({ type: 'orderUnits', units: [gunship.id], order: { do: 'attack', target: enemy.id } }), null)
    let most = 0
    for (let t = 0; t < seconds(40); t++) {
      run(1)
      most = Math.max(most, hauler.carrying.reduce((n, i) => n + ('count' in i ? i.count : 0), 0))
    }
    same('a full load', most, UNITS.hauler.carries)
    check('the enemy is down', down(world, enemy.id))
  },

  'with Field Repair, a Repair Drone fixes Units by the Truck once the Truck is whole'() {
    const m = play(['Ana'])
    const { world, a, run } = m
    addUnit(world, 'repairDrone', vec(-5, 2.5, 0))
    run(3)
    const [drone, robot] = [units(world, 'repairDrone')[0]!, units(world, 'robot')[0]!]
    robot.hp = 50
    m.store({ item: 'metalIngots', count: 20 })
    a.do({ type: 'enterCab', seat: 'passenger' })
    a.do({ type: 'orderUnits', units: [drone.id], order: { do: 'repairTruck' } })
    run(seconds(6))
    same('not without the Research', robot.hp, 50)
    world.researched.push('repairDrones', 'cargoRacks', 'reinforcedChassis', 'fieldRepair')
    robot.hp = 50
    run(seconds(6))
    check('now it mends', robot.hp > 50)
  },
}

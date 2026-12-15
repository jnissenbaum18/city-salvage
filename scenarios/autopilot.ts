import { distance, seconds, vec } from '../src/sim/basics.ts'
import { addEnemy } from '../src/sim/systems/enemies.ts'
import { addWreckage } from '../src/sim/systems/items.ts'
import { addUnit, type Unit, type World } from '../src/sim/world.ts'
import { AUTOPILOT, BALANCE } from '../src/sim/content/index.ts'
import { check, play, same } from './harness.ts'

const units = (world: World, kind: string) => [...world.entities.values()].filter((e): e is Unit => e.kind === 'unit' && e.unit === kind)
const wreckageAt = (world: World) => [...world.entities.values()].find((e) => e.kind === 'wreckage')!

export const autopilot: Record<string, () => void> = {
  'with nobody in the Cab, the Truck holds by default, and idle armed Drones go after enemies near it'() {
    const { world, run } = play(['Ana'])
    addUnit(world, 'combatDrone', vec(5, 2.5, 0))
    const start = { ...world.truck.position }
    const enemy = addEnemy(world, 'placeholder', vec(0, 0, 32)) // out of the Drone's own reach, inside the Truck's guard
    run(seconds(12))
    check('the enemy is dead', !world.entities.has(enemy.id))
    check('the Truck did not move', distance(start, world.truck.position) < 0.1)
  },

  'on Gather, the Truck drives to Wreckage the team can see, parks beside it and sends idle Robots'() {
    const m = play(['Ana'])
    const { world, a, run } = m
    addWreckage(world, 'scrapHeap', [{ item: 'metalIngots', count: 60 }], vec(90, 0, 0))
    addUnit(world, 'scoutDrone', vec(80, 2.5, 0)) // someone has to see it
    run(3)
    a.do({ type: 'enterCab', seat: 'passenger' })
    same('set it', a.do({ type: 'setStandingOrder', order: { do: 'gather' } }), null)
    run(seconds(5))
    same('it waits while someone is in the Cab', Math.round(world.truck.position.x), 0)
    a.do({ type: 'leaveCab' })
    run(seconds(30))
    check('parked beside it', distance(world.truck.position, wreckageAt(world).position) <= AUTOPILOT.parkWithin + 1 && Math.abs(world.truck.speed) < 0.5)
    check('the Robots are on it', units(world, 'robot').every((r) => r.order.do === 'gather'))
    run(seconds(60))
    same('and it all ends up in the Truck', m.inTruck('metalIngots'), 60)
  },

  'Gather only goes for Wreckage someone can see right now'() {
    const { world, a, run } = play(['Ana'])
    addWreckage(world, 'scrapHeap', [{ item: 'metalIngots', count: 60 }], vec(120, 0, 0))
    a.do({ type: 'enterCab', seat: 'passenger' })
    a.do({ type: 'setStandingOrder', order: { do: 'gather' } })
    a.do({ type: 'leaveCab' })
    run(seconds(20))
    check('nowhere to go', Math.abs(world.truck.position.x) < 1 && units(world, 'robot').every((r) => r.order.do === 'idle'))
  },

  'on Patrol, the Truck drives round its points, and anyone who sits in the Cab takes over at once'() {
    const { world, a, run } = play(['Ana'])
    a.do({ type: 'enterCab', seat: 'passenger' })
    same('two points at least', a.do({ type: 'setStandingOrder', order: { do: 'patrol', points: [vec(40, 0, 0)] } }), 'A patrol needs at least two points')
    same('a loop', a.do({ type: 'setStandingOrder', order: { do: 'patrol', points: [vec(40, 0, 0), vec(40, 0, 40), vec(0, 0, 0)] } }), null)
    a.do({ type: 'leaveCab' })
    const closest = [Infinity, Infinity]
    for (let t = 0; t < seconds(60); t++) {
      run(1)
      closest[0] = Math.min(closest[0]!, distance(world.truck.position, vec(40, 0, 0)))
      closest[1] = Math.min(closest[1]!, distance(world.truck.position, vec(40, 0, 40)))
    }
    check(`it reached both (${closest.map((d) => d.toFixed(1))})`, closest.every((d) => d < AUTOPILOT.parkWithin / 2))
    check('at the same speed as when the Operator orders it', Math.abs(world.truck.speed) <= BALANCE.truckTopSpeed / 2 + 0.01)
    world.players.get(a.view.you.id)!.place = { at: 'foot', body: { position: { ...world.truck.position, x: world.truck.position.x + 3 }, falling: 0, grounded: true } }
    a.do({ type: 'enterCab', seat: 'passenger' })
    run(seconds(5))
    check('it stops for the player', world.truck.route === null && Math.abs(world.truck.speed) < 0.1)
  },
}

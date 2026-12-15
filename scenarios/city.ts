import { distance, TICKS_PER_SECOND, vec, type Vec3 } from '../src/sim/basics.ts'
import { buildCity, cruiseHeight, findPath, flightPath, fits, groundHeight, hasLineOfSight, moveBody, raycast, surfacesSeenFrom } from '../src/sim/city/index.ts'
import { BALANCE, LOOT_SPOTS, SHAPES, UNIT_WORK, WRECKAGE, keysOf } from '../src/sim/content/index.ts'
import { CITY } from '../src/sim/content/map.ts'
import { check, feet, play, same } from './harness.ts'

const city = buildCity({ ...CITY, crashSites: [] }) // the real city, without the Stranded (they have their own scenarios)
const on = (x: number, z: number, up = 0): Vec3 => vec(x, groundHeight(city, x, z) + up, z)
const truck = [2.5, 3.2, 4.6].map((radius) => ({ radius, height: 3 })) as [Shape, Shape, Shape]
type Shape = { radius: number; height: number }

/** Really walks a path, one tick at a time, and returns where it got to. */
function walk(from: Vec3, path: Vec3[], shape: Shape, speed = 5): Vec3 {
  let at = from
  for (const next of path)
    for (let i = 0; i < 2000 && Math.hypot(next.x - at.x, next.z - at.z) > 0.2; i++) {
      const d = Math.hypot(next.x - at.x, next.z - at.z)
      const s = Math.min(d, speed / TICKS_PER_SECOND) / d
      at = moveBody(city, at, vec((next.x - at.x) * s, -0.1, (next.z - at.z) * s), shape).position
    }
  return at
}

export const cityScenarios: Record<string, () => void> = {
  'every loot spot, Rocket Part and piece of Wreckage can be reached from the Truck, on foot and by Robot'() {
    const spots = [...city.lootSpots.map((s) => s.at), ...city.rocketPartSpots, ...city.wreckageSpots]
    check(`there are plenty (${spots.length})`, spots.length > 50)
    for (const spot of spots)
      for (const shape of [SHAPES.player, SHAPES.robot]) {
        const path = findPath(city, city.truckStart, spot, shape)
        check(`a path to ${spot.x},${spot.z}`, path !== null)
        const end = walk(city.truckStart, path!, shape)
        check(`walking it gets to ${spot.x},${spot.z}, not ${end.x.toFixed(1)},${end.z.toFixed(1)}`, Math.hypot(end.x - spot.x, end.z - spot.z) < 1.5)
        check('standing on the ground', Math.abs(end.y - groundHeight(city, end.x, end.z)) < 0.01)
      }
  },

  'the Truck reaches every corner, but a fully grown one does not fit down the alleys'() {
    for (const shape of truck)
      for (const [x, z] of [[-110, -110], [110, 110], [-110, 110], [110, -110]] as const) {
        const path = findPath(city, city.truckStart, on(x, z), shape)
        check(`radius ${shape.radius} to ${x},${z}`, path !== null)
        const end = walk(city.truckStart, path!, shape, 14)
        check('driving it gets there', Math.hypot(end.x - x, end.z - z) < 3)
      }
    const throughAlley = (shape: Shape) => {
      const path = findPath(city, on(-43, 22), on(-43, 66), shape)!
      return [on(-43, 22), ...path].reduce((sum, p, i, all) => sum + (i === 0 ? 0 : Math.hypot(p.x - all[i - 1]!.x, p.z - all[i - 1]!.z)), 0)
    }
    check('the starting Truck goes straight through', throughAlley(truck[0]) < 46)
    check('the biggest goes round', throughAlley(truck[2]) > 55)
  },

  'the ground is never steeper than 20 degrees'() {
    let steepest = 0
    for (let x = -119; x < 118; x++)
      for (let z = -119; z < 118; z++) {
        const h = groundHeight(city, x, z)
        steepest = Math.max(steepest, Math.hypot(groundHeight(city, x + 1, z) - h, groundHeight(city, x, z + 1) - h))
      }
    check(`steepest is ${((Math.atan(steepest) * 180) / Math.PI).toFixed(1)}`, steepest < Math.tan(Math.PI / 9))
  },

  'nobody can walk or sprint through a wall'() {
    const [x, z] = [-44, 0] // a building with its only door on the east side
    for (const speed of [0.1, 1, 5]) {
      let at = on(x - 14, z)
      for (let i = 0; i < 400; i++) at = moveBody(city, at, vec(speed, -0.1, 0), SHAPES.player).position
      check(`stopped outside at ${speed} m a step`, at.x < x - 10)
    }
    let at = on(x + 14, z)
    for (let i = 0; i < 100; i++) at = moveBody(city, at, vec(-0.15, -0.1, 0), SHAPES.player).position
    check('but the door is open', at.x < x + 5)
  },

  'random walkers never end up inside a wall, under the ground or out of the city'() {
    let n = 7
    const random = () => (n = (n * 16807) % 2147483647) / 2147483647
    for (let w = 0; w < 60; w++) {
      let at = on(0, 0)
      let heading = random() * 7
      for (let i = 0; i < 1500; i++) {
        if (random() < 0.03) heading = random() * 7
        at = moveBody(city, at, vec(Math.sin(heading) * 0.3, random() < 0.05 ? 0.3 : -0.2, Math.cos(heading) * 0.3), SHAPES.player).position
        check('above the ground', at.y >= groundHeight(city, at.x, at.z) - 1e-6)
        check(`clear of walls at ${at.x.toFixed(2)},${at.z.toFixed(2)}`, fits(city, at, { ...SHAPES.player, radius: 0.35 }))
      }
    }
  },

  'walls block sight; doorways do not'() {
    const [x, z] = [-44, 0]
    const inside = on(x, z, 1.6)
    check('through the wall', !hasLineOfSight(city, on(x, z + 18, 1.6), inside))
    check('through the door', hasLineOfSight(city, on(x + 16, z, 1.6), inside))
    check('from above, the roof', !hasLineOfSight(city, vec(x, 30, z), inside))
    const wall = raycast(city, on(x - 20, z, 1.6), inside)!
    check('it stops at the wall', Math.abs(wall.x - (x - 10)) < 0.01)
    check('both ways', !hasLineOfSight(city, inside, on(x, z + 18, 1.6)))
  },

  'sight lines agree with a slow, obviously correct check'() {
    let n = 99
    const random = () => (n = (n * 16807) % 2147483647) / 2147483647
    let blocked = 0
    for (let i = 0; i < 3000; i++) {
      const a = on((random() - 0.5) * 230, (random() - 0.5) * 230, 1 + random() * 6)
      const b = on(a.x + (random() - 0.5) * 60, a.z + (random() - 0.5) * 60, 1 + random() * 6)
      const steps = Math.ceil(distance(a, b) / 0.02)
      let slow = true
      for (let s = 0; s <= steps && slow; s++) {
        const [x, y, z] = (['x', 'y', 'z'] as const).map((k) => a[k] + ((b[k] - a[k]) * s) / steps) as [number, number, number]
        slow = y >= groundHeight(city, x, z) && !city.boxes.some((q) => x > q.min.x && x < q.max.x && y > q.min.y && y < q.max.y && z > q.min.z && z < q.max.z)
      }
      const fast = hasLineOfSight(city, a, b)
      if (!slow) blocked++
      // Grazing a corner can differ by less than a step, so only clear disagreements count.
      if (fast !== slow) {
        const hit = raycast(city, a, b)
        check(`line ${i} agrees`, hit !== null && slow)
        disagreements++
      }
    }
    check(`a mix of clear and blocked (${blocked})`, blocked > 500 && blocked < 2900)
    check(`almost never differ (${disagreements})`, disagreements < 15)
  },

  'an inside wall is seen from inside, and an outside wall from outside'() {
    const b = { x: -44, z: 0, halfWidth: 10 }
    const kinds = (eye: Vec3) => {
      const seen = new Set(surfacesSeenFrom(city, eye, 25))
      const west = city.surfaces.filter((s) => s.kind === 'wall' && Math.abs(s.centre.x - (b.x - b.halfWidth + 0.2)) < 0.3 && Math.abs(s.centre.z - b.z) < 10)
      return { outer: west.filter((s) => s.normal.x < 0 && seen.has(s.id)).length, inner: west.filter((s) => s.normal.x > 0 && seen.has(s.id)).length }
    }
    const inside = kinds(on(b.x, b.z, 1.6))
    const outside = kinds(on(b.x - 16, b.z, 1.6))
    check(`inside sees only the inner face (${JSON.stringify(inside)})`, inside.inner > 0 && inside.outer === 0)
    check(`outside sees only the outer face (${JSON.stringify(outside)})`, outside.outer > 0 && outside.inner === 0)
  },

  'a player walks, jumps and lands, and diagonals are not faster'() {
    const m = play(['Ana'])
    const me = m.player(m.a)
    const start = { ...feet(me) }
    m.a.hold({ forward: 1, right: 1 })
    m.run(30)
    check('5 m in a second', Math.abs(distance(start, feet(me)) - 5) < 0.2)
    m.a.hold({ jump: true })
    let highest = 0
    for (let i = 0; i < 15; i++) { m.run(1); highest = Math.max(highest, feet(me).y) }
    m.a.hold({})
    m.run(40)
    check(`jumped about a metre (${highest.toFixed(2)})`, highest > 0.8 && highest < 1.3)
    same('landed', feet(me).y, 0)
  },

  'sprinting is faster, but only running forwards and not while firing'() {
    const m = play(['Ana'])
    const me = m.player(m.a)
    const metresIn = (input: Parameters<typeof m.a.hold>[0]) => {
      const start = { ...feet(me) }
      m.a.hold(input)
      m.run(30)
      return distance(start, feet(me))
    }
    const sprint = metresIn({ forward: 1, sprint: true })
    check(`8 m in a second (${sprint.toFixed(1)})`, Math.abs(sprint - BALANCE.walkSpeed * BALANCE.sprintTimes) < 0.3)
    const sideways = metresIn({ right: 1, sprint: true })
    check(`not sideways (${sideways.toFixed(1)})`, Math.abs(sideways - BALANCE.walkSpeed) < 0.3)
    const firing = metresIn({ forward: 1, sprint: true, fire: true })
    check(`not while firing (${firing.toFixed(1)})`, Math.abs(firing - BALANCE.walkSpeed) < 0.3)
  },

  'the Operator orders the Truck across the real city and it gets there'() {
    const m = play(['Ana'], city)
    m.a.do({ type: 'enterCab', seat: 'passenger' })
    same('order', m.a.do({ type: 'orderTruck', to: on(66, 66) }), null)
    m.run(1800)
    const { position, route } = m.a.view.truck
    check(`arrived (${position.x.toFixed(1)},${position.z.toFixed(1)})`, route === null && Math.hypot(position.x - 66, position.z - 66) < 4)
    same('it cannot drive into a building', m.a.do({ type: 'orderTruck', to: on(-44, 0) }), "The Truck can't get there")
  },

  'Drones can fly to every loot spot and Rocket Part, and never through a wall or roof'() {
    const spots = [...city.lootSpots.map((s) => s.at), ...city.rocketPartSpots, ...city.wreckageSpots]
    const starts = [on(city.truckStart.x, city.truckStart.z, UNIT_WORK.hoverHeight), on(0, 0, cruiseHeight(city) + 1)]
    for (const from of starts)
      for (const spot of spots) {
        const route = flightPath(city, from, spot, SHAPES.robot, UNIT_WORK.hoverHeight)
        check(`a flight to ${spot.x},${spot.z}`, route !== null)
        let at = from
        for (const next of route!) {
          check(`clear from ${at.x.toFixed(1)},${at.y.toFixed(1)},${at.z.toFixed(1)} to ${next.x.toFixed(1)},${next.y.toFixed(1)},${next.z.toFixed(1)}`, hasLineOfSight(city, at, next))
          at = next
        }
        check(`ends by ${spot.x},${spot.z}`, Math.hypot(at.x - spot.x, at.z - spot.z) < 1.5)
      }
  },

  'the chances in the loot lists add up to 100'() {
    for (const spot of keysOf(LOOT_SPOTS)) same(spot, Object.values<number>(LOOT_SPOTS[spot]).reduce((a, b) => a + b, 0), 100)
    same('Wreckage', Object.values(WRECKAGE).reduce((a, w) => a + w.chance, 0), 100)
  },
}
let disagreements = 0

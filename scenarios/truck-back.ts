import { distance, seconds, vec, type Vec3 } from '../src/sim/basics.ts'
import { addEnemy } from '../src/sim/systems/enemies.ts'
import { back, fromTruck, shotIntoTruck } from '../src/sim/systems/truck-back.ts'
import { MODULES } from '../src/sim/content/index.ts'
import type { Body, Player } from '../src/sim/world.ts'
import { check, play, same } from './harness.ts'

type M = ReturnType<typeof play>
const bodyOf = (p: Player): Body => (p.place.at === 'foot' ? p.place.body : (() => { throw new Error('not on foot') })())
const putAt = (m: M, p: M['a'], at: Vec3) => { m.player(p).place = { at: 'foot', body: { position: at, falling: 0, grounded: true } } }
/** Walks someone up to the open end and in, along the empty right-hand column of the starting Truck. */
function walkIn(m: M, p: M['a']): Body {
  putAt(m, p, vec(0.7, 0, back(m.world).rear - 1.5))
  p.hold({ forward: 1, yaw: 0 })
  m.run(seconds(1))
  p.hold({})
  m.run(1)
  return bodyOf(m.player(p))
}

export const truckBack: Record<string, () => void> = {
  'a player walks in at the open rear end, between the Modules, and the Cab stops them'() {
    const m = play(['Ana'])
    const body = walkIn(m, m.a)
    check('inside', body.aboard !== undefined)
    m.a.hold({ forward: 1, yaw: 0 })
    m.run(seconds(3))
    const { front } = back(m.world)
    check(`up against the Cab (${body.aboard!.z.toFixed(2)})`, Math.abs(body.aboard!.z - (front - 0.4)) < 0.05)
    m.a.hold({ right: -1, yaw: 0 })
    m.run(seconds(2))
    check('the left-hand column is free here, so they can step across', body.aboard!.x < 0)
    m.a.hold({ forward: -1, yaw: 0 })
    m.run(seconds(1))
    check('but the Fabricator in the back left corner stops them', body.aboard !== undefined && body.aboard.z > back(m.world).rear + 1.4)
  },

  'the side of the Truck is solid: nobody walks in that way'() {
    const m = play(['Ana'])
    putAt(m, m.a, vec(4, 0, 0))
    m.a.hold({ right: -1, yaw: 0 })
    m.run(seconds(3))
    check('still outside', bodyOf(m.player(m.a)).aboard === undefined)
  },

  'players inside ride along as the Truck drives and turns, and can walk out the back'() {
    const m = play(['Ana', 'Ben'])
    const { a, b, run, world } = m
    const body = walkIn(m, b)
    const spot = { ...body.aboard! }
    m.bringToTruck(a)
    a.do({ type: 'enterCab', seat: 'driver' })
    a.hold({ forward: 1, right: 0.5 })
    run(seconds(6))
    check('the Truck moved and turned', distance(world.truck.position, vec(0, 0, 0)) > 10 && Math.abs(world.truck.heading) > 0.3)
    same('Ben stands in the same spot in the Truck', body.aboard, spot)
    check('and moved with it', distance(body.position, fromTruck(world, vec(spot.x, 1, spot.z))) < 1e-9)
    a.hold({ forward: -0.01 })
    run(seconds(8))
    b.hold({ forward: -1, yaw: world.truck.heading })
    run(seconds(2))
    check('out the open end, onto the ground', body.aboard === undefined && body.position.y < world.truck.position.y + 0.5)
  },

  'a Module built where someone stands moves them aside'() {
    const m = play(['Ana', 'Ben'])
    const { a, b, run, world, stock } = m
    stock(600)
    const body = walkIn(m, b)
    b.hold({ forward: 1, yaw: 0 })
    run(seconds(0.5))
    b.hold({})
    m.bringToTruck(a)
    a.do({ type: 'enterCab', seat: 'passenger' })
    const row = Math.floor(body.aboard!.z / 1.4 + 1.5)
    check('Ben stands in the right-hand column', body.aboard!.x > 0)
    same('build on Ben', a.do({ type: 'buildModule', module: 'cargoHold', slot: vec(1, 0, row) }), null)
    run(seconds(MODULES.cargoHold.seconds) + 2)
    check('Ben is somewhere free, still inside: across in the left-hand column', body.aboard !== undefined && body.aboard.x < 0)
    check('the Cargo Hold is built', world.truck.modules.at(-1)!.state === 'working')
  },

  'someone inside can shoot out the open end and be shot through it, but the sides stop bullets'() {
    const m = play(['Ana'])
    const { a, run, world } = m
    const body = walkIn(m, a)
    const player = m.player(a)
    player.inventory.push({ item: 'bullets', count: 100 })
    const enemy = addEnemy(world, 'placeholder', vec(0.7, 0, -25))
    run(3)
    a.hold({ fire: true, yaw: Math.PI, pitch: -0.03 })
    run(seconds(6))
    check('it went down', !world.entities.has(enemy.id))
    const eye = vec(body.position.x, body.position.y + 1.6, body.position.z)
    const fromBehind = shotIntoTruck(world, vec(eye.x, eye.y, eye.z - 20), vec(0, 0, 1), 30)
    check('from behind, a shot reaches them: nothing of the Truck is in the way before they are', fromBehind === null || fromBehind.t > 20 + 0.4)
    same('from the side, the Truck takes it', shotIntoTruck(world, vec(eye.x + 20, eye.y, eye.z), vec(-1, 0, 0), 30)?.target, { kind: 'truck' })
  },
}

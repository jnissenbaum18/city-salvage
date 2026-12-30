// What a formation does, and when it counts. This is the only place that says: rules, and later abilities, ask `effectsOn`.
//
// Each army Unit has its own setting. It counts for one that marches Together, with enough others of its owner's
// in the same formation near it, once changing is over. Pulled apart in a fight, they keep it a little longer.

import { ticks, type EntityId } from '../basics.ts'
import { FORMATION_KINDS, FORMATIONS, FORMING, type FormationEffects } from '../content/formations.ts'
import { bodyOf } from '../content/kinds.ts'
import { gathered } from '../shared/formation.ts'
import type { Body, World } from '../world.ts'

const NOTHING: FormationEffects = {}
const LOOK_EVERY = 0.2

export const inFormation = (world: World, body: Body): boolean => body.together && body.formedUntil > world.tick && body.formsAt <= world.tick

/** Everything its formation does for it now, good and bad. */
export const effectsOn = (world: World, body: Body): FormationEffects => (inFormation(world, body) ? FORMATIONS[body.formation].effects : NOTHING)

export const isArmy = (body: Body): boolean => bodyOf(body.kind).role === 'army' && body.owner !== null

/** Those with enough of their own near them, in the same formation. */
function together(bodies: Iterable<Body>): Body[] {
  const groups = new Map<string, Body[]>()
  for (const body of bodies) {
    if (!isArmy(body) || !body.together) continue
    const key = `${body.owner} ${body.formation}`
    const group = groups.get(key)
    if (group) group.push(body)
    else groups.set(key, [body])
  }
  return [...groups.values()].flatMap((all) =>
    all.length < FORMING.needs ? [] : gathered(all, FORMING.near).filter((some) => some.length >= FORMING.needs).flatMap((some) => some.map((i) => all[i]!)))
}

const bodiesIn = (world: World): Body[] => [...world.entities.values()].filter((it): it is Body => it.shape === 'body')

export function tickFormations(world: World): void {
  if (world.tick % ticks(LOOK_EVERY)) return
  for (const body of together(bodiesIn(world))) if (body.formsAt <= world.tick) body.formedUntil = world.tick + ticks(FORMING.lasts)
}

/** For the other Team: only what it could count for itself among those it sees, so a mark never gives away who stands in the fog. */
export const formedAmong = (world: World, inSight: readonly Body[]): Set<EntityId> =>
  new Set(together(inSight.filter((body) => inFormation(world, body))).map(({ id }) => id))

/** A new Unit comes in the formation most of its owner's army is in, and marches as they do. */
export function joinArmy(world: World, unit: Body): void {
  const others = bodiesIn(world).filter((it) => it !== unit && it.owner === unit.owner && isArmy(it))
  let most = 0
  for (const marches of [true, false]) {
    for (const formation of FORMATION_KINDS) {
      const count = others.filter((it) => it.formation === formation && it.together === marches).length
      if (count <= most) continue
      most = count
      unit.formation = formation
      unit.together = marches
    }
  }
}

// When an AI Army uses its abilities: each in one plain situation, against the other Team and monsters alike. It knows of a Volley only once it sees the circle.

import { distance, type Point } from '../sim/basics.ts'
import { SLOTS } from '../sim/content/abilities.ts'
import { ARMY_ABILITIES, type ArmyAbility } from '../sim/content/army-abilities.ts'
import { kindOf, type BodyKind } from '../sim/content/kinds.ts'
import { isOf, middleOf, takingPart, wayFrom } from '../sim/shared/army-abilities.ts'
import type { Seen } from '../sim/view.ts'
import type { Look } from './mind.ts'
import { AI } from './tuning.ts'

type Unit = Seen & { kind: BodyKind }
const RULES = AI.abilities
const reachOf = ({ kind }: Unit): number => kindOf(kind).attack?.reach ?? 0
const shoots = ({ kind }: Unit): boolean => isOf(kind, 'shooters')

export function useArmyAbilities(look: Look): void {
  const { known, atlas, send } = look
  const { view } = known
  const army = look.army as Unit[]
  const monsters = view.entities.filter((it) => it.team === null && kindOf(it.kind).shape === 'body' && army.some((unit) => distance(it, unit) < Math.max(RULES.close, reachOf(unit)))) as Unit[]
  const foes = [...(look.enemies as Unit[]), ...monsters].filter((foe) => army.some((unit) => distance(foe, unit) < RULES.near))
  const front = army.filter((unit) => foes.some((foe) => distance(foe, unit) < RULES.near))
  const before = (a: Point, b: Point): boolean => atlas.before(a, b) < 0

  /** Whether it was, by those of these who can. */
  function use(ability: ArmyAbility, units: readonly Unit[], to: Point = atlas.core): boolean {
    const slot = SLOTS.find((it) => view.you.abilities[it] === ability)
    if (!slot || view.you.ready[slot] > view.tick || takingPart<Unit>(ability, { units, to, reachOf, before }).lacks) return false
    send({ type: 'cast', slot, to: { x: to.x, y: to.y }, units: units.map((it) => it.id) })
    return true
  }

  const circles = view.zones.filter((zone) => zone.ability === 'volley' && zone.team !== view.you.team)
  for (const circle of circles) {
    const under = army.filter((unit) => distance(unit, circle) < circle.radius + RULES.clearOf)
    if (!under.length || use('skyward', under)) continue
    if (view.you.abilities.w === 'skyward' && under.every((it) => it.under?.includes('skyward'))) continue
    use('rush', under)
    const middle = middleOf(under)
    const way = distance(middle, circle) > 1 ? wayFrom(circle, middle, 1) : { x: -atlas.forward, y: 0 }
    const out = circle.radius + RULES.stepsOut
    send({ type: 'move', to: { x: circle.x + way.x * out, y: circle.y + way.y * out }, units: under.map((it) => it.id) })
  }
  if (!foes.length) return

  const shooters = foes.filter(shoots)
  if (shooters.length >= RULES.shooters) use('skyward', front)
  const hurt = front.filter((it) => it.health < it.maxHealth * RULES.hurtBelow)
  if (hurt.length >= RULES.hurt) use('patchUp', front)
  const close = front.filter((unit) => foes.some((foe) => !shoots(foe) && distance(foe, unit) < RULES.close))
  if (!circles.length && close.length >= RULES.pressed) use('standFast', close)
  // the way to someone who shoots is the worst part
  if (shooters.length * 2 > foes.length && front.every((unit) => foes.every((foe) => distance(foe, unit) > RULES.rushFrom))) use('rush', front.filter((unit) => !shoots(unit)))

  const strongest = foes.reduce((best, foe) => (foe.maxHealth > best.maxHealth || (foe.maxHealth === best.maxHealth && before(foe, best)) ? foe : best))
  if (strongest.maxHealth >= RULES.worthMarking) use('markTarget', front, strongest)

  /** The one of them with the most of the others round it, or in the way to it. */
  const best = (count: (at: Unit) => number): { at: Unit; count: number } =>
    foes.map((at) => ({ at, count: count(at) })).reduce((a, b) => (b.count > a.count || (b.count === a.count && before(b.at, a.at)) ? b : a))
  const crowd = best((at) => foes.filter((foe) => distance(foe, at) < ARMY_ABILITIES.volley.radius * 0.8).length)
  if (crowd.count >= RULES.crowd) use('volley', army, crowd.at)

  const { those, lacks } = takingPart<Unit>('breakthrough', { units: army, to: null, reachOf, before })
  if (lacks) return
  const from = middleOf(those)
  const { length, radius } = ARMY_ABILITIES.breakthrough
  const line = best((at) => {
    const way = wayFrom(from, at, atlas.forward)
    const inWay = foes.filter((foe) => {
      const along = (foe.x - from.x) * way.x + (foe.y - from.y) * way.y
      return along > 0 && along < length && Math.abs((foe.y - from.y) * way.x - (foe.x - from.x) * way.y) < radius
    })
    return inWay.some((foe) => foe.under?.includes('standFast')) ? 0 : inWay.length
  })
  if (line.count >= RULES.inLine) use('breakthrough', those, line.at)
}

// Who computer players are, and when they use what they have. By what an ability is for, and never by its name.

import { distance, type Point } from '../sim/basics.ts'
import { ABILITIES, isMade, madeFor, SLOTS, type Slot } from '../sim/content/abilities.ts'
import { HERO, HEROES, type HeroKind } from '../sim/content/heroes.ts'
import { GEAR_ABILITIES } from '../sim/content/gear.ts'
import { buildingOf, kindOf, type BodyKind, type BuildingKind } from '../sim/content/kinds.ts'
import type { Branch } from '../sim/content/talents.ts'
import type { Random } from '../sim/random.ts'
import { abilityOn, effectOf } from '../sim/shared/gear.ts'
import type { Seen } from '../sim/view.ts'
import type { Look } from './mind.ts'
import { AI } from './tuning.ts'

type Choosing = { team: number; ai: boolean; lean?: Branch | null; hero?: HeroKind | null }

/** A hero for each computer player without one: someone who suits it, and whom nobody on its Team is yet. */
export function pickHeroes<P extends Choosing>(players: readonly P[], random: Random): (Omit<P, 'hero'> & { hero: HeroKind })[] {
  const taken = players.map(({ team, ai, hero }) => (hero || !ai ? { team, hero: hero ?? 'champion' } : null))
  return players.map((player) => {
    if (player.hero || !player.ai) return { ...player, hero: player.hero ?? 'champion' }
    const free = HEROES.filter((hero) => !taken.some((it) => it?.team === player.team && it.hero === hero))
    const suited = free.filter((hero) => !player.lean || HERO[hero].suits.includes(player.lean))
    const hero = random.pick<HeroKind>(suited.length ? suited : free.length ? free : HEROES)
    taken.push({ team: player.team, hero })
    return { ...player, hero }
  })
}

const hurt = (it: Seen): number => it.health / it.maxHealth

/** The jump of its Gear: home when it's in trouble, to friends in a fight if it helps them, and after whoever its Gear gains from killing. */
export function useGear({ known, atlas, send, enemies }: Look, low: boolean): void {
  const { champion, view } = known
  const { gear, gearReady } = view.you
  const ability = abilityOn(gear, 'jump')
  if (!champion || !ability || (gearReady.jump ?? 0) > view.tick) return
  const jump = (to: Point): void => send({ type: 'pressGear', button: 'jump', to: { x: Math.max(0, to.x), y: Math.max(0, to.y) } })
  const near = (things: readonly Seen[], within: number): Seen[] => things.filter((it) => distance(it, champion) < within)
  const closest = (things: readonly Seen[]): Seen => things.reduce((best, it) => (distance(it, champion) < distance(best, champion) ? it : best))
  const monsters = view.entities.filter((it) => it.team === null && kindOf(it.kind).shape === 'body')
  const { fleeFrom, chaseBelow, jumpWith, jumpAt } = AI.shop
  if (low) {
    if (near([...enemies, ...monsters], fleeFrom).length) jump(atlas.core)
    return
  }
  const { jump: far, radius } = { radius: 0, ...GEAR_ABILITIES[ability] }
  if (radius) {
    const foes = near(enemies, far + radius)
    const friends = view.entities.filter((it) => it.team === view.you.team && it.id !== champion.id && kindOf(it.kind).shape === 'body')
    if (foes.length > jumpAt && near(friends, radius).length >= jumpWith) jump(closest(foes))
    return
  }
  if (!effectOf(gear, 'reset')) return
  const reach = kindOf(champion.kind).attack?.reach ?? 0
  const worth = near(enemies, far + reach).filter((it) => distance(it, champion) > reach && hurt(it) < chaseBelow && (isChampion(it) || breaksBases(it)))
  if (worth.length) jump(closest(worth))
}

/** For every hero but the Captain, who has rules of its own (war.ts). */
export function useAbilities({ known, atlas, send, enemies }: Look, low: boolean): void {
  const { champion, view, me } = known
  if (!champion) return
  const rules = AI.champion
  const away = (it: Point): number => distance(it, champion)
  const near = (things: readonly Seen[], within: number): Seen[] => things.filter((it) => away(it) < within)
  const closest = (things: readonly Seen[]): Seen | undefined =>
    things.reduce<Seen | undefined>((best, it) => (!best || away(it) < away(best) ? it : best), undefined)
  const foes = [
    ...enemies,
    ...view.entities.filter((it) => it.team === null && kindOf(it.kind).shape === 'body' && (it.health < it.maxHealth || away(it) < 140)),
  ]
  const friends = view.entities.filter((it) => {
    const stats = kindOf(it.kind)
    return it.team === view.you.team && stats.shape === 'body' && stats.role !== 'turret' && stats.role !== 'builder'
  })
  const ours = view.entities.filter((it) => it.team === view.you.team && kindOf(it.kind).shape === 'building' && (it.built ?? 1) >= 1)
  const cast = (slot: Slot, to: Point): void => send({ type: 'cast', slot, to: { x: Math.max(0, to.x), y: Math.max(0, to.y) } })

  for (const slot of SLOTS) {
    const kind = view.you.abilities[slot]
    if (!kind || !isMade(kind) || view.you.ready[slot] > view.tick) continue
    const made = madeFor(kind, me.picks)
    const radius = made.radius ?? 0
    // the long waits are for what's worth them
    const big = slot === 'r'
    const worth = (them: readonly Seen[]): boolean =>
      big ? them.filter((it) => it.team !== null).length > 4 || them.some((it) => isChampion(it)) : them.length > 0
    switch (ABILITIES[kind].use) {
      case 'flee':
        // away from whoever is closest. Backward is toward them, since it goes the other way
        if (!low || near(foes, 260).length === 0) break
        cast(slot, made.back ? closest(foes)! : atlas.core)
        break
      case 'mendShot': {
        const mend = near(friends, made.travel ?? 0).filter((it) => it.id !== champion.id && hurt(it) < 0.75)
        const target = mend.length ? mend.reduce((worst, it) => (hurt(it) < hurt(worst) ? it : worst)) : closest(near(foes, rules.bolt))
        if (target) cast(slot, target)
        break
      }
      case 'heal': {
        const wounded = near(friends, (made.place ?? 0) + radius * 0.8).filter((it) => hurt(it) < 0.6)
        if (wounded.length >= (big ? 3 : 1) || wounded.some(isChampion)) cast(slot, wounded.reduce((worst, it) => (hurt(it) < hurt(worst) ? it : worst)))
        break
      }
      case 'shoot': {
        const them = near(foes, Math.min(made.travel ?? 0, 620))
        const target = big ? them.find(isChampion) : closest(them)
        if (!low && target && worth(them)) cast(slot, target)
        break
      }
      case 'charge': {
        const target = closest(near(foes, (made.jump ?? 0) + radius))
        if (!low && hurt(champion) > 0.5 && target) cast(slot, target)
        break
      }
      case 'around': {
        const them = near(foes, radius - 15)
        if (them.length >= 2 && worth(them)) cast(slot, champion)
        break
      }
      case 'rally':
        if (near(foes, 300).length > 2 && near(friends, radius).length >= 2 && (!big || worth(near(foes, 300)))) cast(slot, champion)
        break
      case 'place': {
        const them = near(foes, (made.place ?? 0) + radius / 2)
        if (worth(them)) cast(slot, closest(them)!)
        break
      }
      case 'summon': {
        const them = near(foes, 330)
        if (worth(them)) cast(slot, closest(them)!)
        break
      }
      case 'works': {
        const by = near(ours, radius)
        const mends = made.mend && by.some((it) => hurt(it) < 0.8 && !isFlat(it))
        const runs = made.overclock && by.filter((it) => it.inside?.busy || it.inside?.jobs.length).length >= 2
        if (mends || runs || (made.harm && near(foes, radius - 15).length >= 2)) cast(slot, champion)
      }
    }
  }
}

const isFlat = (it: Seen): boolean => buildingOf(it.kind as BuildingKind).flat === true
/** A siege engine. */
export function breaksBases(it: Seen): boolean {
  const stats = kindOf(it.kind)
  return stats.shape === 'body' && stats.prefers === 'buildings'
}
export function isChampion(it: Seen): boolean {
  const stats = kindOf(it.kind as BodyKind)
  return stats.shape === 'body' && stats.role === 'champion'
}

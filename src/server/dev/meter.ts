// How much damage and healing is really done, for trying items and abilities. It only watches: what hits took is read from health
// before and after they landed, so armor, talents, barriers and overkill are all counted as the rules counted them.

import { METER_SECONDS, type Meter } from '../../dev-messages.ts'
import { ticks, type EntityId, type PlayerId } from '../../sim/basics.ts'
import { bodyOf } from '../../sim/content/kinds.ts'
import type { Entity, Hit, World } from '../../sim/world.ts'

const NONE: Meter = { champion: 0, units: 0, taken: 0, healed: 0, unitsHealed: 0 }
const PARTS = Object.keys(NONE) as (keyof Meter)[]

type Was = { thing: Entity; health: number; barrier: number; most: number }

const isChampion = (thing: Entity): boolean => thing.shape === 'body' && bodyOf(thing.kind).role === 'champion'
const barrierOf = (world: World, thing: Entity): number => (thing.shape === 'body' && thing.barrierUntil > world.tick ? thing.barrier : 0)

export function createMeter(world: World) {
  /** For each Player, what each of the last few seconds' ticks had. Quiet ticks aren't kept. */
  const lately = new Map<PlayerId, { tick: number; got: Meter }[]>()
  const totals = new Map<PlayerId, Meter>()

  /** The rules take a tick's hits off the World just before they land. This is told as they do. */
  const landing: { hits: Hit[]; before: Map<EntityId, Was> } = { hits: [], before: new Map() }
  let watching = false
  let waiting: Hit[] = world.hits
  Object.defineProperty(world, 'hits', {
    configurable: true, enumerable: true,
    get: () => waiting,
    set(next: Hit[]) {
      if (waiting.length && watching) Object.assign(landing, { hits: waiting, before: remember() })
      waiting = next
    },
  })

  const remember = (): Map<EntityId, Was> =>
    new Map([...world.entities.values()].map((thing) => [thing.id, { thing, health: thing.health, barrier: barrierOf(world, thing), most: thing.maxHealth }]))

  return {
    /** One tick, watched. */
    watch(tick: () => void): void {
      const start = remember()
      landing.hits = []
      watching = true
      try {
        tick()
      } finally {
        watching = false
      }
      const got = new Map<PlayerId, Meter>()
      const add = (player: PlayerId | null, part: keyof Meter, amount: number): void => {
        if (player === null || amount <= 0) return
        const so = got.get(player) ?? { ...NONE }
        so[part] += amount
        got.set(player, so)
      }

      const lost = new Map<EntityId, number>()
      const byVictim = new Map<EntityId, Hit[]>()
      for (const hit of landing.hits) byVictim.set(hit.victim, [...(byVictim.get(hit.victim) ?? []), hit])
      for (const [id, hits] of byVictim) {
        const was = landing.before.get(id)
        if (!was) continue
        const now = world.entities.get(id)
        const took = Math.max(0, was.health - (now ? now.health : 0)) + (now ? Math.max(0, was.barrier - barrierOf(world, now)) : 0)
        lost.set(id, Math.max(0, was.health - (now ? now.health : 0)))
        if (isChampion(was.thing)) add(was.thing.owner, 'taken', took)
        // what several did together is shared out by how hard each hit
        const all = hits.reduce((sum, hit) => sum + hit.amount, 0)
        if (all <= 0) continue
        for (const { by, amount, player } of hits) {
          if (player === null) continue
          add(player, world.players.get(player)?.champion === by ? 'champion' : 'units', (took * amount) / all)
        }
      }
      for (const [id, was] of start) {
        const now = world.entities.get(id)
        // a Level or an item changes how much there is, which isn't healing
        if (!now || now.shape !== 'body' || now.owner === null || now.maxHealth !== was.most) continue
        const back = now.health - was.health + (lost.get(id) ?? 0)
        if (back > 1e-6) add(now.owner, isChampion(now) ? 'healed' : 'unitsHealed', back)
      }

      for (const [player, more] of got) {
        const total = totals.get(player) ?? { ...NONE }
        for (const part of PARTS) total[part] += more[part]
        totals.set(player, total)
        const list = lately.get(player) ?? []
        list.push({ tick: world.tick, got: more })
        lately.set(player, list)
      }
    },

    /** Each second, over the last few, and in all since it was cleared. */
    read(player: PlayerId): { rate: Meter; total: Meter } {
      const from = world.tick - ticks(METER_SECONDS)
      const list = (lately.get(player) ?? []).filter(({ tick }) => tick > from)
      lately.set(player, list)
      const rate = { ...NONE }
      for (const { got } of list) for (const part of PARTS) rate[part] += got[part] / METER_SECONDS
      const round = (it: Meter): Meter => Object.fromEntries(PARTS.map((part) => [part, Math.round(it[part])])) as Meter
      return { rate: round(rate), total: round(totals.get(player) ?? NONE) }
    },

    clear(player: PlayerId): void {
      lately.delete(player)
      totals.delete(player)
    },
  }
}


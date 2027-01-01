// Something to hit: practice targets of the other Team's that stand still, never hit back, and are whole again once left alone.
// And what makes trying things quick: no waiting for abilities, and a purse that's always full.

import type { PracticeTarget } from '../../dev-messages.ts'
import { ticks, type EntityId, type Point } from '../../sim/basics.ts'
import { GOODS } from '../../sim/content/items.ts'
import { bodyOf, type BodyKind } from '../../sim/content/kinds.ts'
import { TUNING } from '../../sim/content/tuning.ts'
import type { Price } from '../../sim/shared/prices.ts'
import { roomFor } from '../../sim/systems/stats.ts'
import { hasChampion, leadsUnits } from '../../sim/shared/roles.ts'
import { championOf, fromCore, spawnChampion, type Body, type Player, type World } from '../../sim/world.ts'
import { addBodies, moveTo, takeAway } from './acts.ts'

/** How far from your Champion they're put: past most reaches, so that nothing starts by itself. */
const AWAY: Record<PracticeTarget, { ahead: number; aside: number }> = { champion: { ahead: 260, aside: 0 }, crowd: { ahead: 280, aside: -190 }, siege: { ahead: 280, aside: 190 } }
const CROWD: { kind: BodyKind; count: number } = { kind: 'grunt', count: 12 }
/** Seconds without a hit before one is whole again. */
const WHOLE_AFTER = 4
const PURSE = 99_999

export function createPractice(world: World) {
  /** Where each was put. */
  const targets = new Map<EntityId, Point>()
  /** Who never waits. */
  const quick = new Set<Player>()
  /** Who pays nothing, and what they had before. */
  const purses = new Map<Player, Price>()

  const still = (body: Body, at: Point): void => {
    moveTo(world, body, at)
    body.task = { do: 'hold' }
    body.readyAt = Infinity
    targets.set(body.id, { x: body.x, y: body.y })
  }

  return {
    put(by: Player, what: PracticeTarget): string | null {
      // near whoever has no Champion it's near their Core
      const mine = hasChampion(by.role) ? championOf(world, by.id) : fromCore(world, by.team, TUNING.spawnAhead, 0)
      if (!mine) return 'Your Champion is down'
      const { forward } = world.teams[by.team]
      const { ahead, aside } = AWAY[what]
      const at = { x: mine.x + forward * ahead, y: mine.y + aside }
      const others = [...world.players.values()].filter((player) => player.team !== by.team)
      // with Roles, each thing is somebody's in particular
      const other = others.find(({ role }) => (what === 'champion' ? hasChampion(role) : leadsUnits(role)))
      if (!other) return 'The other Team has nobody for that'
      if (what === 'champion') {
        still(championOf(world, other.id) ?? spawnChampion(world, other), at)
        return null
      }
      const had = new Set(world.entities.keys())
      const { kind, count } = what === 'crowd' ? CROWD : { kind: 'catapult' as BodyKind, count: 1 }
      const why = addBodies(world, kind, [other], at, count)
      for (const thing of world.entities.values()) if (!had.has(thing.id) && thing.shape === 'body') still(thing, thing)
      return why
    },

    /** The Champion goes home, free to move and fight again, and the rest are gone. */
    release(): void {
      for (const id of targets.keys()) {
        const thing = world.entities.get(id)
        if (thing?.shape !== 'body') continue
        if (bodyOf(thing.kind).role === 'champion') {
          thing.readyAt = world.tick
          moveTo(world, thing, fromCore(world, thing.team!, TUNING.spawnAhead, 0))
        }
        else takeAway(world, thing)
      }
      targets.clear()
    },
    targets: (): number => targets.size,

    ready(player: Player): void {
      player.ready = { q: 0, w: 0, e: 0, r: 0 }
      player.gearReady = {}
      player.recallReady = 0
    },
    quick(player: Player, on: boolean): void {
      if (on) quick.add(player)
      else quick.delete(player)
    },
    isQuick: (player: Player): boolean => quick.has(player),

    free(player: Player, on: boolean): void {
      const had = purses.get(player)
      const team = world.teams[player.team]
      if (on && !had) purses.set(player, { gold: player.gold, ...team.goods })
      if (on || !had) return
      purses.delete(player)
      player.gold = had.gold
      for (const good of GOODS) team.goods[good] = had[good]
    },
    isFree: (player: Player): boolean => purses.has(player),

    /** After every tick, and every act. */
    keep(): void {
      for (const player of quick) this.ready(player)
      for (const player of purses.keys()) {
        const team = world.teams[player.team]
        player.gold = PURSE
        for (const good of GOODS) team.goods[good] = Math.max(team.goods[good], roomFor(world, team))
      }
      for (const [id, at] of targets) {
        const body = world.entities.get(id)
        if (body?.shape !== 'body') {
          targets.delete(id)
          continue
        }
        // pushed or pulled, it walks back
        body.post = at
        if (body.task.do !== 'hold') body.task = { do: 'hold' }
        if (world.tick - body.hitAt > ticks(WHOLE_AFTER)) body.health = body.maxHealth
      }
    },
  }
}

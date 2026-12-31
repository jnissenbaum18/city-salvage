// The top Gear a Player is after: the one they pinned, or what's suggested for their hero until they do. And the piece they're looking at
// in the Shop. Only this browser knows them.

import { TOP_GEAR, type GearId } from '../sim/content/gear.ts'
import type { Known } from '../sim/shared/known.ts'
import { goalFor, nextToward, dealFor, shopperFrom, whyNotGear } from '../sim/shared/shop.ts'

export type Aim = {
  goal: GearId
  pinned: boolean
  /** The part to buy next, and why it can't be bought now, or null. */
  next: GearId
  why: string | null
  /** The share of the goal's gold that's in what they hold, 0 to 1. */
  done: number
}

export function createGoal() {
  let pinned: GearId | null = null
  let picked: GearId | null = null
  return {
    /** Null once they have every top one. */
    aim(known: Known): Aim | null {
      const shopper = shopperFrom(known)
      const goal = goalFor(known.me.hero, shopper.held, pinned)
      if (!goal) return null
      const next = nextToward(shopper, goal)
      return {
        goal, pinned: goal === pinned, next, why: whyNotGear(shopper, next),
        done: 1 - dealFor(shopper.held, goal).price.gold / dealFor([], goal).price.gold,
      }
    },
    /** Pinning it again takes the pin out. */
    pin(gear: GearId): void { pinned = pinned === gear ? null : gear },
    /** What the Shop shows: the last one they looked at, or else what they're after. There's always one. */
    picked(aim: Aim | null): GearId { return picked ?? aim?.goal ?? TOP_GEAR[0]! },
    pick(gear: GearId): void { picked = gear },
    /** For a new match. */
    reset(): void { pinned = picked = null },
  }
}

export type Goal = ReturnType<typeof createGoal>

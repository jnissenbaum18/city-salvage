// The items the dev panel can give a Champion. It's all here, so that a new kind of item only changes this file, its two acts in
// dev-messages.ts, and server/dev/items.ts.

import type { DevAct } from '../dev-messages.ts'
import type { PlayerId } from '../sim/basics.ts'
import { GEAR, GEAR_IDS, SHOP, SUGGESTED, TIERS, type GearId } from '../sim/content/gear.ts'
import type { HeroKind } from '../sim/content/heroes.ts'
import { countHeld, rulesFor } from '../sim/shared/shop.ts'
import type { View } from '../sim/view.ts'
import { gearLines, gearPicture } from './gear-pictures.ts'

export type DevItem = {
  name: string
  picture: () => Element
  /** What it does, in the Shop's own words. */
  about: () => HTMLElement[]
  /** How many you have. */
  count: (view: View) => number
  /** What a click does, for whoever holds what you do. */
  click: (view: View) => string
  /** Gives it, or takes it away. */
  act: (who: PlayerId[]) => DevAct
  /** Where its numbers are. */
  numbers: string[]
}

const TIER_NAMES: Readonly<Record<string, string>> = { basic: 'Basic', middle: 'Middle', top: 'Top', found: 'Relic' }

function itemOf(gear: GearId): DevItem {
  const { name, button } = GEAR[gear]
  return {
    name, picture: () => gearPicture(gear), about: () => gearLines(gear),
    count: ({ you }) => countHeld(you.gear, gear),
    click({ you: { gear: held } }) {
      const { most } = rulesFor(gear)
      const has = countHeld(held, gear)
      if (has >= most) return has > 1 ? `Click to take away all ${has}` : 'Click to take it away'
      const last = held[SHOP.holds - 1]
      return last ? `Click to put it in place of ${GEAR[last.gear].name}` : has ? 'Click to give another' : 'Click to give it'
    },
    act: (who) => ({ type: 'gear', who, gear }),
    numbers: [`GEAR.${gear}.`, ...(button ? [`GEAR_ABILITIES.${button.ability}.`] : [])],
  }
}

/** Every one, a row for each tier. */
export const devItems = (): { tier: string; items: DevItem[] }[] =>
  Object.keys(TIERS).map((tier) => ({ tier: TIER_NAMES[tier] ?? tier, items: GEAR_IDS.filter((gear) => GEAR[gear].tier === tier).map(itemOf) }))

/** What you hold, place by place. */
export const heldItems = ({ you }: View): (DevItem | null)[] =>
  Array.from({ length: Math.max(SHOP.holds, you.gear.length) }, (_, i) => (you.gear[i] ? itemOf(you.gear[i].gear) : null))
export const dropItem = (who: PlayerId[], at: number | null): DevAct => ({ type: 'dropGear', who, at })

/** The top ones, the best for this hero first. */
export const bestItems = (who: PlayerId[], hero: HeroKind): DevAct[] => [dropItem(who, null), ...SUGGESTED[hero].map((gear): DevAct => ({ type: 'gear', who, gear }))]

/** Buying works from the whole map when this is as far as it goes. */
export const SHOP_REACH = 'SHOP.within'

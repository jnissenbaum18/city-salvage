// The items the dev panel can give a Champion. It's all here, so that a new kind of item only changes this file, its two acts in
// dev-messages.ts, and server/dev/items.ts.

import type { DevAct } from '../dev-messages.ts'
import type { PlayerId } from '../sim/basics.ts'
import { RELIC_IDS, RELICS } from '../sim/content/relics.ts'
import type { View } from '../sim/view.ts'
import { relicAbout, relicPicture } from './relic-pictures.ts'

export type DevItem = {
  name: string
  about: string
  picture: () => Element
  /** Whether you have it. */
  held: (view: View) => boolean
  /** Gives it, or takes it away. */
  act: (who: PlayerId[]) => DevAct
  /** Where its numbers are. */
  numbers: string[]
}

export const devItems = (): DevItem[] => RELIC_IDS.map((relic) => {
  const { name, ability } = RELICS[relic]
  return {
    name, about: relicAbout(relic), picture: () => relicPicture(relic),
    held: ({ you }) => you.relics.some((held) => held.relic === relic),
    act: (who) => ({ type: 'relic', who, relic }),
    numbers: [`RELICS.${relic}.`, ...(ability ? [`ABILITIES.${ability}.`] : [])],
  }
})

/** As many as they can hold, or none if they're full. */
export const allItems = (who: PlayerId[]): DevAct => ({ type: 'relic', who, relic: null })

/** The sword and armor, by level. */
export const GEAR_LEVELS = [0, 1, 2, 3, 4]
export const gearAct = (who: PlayerId[], level: number): DevAct => ({ type: 'gear', who, level })
export const gearIs = ({ you }: View): number | null => (you.gear.weapon === you.gear.armor ? you.gear.weapon : null)

/** Buying works from the whole map when this is as far as it goes. */
export const SHOP_REACH = 'TUNING.shop.within'

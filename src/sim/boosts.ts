// What the team's Research has improved. Every system asks here rather than reading the tech tree itself.

import { BALANCE, RESEARCH, type BoostKind, type TechKind } from './content/index.ts'
import type { World } from './world.ts'

/** How many times better the team's Research has made this. 1 if nothing has improved it yet. */
export function boost(world: World, kind: BoostKind): number {
  let times = 1
  for (const tech of world.researched) {
    times *= boostsOf(tech)[kind] ?? 1
  }
  return times
}

/** What one step of Research improves. Empty if it only unlocks things. */
export const boostsOf = (tech: TechKind): Partial<Record<BoostKind, number>> => {
  const it: { boost?: Partial<Record<BoostKind, number>> } = RESEARCH[tech] as never
  return it.boost ?? {}
}

/** The most health the Truck, the Deployed Launch Pad and the Rocket have between them. */
export const truckMaxHealth = (world: World): number => BALANCE.truckHp * boost(world, 'truckHealth')

export const researched = (world: World, tech: TechKind): boolean => world.researched.includes(tech)

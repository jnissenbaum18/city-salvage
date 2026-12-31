// How far a Player's Levels go, and what they're worth. With Roles there are more of them, for the same XP and strength in all.

import { TUNING } from '../content/tuning.ts'
import type { Role } from './roles.ts'

export const levelsFor = (role: Role | null): { base: number; each: number; most: number } =>
  role === null ? TUNING.xp.level : TUNING.xp.levelWithRoles

/** XP from a Level to the next, or null at the highest. */
export function toNextLevel(level: number, role: Role | null): number | null {
  const { most, base, each } = levelsFor(role)
  return level < most ? base + each * level : null
}

/** The Level without Roles that this one is as strong as. The highest is as strong as the highest. */
export const strengthLevel = (level: number, role: Role | null): number =>
  1 + ((level - 1) * (TUNING.xp.level.most - 1)) / Math.max(1, levelsFor(role).most - 1)

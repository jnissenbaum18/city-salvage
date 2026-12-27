// Colors and the camera's tilt.

import type { Side, TeamId } from '../sim/basics.ts'
import { kindOf, type BodyStats, type Kind } from '../sim/content/kinds.ts'

/** The map is seen at a slant: up and down are squashed by this. */
export const SLANT = 0.68

export const TEAM_LOOK: Record<TeamId, { name: string; color: string; dark: string }> = {
  0: { name: 'Blue', color: '#3f8ae0', dark: '#1f4f8c' },
  1: { name: 'Red', color: '#d9534a', dark: '#8c2b25' },
}

const MONSTER_LOOK = { name: 'Monsters', color: '#8b77b8', dark: '#54407a' }
export const sideLook = (side: Side) => (side === null ? MONSTER_LOOK : TEAM_LOOK[side])

/** How tall each is drawn, for health bars and clicking. */
export const HEIGHT: Record<Kind, number> = { champion: 46, grunt: 26, beast: 26, brute: 40, core: 112, tower: 62 }

export function bodyRole(kind: Kind): BodyStats['role'] | null {
  const stats = kindOf(kind)
  return stats.shape === 'body' ? stats.role : null
}

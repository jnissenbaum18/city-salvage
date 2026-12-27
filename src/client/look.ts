// Colors and the camera's tilt.

import type { TeamId } from '../sim/basics.ts'

/** The map is seen at a slant: up and down are squashed by this. */
export const SLANT = 0.68

export const TEAM_LOOK: Record<TeamId, { name: string; color: string; dark: string }> = {
  0: { name: 'Blue', color: '#3f8ae0', dark: '#1f4f8c' },
  1: { name: 'Red', color: '#d9534a', dark: '#8c2b25' },
}

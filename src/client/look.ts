// Colors and the camera's tilt.

import type { Side, TeamId } from '../sim/basics.ts'
import type { Item } from '../sim/content/items.ts'
import { bodyOf, kindOf, type BodyKind, type BodyStats, type Kind } from '../sim/content/kinds.ts'
import type { Branch } from '../sim/content/talents.ts'
import type { MapNode } from '../sim/map/types.ts'
import type { View } from '../sim/view.ts'

/** The map is seen at a slant: up and down are squashed by this. */
export const SLANT = 0.68

export type Look = { color: string; dark: string }

/** Team colors never change. */
export const TEAM_LOOK: Record<TeamId, Look & { name: string }> = {
  0: { name: 'Blue', color: '#3f8ae0', dark: '#1f4f8c' },
  1: { name: 'Red', color: '#d9534a', dark: '#8c2b25' },
}

/** Each Player's own shade of their Team's color, by their place in it. */
const PLAYER_LOOKS: Record<TeamId, readonly Look[]> = {
  0: [
    TEAM_LOOK[0],
    { color: '#2bb5a8', dark: '#17635c' },
    { color: '#6a62e0', dark: '#39357b' },
    { color: '#4fae4a', dark: '#2b6029' },
    { color: '#8fb8e8', dark: '#4f6580' },
  ],
  1: [
    TEAM_LOOK[1],
    { color: '#d9803a', dark: '#774620' },
    { color: '#b8364f', dark: '#651e2b' },
    { color: '#e07a9a', dark: '#7b4355' },
    { color: '#a8563a', dark: '#5c2f20' },
  ],
}

const MONSTER_LOOK = { name: 'Monsters', color: '#8b77b8', dark: '#54407a' }
export const sideLook = (side: Side) => (side === null ? MONSTER_LOOK : TEAM_LOOK[side])

export function ownerLook(view: View, side: Side, owner: number | null): Look {
  if (side === null || owner === null) return sideLook(side)
  let place = 0
  for (const player of view.players) {
    if (player.id === owner) break
    if (player.team === side) place++
  }
  return PLAYER_LOOKS[side][place] ?? TEAM_LOOK[side]
}

export const ITEM_COLOR: Record<Item, string> = {
  rock: '#8d8f96', wood: '#8a5a2e', ore: '#b5603c', coal: '#23262e',
  stone: '#dfe3ea', planks: '#e9b872', iron: '#8f9aa8', steel: '#7fb0d8', gears: '#c9a24a', weapons: '#e4e9f2', plates: '#6f8fd0', parts: '#a8764a',
  arrow: '#f4f1e4', shell: '#4a4f5a', wall: '#b8b3a4',
}
/** Nodes on the minimap. */
export const NODE_COLOR: Record<MapNode['kind'], string> = { gold: '#ffd23f', rock: '#c9c6bb', forest: '#2f6b2f', iron: '#d07a50', coal: '#20232b' }
export const BRANCH_COLOR: Record<Branch, string> = { hero: '#ff9d5c', army: '#ff7f8f', engineer: '#5fd0c0' }

/** How tall each is drawn, for health bars and clicking. */
const TALL: Partial<Record<string, number>> = {
  champion: 60, bulwark: 50, longshot: 50, mender: 50, tinker: 46, turret: 26, mortar: 46, grunt: 28, builder: 24, beast: 30, brute: 50, giant: 52, archer: 30, outrider: 40, shieldbearer: 36, healer: 34, catapult: 44, trebuchet: 74, bigMonster: 100, minion: 24, littleBoss: 70,
  core: 112, tower: 66, archerTower: 86, goldMine: 48, barracks: 68, house: 46, wall: 26, quarry: 56, lumberCamp: 46, masonry: 56, sawmill: 52,
  fletcher: 52, steelworks: 62, storage: 40, forge: 58, belt: 6, splitter: 10, underpass: 8,
  ironMine: 58, coalPit: 50, smelter: 68, gearworks: 54, shellworks: 54, weaponsmith: 72, armorer: 76, siegeWorks: 74, cannonTower: 74,
}
export const heightOf = (kind: Kind): number => TALL[kind] ?? 30

export function bodyRole(kind: Kind): BodyStats['role'] | null {
  return kindOf(kind).shape === 'body' ? bodyOf(kind as BodyKind).role : null
}

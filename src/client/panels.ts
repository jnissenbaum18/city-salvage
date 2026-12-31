// Which of the three bottom panels is up. With Roles a Player has only their own.

import type { EntityId } from '../sim/basics.ts'
import { bodyOf, buildingOf, type BodyKind, type BuildingKind } from '../sim/content/kinds.ts'
import { BRANCHES, BRANCH_NAMES, type Branch } from '../sim/content/talents.ts'
import { hasChampion, type Role } from '../sim/shared/roles.ts'
import type { PublicPlayer, View } from '../sim/view.ts'
import { TRAIN_KEYS, type MenuName } from './commands.ts'
import { bodyRole } from './look.ts'

/** Your Role, or null in a match without them. */
export const roleOf = ({ players, you }: Pick<View, 'players' | 'you'>): Role | null => players.find((player) => player.id === you.player)?.role ?? null

/** Their hero, or for whoever has no Champion their Role. */
export const playsAs = ({ hero, role }: Pick<PublicPlayer, 'hero' | 'role'>): string => (role && !hasChampion(role) ? BRANCH_NAMES[role] : bodyOf(hero).name)

/** The panels, and the talent trees, that a Player may look at. */
export const panelsFor = (role: Branch | null): readonly Branch[] => (role ? [role] : BRANCHES)

const ARMY_KINDS = TRAIN_KEYS.map(({ kind }) => kind).filter((kind) => bodyRole(kind) === 'army')

/** The number for your whole army. 1 is the Champion's, for whoever has one. */
export const armyNumber = (role: Branch | null): number => (role === 'army' ? 1 : 2)

/** And for all your Builders: with Roles they're what an Engineer has. */
export const buildersNumber = (role: Branch | null): number => (role === 'engineer' ? 1 : 3)

/** The number for each kind of Unit while the army's panel is up: the ones after the army's, with 0 as the last. */
export const numberOf = (role: Branch | null, kind: BodyKind): number => (armyNumber(role) + 1 + ARMY_KINDS.indexOf(kind)) % 10

export const kindAt = (role: Branch | null, digit: number): BodyKind | null => ARMY_KINDS.find((kind) => numberOf(role, kind) === digit) ?? null

/** What clicking your own Core opens besides picking it: the Hero's Shop, or the list where the Army trains and buys upgrades. */
export const coreOpens = (role: Branch | null): 'shop' | 'army' | null => (panelsFor(role).includes('hero') ? 'shop' : role === 'army' ? 'army' : null)

/** Where a menu opens. What you carry opens beside any of them. */
export const panelOfMenu = (menu: MenuName): Branch | null => (menu === 'items' ? null : menu === 'army' ? 'army' : 'engineer')

/** What picking these brings up, or null if that's nothing to do with any panel. */
export function panelForPicked(view: View, has: (id: EntityId) => boolean): Branch | null {
  const yours = view.entities.filter((it) => has(it.id) && it.team === view.you.team)
  const own = yours.filter((it) => it.owner === view.you.player)
  if (own.some((it) => bodyRole(it.kind) === 'army')) return 'army'
  if (own.some((it) => it.id === view.you.champion)) return 'hero'
  if (own.some((it) => bodyRole(it.kind) === 'builder')) return 'engineer'
  const buildings = yours.filter((it) => bodyRole(it.kind) === null)
  if (buildings.some((it) => buildingOf(it.kind as BuildingKind).trains)) return 'army'
  return buildings.length || view.wrecks.some((it) => has(it.id) && it.team === view.you.team) ? 'engineer' : null
}

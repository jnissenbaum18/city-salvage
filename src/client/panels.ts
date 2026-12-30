// Which of the three bottom panels is up. With Roles a Player will have only their own: `roleOf` is the one place to change.

import type { EntityId } from '../sim/basics.ts'
import { buildingOf, type BuildingKind } from '../sim/content/kinds.ts'
import { BRANCHES, type Branch } from '../sim/content/talents.ts'
import type { View } from '../sim/view.ts'
import type { MenuName } from './commands.ts'
import { bodyRole } from './look.ts'

/** A Player's Role, or null in a match without them, which is every match for now. */
export const roleOf = (_view: View): Branch | null => null

/** The panels, and the talent trees, that a Player may look at. */
export const panelsFor = (role: Branch | null): readonly Branch[] => (role ? [role] : BRANCHES)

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

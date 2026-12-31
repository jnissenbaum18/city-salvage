// The army's upgrades: what someone has, what the next one takes and why they can't buy it, worked out the same way by the server,
// the browser and computer players.

import type { Good } from '../content/items.ts'
import { bodyOf, type Kind } from '../content/kinds.ts'
import { TUNING } from '../content/tuning.ts'
import { MOST_UPGRADES, UPGRADES, type UnitKind, type Upgrade, type UpgradeEffects } from '../content/upgrades.ts'
import type { Known } from './known.ts'
import { priced, whyShort, type Price } from './prices.ts'
import { whyUntrainable, type Picks } from './talents.ts'

/** How many of its three each kind has. They're bought in order, so that says which. */
export type Upgrades = Readonly<Partial<Record<UnitKind, number>>>

export const isUnitKind = (kind: Kind): kind is UnitKind => Object.hasOwn(UPGRADES, kind)

export const boughtOf = (upgrades: Upgrades, kind: Kind): number => (isUnitKind(kind) ? (upgrades[kind] ?? 0) : 0)

export const upgradesOf = (kind: UnitKind): readonly Upgrade[] => UPGRADES[kind]

/** The next to buy, or null with all three. */
export const nextUpgrade = (upgrades: Upgrades, kind: UnitKind): Upgrade | null => upgradesOf(kind)[boughtOf(upgrades, kind)] ?? null

type Share = { [K in keyof UpgradeEffects]-?: NonNullable<UpgradeEffects[K]> extends number ? K : never }[keyof UpgradeEffects]

/** What the first so many of a kind's upgrades add to one number. */
export function sumOf(kind: Kind, bought: number, share: Share): number {
  return isUnitKind(kind) ? upgradesOf(kind).slice(0, bought).reduceRight((sum, { does }) => sum + (does[share] ?? 0), 0) : 0
}

/** All that's been bought of one number, added up. */
export const shareOf = (upgrades: Upgrades, kind: Kind, share: Share): number => sumOf(kind, boughtOf(upgrades, kind), share)

/** One of the special ones, if it's been bought. */
export function specialOf<K extends 'arrows' | 'patients' | 'cover'>(upgrades: Upgrades, kind: Kind, special: K): UpgradeEffects[K] | undefined {
  if (!isUnitKind(kind)) return undefined
  return upgradesOf(kind).slice(0, boughtOf(upgrades, kind)).findLast(({ does }) => does[special])?.does[special]
}

export type Upgrader = {
  picks: Picks
  upgrades: Upgrades
  /** Whether their Team has a finished Forge. */
  forge: boolean
  gold: number
  goods: Readonly<Record<Good, number>>
}

export function upgraderFrom({ view, me, buildings }: Known): Upgrader {
  const { team, gold, upgrades } = view.you
  return { picks: me.picks, upgrades, gold, goods: view.base, forge: buildings.some((it) => it.team === team && it.kind === 'forge' && it.built) }
}

export const upgradePrice = ({ cost }: Upgrade): Price => priced(cost)

/** Why the next can't be bought, or null. */
export function whyNotUpgrade({ picks, upgrades, forge, gold, goods }: Upgrader, kind: UnitKind): string | null {
  const next = nextUpgrade(upgrades, kind)
  if (!next) return `${bodyOf(kind).name}s have all ${MOST_UPGRADES} upgrades`
  return whyUntrainable(picks, kind, null) ?? (forge ? whyShort(gold, goods, upgradePrice(next)) : 'Needs a Forge, an Engineer building')
}

const percent = (share: number): string => `${Math.round(share * 100)}%`

/** What it does, in words, from the numbers as they are now. */
export function saysOf(kind: UnitKind, { does }: Upgrade): string {
  const all = `${bodyOf(kind).name}s`
  const { damage, heals, health, speed, reach, wider, sweep, slows, arrows, patients, cover } = does
  const says = [
    damage && `hit ${percent(damage)} harder`,
    heals && `heal ${percent(heals)} more`,
    health && `have ${percent(health)} more health`,
    speed && `move ${percent(speed)} faster`,
    reach && `reach ${percent(reach)} further`,
    wider && `hit a ${percent(wider)} wider area`,
    sweep && `also hit whoever is beside their target, for ${percent(TUNING.fight.splashShare)} of the damage`,
    slows && `slow what they hit for ${slows}s`,
    arrows && `shoot ${arrows.extra} more enemies with every shot, for ${percent(arrows.share)} of the damage`,
    patients && `heal ${patients.extra + 1} at a time`,
    cover && `put a barrier of ${cover.barrier} on themselves and friends near them when they're hurt, every ${cover.every}s`,
  ].filter(Boolean)
  return `${all} ${says.join(', and ')}`
}

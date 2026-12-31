// Relics: a weak one hidden in a Camp on each side, and one strong one in the middle. Every number of them is in this file, but for
// what the weak one does and sells for, which is Gear like any other (gear.ts).

export type RelicKind = 'weak' | 'strong'
export const RELIC_KINDS: readonly RelicKind[] = ['weak', 'strong']
export const RELIC_NAMES: Readonly<Record<RelicKind, string>> = { weak: 'Weak Relic', strong: 'Strong Relic' }

export const RELICS = {
  /** A Champion opens its chest for this long, in seconds. */
  opens: 3,
  /** With its middle this near the chest's. */
  reach: 40,
  /** Friends and enemies walking by may shove whoever opens it this much further away before it's cancelled. */
  slack: 16,
  /** The weak one is in one of this many Camps, those nearest to the Core of the kinds below. */
  earlyCamps: 3,
}

/** What a level 1 Champion can clear with the army it starts with. */
export const EARLY_CAMPS: readonly string[] = ['beasts2', 'beasts3']

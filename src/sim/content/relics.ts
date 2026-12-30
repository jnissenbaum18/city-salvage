// Relics: a weak one hidden in a Camp on each side, and one strong one in the middle. Every number of them is in this file, but for
// what the weak one does and sells for, which is Gear like any other (gear.ts).

export type RelicKind = 'weak' | 'strong'
export const RELIC_KINDS: readonly RelicKind[] = ['weak', 'strong']
export const RELIC_NAMES: Readonly<Record<RelicKind, string>> = { weak: 'Weak Relic', strong: 'Strong Relic' }

export const RELICS = {
  /** A Champion has to stand still on it for this long, in seconds. */
  grab: 1,
  /** And with its middle this near the Relic's. */
  reach: 30,
  /** The weak one is in one of this many Camps, those nearest to the Core of the kinds below. */
  earlyCamps: 3,
}

/** What a level 1 Champion can clear with the army it starts with. */
export const EARLY_CAMPS: readonly string[] = ['beasts2', 'beasts3']

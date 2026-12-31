// Gear: what a Champion buys at its Core, combines into better Gear, and carries. Every number of it is in this file,
// and the tooltips, the Shop and the computer players read them from here.
//
// A new one is a line in GEAR, a picture in client/gear-pictures.ts, and at most one small effect in systems/gear.ts.
// Shares are of 1, distances are pixels and times are seconds.

import type { Made } from './abilities.ts'
import type { HeroKind } from './heroes.ts'
import type { Good } from './items.ts'

export type GearId =
  | 'sharpEdge' | 'thickCoat' | 'quickBand'
  | 'redGrip' | 'twinBlade' | 'guardPlate' | 'stepBoots'
  | 'emberShell' | 'swiftTalon' | 'teamBanner'
  | 'weakRelic'

export type Goods = Readonly<Partial<Record<Good, number>>>

/** How many of the same one a Champion may hold, whether it takes a Forge, and the goods that every one of a tier costs on top of its own. */
export type TierRules = { most: number; forge: boolean; goods: Goods }
export const TIERS = {
  basic: { most: 2, forge: false, goods: {} },
  middle: { most: 1, forge: false, goods: {} },
  // What opens a top one: this steel, or a strong Relic in the Core instead (Peter, 30 Dec; `openedBy` in shared/shop.ts)
  top: { most: 1, forge: true, goods: { steel: 20 } },
  // never sold, and made into nothing: a weak Relic, from a Camp. There are two in a match, and nothing stops one Champion from having both
  found: { most: 2, forge: false, goods: {} },
} as const satisfies Record<string, TierRules>
export type Tier = keyof typeof TIERS

/** Bought and sold with a Champion this near its Core. Selling gives back this share of all the gold that was paid, and no goods. */
export const SHOP = { within: 260, holds: 4, sellsFor: 0.5 }

/** Each is a share: more damage, health, speed and attacks, and less waiting for abilities. They add up over everything held. */
export const GAINS = ['damage', 'health', 'speed', 'rate', 'sooner'] as const
export type Gain = (typeof GAINS)[number]
/** However much is held, no more than this. */
export const MOST_GAIN: Readonly<Partial<Record<Gain, number>>> = { sooner: 0.4 }

/** What a piece does besides. The same effect never counts twice: the better piece's does. */
export type Effects = {
  /** After this long without attacking, the next attack does this much more. */
  opener?: { after: number; more: number }
  /** Left alone, its Champion heals this share of its health a second, instead of the usual (TUNING.champion). */
  rest?: { heal: number }
  /** Using an ability makes it walk this much faster for a while. */
  stride?: { faster: number; lasts: number }
  /** Its attacks heal it for this share of their damage. */
  leech?: { share: number }
  /** After an ability, the next attack within this long does this much more, and slows for so many seconds. */
  followUp?: { within: number; more: number; slow: number }
  /** Hurt to below this share of its health, it gets a barrier of this share, no more often than `every`. */
  guard?: { below: number; barrier: number; lasts: number; every: number }
  /** Again and again, enemies this near take this share of its attack damage. Not buildings. */
  ring?: { radius: number; share: number; every: number }
  /** Killing a Champion or a siege engine makes Q, W, E and its buttons ready at once. */
  reset?: true
}

/** What has a button. Pieces with the same one share its wait and its key, and the best held is what it does. */
export type GearButton = 'jump'
/** What has to wait: buttons, and what goes off by itself. */
export type GearWait = GearButton | 'guard'

export type Gear = {
  name: string
  tier: Tier
  /** What it's made of. */
  from: readonly GearId[]
  /** On top of its parts. */
  gold: number
  goods?: Goods
  /** What it sells for, when that isn't a share of what was paid. */
  sells?: number
  gains: Readonly<Partial<Record<Gain, number>>>
  /** It also keeps what its parts did, and theirs, unless it has a better one of its own: an upgrade never loses an ability. Their gains go. */
  effects?: Effects
  button?: { of: GearButton; ability: GearAbility }
}

export const GEAR: Readonly<Record<GearId, Gear>> = {
  sharpEdge: { name: 'Sharp Edge', tier: 'basic', from: [], gold: 200, gains: { damage: 0.12 }, effects: { opener: { after: 5, more: 0.6 } } },
  thickCoat: { name: 'Thick Coat', tier: 'basic', from: [], gold: 200, gains: { health: 0.12 }, effects: { rest: { heal: 0.03 } } },
  quickBand: { name: 'Quick Band', tier: 'basic', from: [], gold: 200, gains: { sooner: 0.08 }, effects: { stride: { faster: 0.15, lasts: 2 } } },

  redGrip: {
    name: 'Red Grip', tier: 'middle', from: ['sharpEdge', 'thickCoat'], gold: 250, goods: { iron: 15 },
    gains: { damage: 0.18, health: 0.18 }, effects: { leech: { share: 0.12 } },
  },
  twinBlade: {
    name: 'Twin Blade', tier: 'middle', from: ['sharpEdge', 'quickBand'], gold: 250, goods: { iron: 15 },
    gains: { damage: 0.18, sooner: 0.1 }, effects: { followUp: { within: 4, more: 0.8, slow: 1 } },
  },
  guardPlate: {
    name: 'Guard Plate', tier: 'middle', from: ['thickCoat', 'quickBand'], gold: 250, goods: { iron: 15 },
    gains: { health: 0.22, sooner: 0.1 }, effects: { guard: { below: 0.4, barrier: 0.25, lasts: 4, every: 40 } },
  },
  stepBoots: {
    name: 'Step Boots', tier: 'middle', from: ['quickBand', 'quickBand'], gold: 250, goods: { planks: 20 },
    gains: { speed: 0.12, sooner: 0.1 }, button: { of: 'jump', ability: 'stepJump' },
  },

  emberShell: {
    name: 'Ember Shell', tier: 'top', from: ['redGrip', 'guardPlate'], gold: 600, goods: { iron: 30, plates: 8 },
    gains: { health: 0.3, damage: 0.25, sooner: 0.1 }, effects: { ring: { radius: 120, share: 0.5, every: 1 } },
  },
  swiftTalon: {
    name: 'Swift Talon', tier: 'top', from: ['twinBlade', 'stepBoots'], gold: 600, goods: { iron: 15, weapons: 12 },
    gains: { damage: 0.35, speed: 0.12, sooner: 0.15 }, effects: { reset: true }, button: { of: 'jump', ability: 'stepJump' },
  },
  teamBanner: {
    name: 'Team Banner', tier: 'top', from: ['guardPlate', 'stepBoots'], gold: 600, goods: { planks: 40, iron: 20 },
    gains: { health: 0.25, speed: 0.12, sooner: 0.2 }, button: { of: 'jump', ability: 'bannerJump' },
  },

  // better than a basic one, not as good as a middle one, and of use to every hero (Peter, 30 Dec)
  weakRelic: { name: 'Weak Relic', tier: 'found', from: [], gold: 0, sells: 75, gains: { damage: 0.12, health: 0.12 } },
}
/** Parts before what's made of them, so the last of two is the better one. */
export const GEAR_IDS = Object.keys(GEAR) as GearId[]
/** Whether it's found on the map and never sold. */
export const isFound = (id: GearId): boolean => GEAR[id].tier === 'found'
/** What the Shop sells. */
export const SHOP_GEAR = GEAR_IDS.filter((id) => !isFound(id))
export const TOP_GEAR = GEAR_IDS.filter((id) => GEAR[id].tier === 'top')

/** The buttons' abilities, made of the usual parts (content/abilities.ts). */
export const GEAR_ABILITIES = {
  stepJump: {
    name: 'Jump', cooldown: 40, aimed: true, use: 'flee', jump: 200,
    about: 'Jump toward the mouse, over anything in the way',
  },
  bannerJump: {
    name: 'Banner jump', cooldown: 40, aimed: true, use: 'rally', jump: 200, radius: 260, barrier: 0.2, lasts: 5, haste: 3,
    about: 'Jump toward the mouse. You and every friend near where you land get a barrier, and move and hit faster',
  },
} satisfies Record<string, Made>
export type GearAbility = keyof typeof GEAR_ABILITIES

/** Top ones for each hero, the most fitting first. Only a suggestion: the Shop points at it until a Player pins one, and computer players follow it. */
export const SUGGESTED: Readonly<Record<HeroKind, readonly GearId[]>> = {
  champion: ['emberShell', 'swiftTalon', 'teamBanner'],
  bulwark: ['emberShell', 'teamBanner', 'swiftTalon'],
  longshot: ['swiftTalon', 'teamBanner', 'emberShell'],
  mender: ['teamBanner', 'emberShell', 'swiftTalon'],
  tinker: ['teamBanner', 'swiftTalon', 'emberShell'],
}

/** One that a Champion has, and the gold paid for it and all it was made of. */
export type Held = { gear: GearId; paid: number }

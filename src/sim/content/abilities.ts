// Champions' abilities. Q and W come with the hero, and E and R are bought as talents (content/heroes.ts).
// The last few come with a Relic (content/relics.ts).
// `power` and the like multiply the Champion's own damage. Distances are pixels and times are seconds.
//
// The first six have rules of their own. The rest are made of the same few parts, so a new one is a line here:
//
//   what it does to whoever is in `radius`   harm, slow, stun, push, taunt   heal, healShare, barrier, haste, dome   mend, overclock
//   where and when                           at its Champion, or up to `place` away, after `delay`, and again every `every` for `lasts`
//   as something else                        a bolt (`speed`, `travel`), a jump, a trap (`trigger`), or something that stands there (`summons`)

import type { BodyKind } from './kinds.ts'
import type { TalentId } from './talents.ts'

export type Slot = 'q' | 'w' | 'e' | 'r'
export const SLOTS: readonly Slot[] = ['q', 'w', 'e', 'r']

/** When a computer player uses it. */
export type Use = 'shoot' | 'mendShot' | 'charge' | 'around' | 'rally' | 'heal' | 'place' | 'flee' | 'summon' | 'works'

export type Made = {
  name: string
  about: string
  cooldown: number
  /** Whether it needs a place. The rest happen round the Champion at once. */
  aimed: boolean
  use: Use

  /** Its Champion jumps this far toward the mouse, or away from it. */
  jump?: number
  back?: true
  /** It flies, through everything, and does what it does to each it passes. */
  speed?: number
  travel?: number
  width?: number
  /** How many fly, in a fan. */
  bolts?: number

  place?: number
  radius?: number
  delay?: number
  lasts?: number
  every?: number
  /** It waits, unseen by the other Team, until someone of theirs is this near. */
  trigger?: number
  /** How many of these one Player can have. The oldest goes. */
  most?: number
  summons?: BodyKind
  /** Only the most hurt friend, instead of all of them. */
  one?: true

  harm?: number
  /** Seconds. */
  slow?: number
  stun?: number
  /** Pixels away from the middle. */
  push?: number
  /** Seconds that Units and monsters have to fight its Champion. */
  taunt?: number
  heal?: number
  /** A share of their own health. */
  healShare?: number
  /** Takes this share of its Champion's health in damage before they do. */
  barrier?: number
  /** Seconds of moving and hitting faster. */
  haste?: number
  /** Seconds of taking half damage. */
  dome?: number
  /** A share of buildings' and turrets' health. */
  mend?: number
  /** Seconds that buildings work faster, and turrets shoot faster. */
  overclock?: number
}

const OWN_RULES = {
  bolt: {
    name: 'Bolt', cooldown: 6, aimed: true, use: 'shoot', power: 3, speed: 620, travel: 400, width: 20,
    about: 'Flies toward the mouse and hits everything in its path',
  },
  slam: {
    name: 'Slam', cooldown: 9, aimed: false, use: 'around', power: 2.2, radius: 135, slowFor: 2,
    about: 'Hurts and slows everything around you',
  },
  dash: {
    name: 'Dash', cooldown: 10, aimed: true, use: 'flee', distance: 230,
    about: 'Jump toward the mouse, over anything in the way',
  },
  warCry: {
    name: 'War cry', cooldown: 10, aimed: false, use: 'rally', radius: 260, seconds: 6, haste: 1.35,
    about: 'Your Units nearby move and hit 35% faster for 6 seconds',
  },
  meteor: {
    name: 'Meteor', cooldown: 55, aimed: true, use: 'place', power: 7, distance: 480, radius: 150, delay: 0.9,
    about: 'A huge blast where you point',
  },
  rage: {
    name: 'Rage', cooldown: 55, aimed: false, use: 'around', seconds: 10, rate: 2, heal: 0.4,
    about: 'For 10 seconds, attack twice as fast and heal from every hit',
  },
} as const

export type MadeKind =
  | 'charge' | 'brace' | 'challenge' | 'hurlShield' | 'bastion' | 'avalanche'
  | 'piercingShot' | 'snare' | 'vault' | 'quickstep' | 'barrage' | 'deadeye'
  | 'mendingBolt' | 'mire' | 'quicken' | 'lifeline' | 'sanctuary' | 'secondDawn'
  | 'turret' | 'repairPulse' | 'overclock' | 'shockMine' | 'mortar' | 'magneticStorm'
  | 'drink' | 'ward' | 'blink'

export const MADE: Readonly<Record<MadeKind, Made>> = {
  // Bulwark
  charge: {
    name: 'Charge', cooldown: 10, aimed: true, use: 'charge', jump: 210, radius: 85, harm: 1.8, push: 70,
    about: 'Rush toward the mouse, and knock back everyone where you land',
  },
  brace: {
    name: 'Brace', cooldown: 13, aimed: false, use: 'rally', radius: 220, barrier: 0.16, lasts: 5,
    about: 'You and every friend nearby get a barrier for 5 seconds',
  },
  challenge: {
    name: 'Challenge', cooldown: 15, aimed: false, use: 'around', radius: 230, taunt: 3.5,
    about: 'Enemy Units and monsters nearby have to fight you for 3.5 seconds',
  },
  hurlShield: {
    name: 'Hurl shield', cooldown: 12, aimed: true, use: 'shoot', speed: 560, travel: 330, width: 24, harm: 1.6, stun: 1.1,
    about: 'Your shield flies toward the mouse and stuns everyone it hits for a second',
  },
  bastion: {
    name: 'Bastion', cooldown: 60, aimed: false, use: 'rally', radius: 200, lasts: 8, every: 0.2, dome: 0.4,
    about: 'Plant a dome for 8 seconds. Friends inside it take half damage',
  },
  avalanche: {
    name: 'Avalanche', cooldown: 60, aimed: false, use: 'around', radius: 240, delay: 0.7, harm: 5, stun: 1.5, push: 90,
    about: 'The ground breaks round you: everyone near is hurt, thrown back and stunned',
  },

  // Longshot
  piercingShot: {
    name: 'Piercing shot', cooldown: 7, aimed: true, use: 'shoot', speed: 900, travel: 620, width: 14, harm: 2.6,
    about: 'A shot that goes very far and through everything',
  },
  snare: {
    name: 'Snare', cooldown: 12, aimed: true, use: 'place', place: 300, radius: 40, delay: 0.8, lasts: 45, trigger: 34, most: 3, harm: 1.5, stun: 1.5,
    about: "A trap enemies can't see. It holds whoever steps on it. You can have three",
  },
  vault: {
    name: 'Vault', cooldown: 11, aimed: true, use: 'flee', jump: 210, back: true,
    about: 'Leap backward, away from the mouse, over anything in the way',
  },
  quickstep: {
    name: 'Quickstep', cooldown: 13, aimed: false, use: 'flee', radius: 1, haste: 4,
    about: 'Walk and shoot 35% faster for 4 seconds',
  },
  barrage: {
    name: 'Barrage', cooldown: 60, aimed: true, use: 'place', place: 540, radius: 150, delay: 0.6, lasts: 3, every: 0.5, harm: 1.4,
    about: 'Shots rain on a place for 3 seconds',
  },
  deadeye: {
    name: 'Deadeye', cooldown: 50, aimed: true, use: 'shoot', speed: 1500, travel: 1150, width: 26, harm: 8,
    about: 'One enormous shot that crosses a third of the map',
  },

  // Mender
  mendingBolt: {
    name: 'Mending bolt', cooldown: 6, aimed: true, use: 'mendShot', speed: 560, travel: 430, width: 26, harm: 2, heal: 4.5,
    about: 'Flies toward the mouse, healing friends and hurting enemies it passes',
  },
  mire: {
    name: 'Mire', cooldown: 12, aimed: true, use: 'place', place: 340, radius: 130, delay: 0.3, lasts: 4, every: 0.5, harm: 0.4, slow: 0.8,
    about: 'The ground turns to mud for 4 seconds, slowing enemies in it',
  },
  quicken: {
    name: 'Quicken', cooldown: 14, aimed: false, use: 'rally', radius: 260, haste: 5,
    about: 'You and every friend nearby move and hit 35% faster for 5 seconds',
  },
  lifeline: {
    name: 'Lifeline', cooldown: 15, aimed: false, use: 'heal', radius: 430, one: true, healShare: 0.35,
    about: 'At once, the most hurt friend nearby gets back 35% of their health',
  },
  sanctuary: {
    name: 'Sanctuary', cooldown: 60, aimed: true, use: 'heal', place: 380, radius: 200, lasts: 7, every: 0.5, healShare: 0.035,
    about: 'A circle that heals friends in it by half their health over 7 seconds',
  },
  secondDawn: {
    name: 'Second dawn', cooldown: 60, aimed: false, use: 'heal', radius: 620, healShare: 0.4,
    about: 'Every friend in a huge circle gets back 40% of their health at once',
  },

  // Tinker
  turret: {
    name: 'Turret', cooldown: 11, aimed: true, use: 'summon', place: 220, summons: 'turret', lasts: 25, most: 2,
    about: 'A small turret that shoots for 25 seconds. You can have two',
  },
  repairPulse: {
    name: 'Repair pulse', cooldown: 12, aimed: false, use: 'works', radius: 210, harm: 1.3, mend: 0.2,
    about: 'Mends your buildings and turrets nearby by a fifth, and shocks enemies',
  },
  overclock: {
    name: 'Overclock', cooldown: 20, aimed: false, use: 'works', radius: 280, overclock: 9,
    about: 'Machines, Barracks and your Core nearby work 60% faster for 9 seconds, and Towers and turrets shoot faster',
  },
  shockMine: {
    name: 'Shock mine', cooldown: 13, aimed: true, use: 'place', place: 260, radius: 95, delay: 0.8, lasts: 60, trigger: 42, most: 3, harm: 2.8, slow: 2.5,
    about: "A mine enemies can't see. It bursts when one comes near, and slows them. You can have three",
  },
  mortar: {
    name: 'Mortar', cooldown: 60, aimed: true, use: 'summon', place: 260, summons: 'mortar', lasts: 22, most: 1,
    about: 'A big turret for 22 seconds. It outranges Towers and breaks buildings',
  },
  magneticStorm: {
    name: 'Magnetic storm', cooldown: 60, aimed: true, use: 'place', place: 450, radius: 170, delay: 0.5, lasts: 4, every: 0.5, harm: 0.9, slow: 0.9,
    about: 'A storm holds a place for 4 seconds, hurting and slowing enemies in it',
  },

  // Relics
  drink: {
    name: 'Drink', cooldown: 45, aimed: false, use: 'heal', radius: 1, healShare: 0.3,
    about: 'Get back 30% of your health at once',
  },
  ward: {
    name: 'Ward', cooldown: 45, aimed: false, use: 'rally', radius: 1, barrier: 0.2, lasts: 5,
    about: 'A barrier takes damage worth 20% of your health, for 5 seconds',
  },
  blink: {
    name: 'Blink', cooldown: 50, aimed: true, use: 'flee', jump: 200,
    about: 'Jump toward the mouse, over anything in the way',
  },
}

export type OwnKind = keyof typeof OWN_RULES
export type AbilityKind = OwnKind | MadeKind
export const ABILITIES = { ...OWN_RULES, ...MADE }
export const isMade = (kind: AbilityKind): kind is MadeKind => Object.hasOwn(MADE, kind)

type Numbers = { [Field in keyof Made as Made[Field] extends number | undefined ? Field : never]?: number }
/** What talents change about abilities: times this, and then plus this. */
export type Change = { talent: TalentId; of: readonly MadeKind[]; times?: Numbers; plus?: Numbers }

export const CHANGES: readonly Change[] = [
  { talent: 'longCharge', of: ['charge'], times: { jump: 1.6 }, plus: { slow: 1.5 } },
  { talent: 'sharedPlate', of: ['brace'], times: { barrier: 1.6 } },
  { talent: 'quickReload', of: ['piercingShot'], times: { cooldown: 0.6 } },
  { talent: 'wideSnare', of: ['snare'], times: { radius: 2.8 } },
  { talent: 'gentleHands', of: ['mendingBolt', 'lifeline', 'sanctuary', 'secondDawn'], times: { heal: 1.3, healShare: 1.3 } },
  { talent: 'deepMire', of: ['mire'], times: { radius: 1.45, lasts: 1.5 } },
  { talent: 'echo', of: ['mendingBolt'], plus: { bolts: 2 } },
  { talent: 'extraParts', of: ['turret'], plus: { most: 1 } },
  { talent: 'toughCasing', of: ['turret', 'mortar'], plus: { lasts: 10 } },
  { talent: 'widePulse', of: ['repairPulse'], times: { radius: 1.45, mend: 1.5 } },
]

/** An ability as this Player has it. */
export function madeFor(kind: MadeKind, picks: readonly TalentId[]): Made {
  let made = MADE[kind]
  for (const { talent, of, times, plus } of CHANGES) {
    if (!of.includes(kind) || !picks.includes(talent)) continue
    const changed = { ...made }
    for (const [field, by] of Object.entries(times ?? {}) as [keyof Numbers, number][]) if (changed[field] !== undefined) changed[field] *= by
    for (const [field, by] of Object.entries(plus ?? {}) as [keyof Numbers, number][]) changed[field] = (changed[field] ?? (field === 'bolts' ? 1 : 0)) + by
    made = changed
  }
  return made
}

/** How far from its Champion it goes, for showing where it could. */
export function furthestOf(kind: AbilityKind, picks: readonly TalentId[]): number {
  if (isMade(kind)) {
    const { jump, travel, place } = madeFor(kind, picks)
    return travel ?? place ?? jump ?? 0
  }
  const ability = OWN_RULES[kind]
  return 'travel' in ability ? ability.travel : 'distance' in ability ? ability.distance : 0
}

export type Loadout = Record<Slot, AbilityKind | null>

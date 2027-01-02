// The three Branches. Each Step is a choice of two or three Talents, or a single one, and Steps are bought in order.
// Army and Engineer are the same for everyone, but for the Army's abilities, which are only for its player in a 3v3 with Roles. Each hero has a Hero Branch of its own, with the same costs.

import type { ArmyAbilityTalent } from './army-abilities.ts'
import type { HeroKind } from './heroes.ts'

export const BRANCHES = ['hero', 'army', 'engineer'] as const
export type Branch = (typeof BRANCHES)[number]

export const BRANCH_NAMES: Readonly<Record<Branch, string>> = { hero: 'Hero', army: 'Army', engineer: 'Engineer' }

export type TalentId =
  | 'brawler' | 'duelist' | 'dash' | 'warCry' | 'earthquake' | 'tripleBolt' | 'meteor' | 'rage' | 'warden' | 'hunter' | 'secondWind'
  | 'thickPlate' | 'heavyMace' | 'challenge' | 'hurlShield' | 'longCharge' | 'sharedPlate' | 'bastion' | 'avalanche' | 'spikes' | 'siegebreaker' | 'unbroken'
  | 'longBarrel' | 'heavyRounds' | 'vault' | 'quickstep' | 'quickReload' | 'wideSnare' | 'barrage' | 'deadeye' | 'bigGame' | 'headhunter' | 'spotter'
  | 'gentleHands' | 'thornStaff' | 'quicken' | 'lifeline' | 'deepMire' | 'echo' | 'sanctuary' | 'secondDawn' | 'fieldMedic' | 'swiftRecovery' | 'selfless'
  | 'extraParts' | 'toughCasing' | 'overclock' | 'shockMine' | 'widePulse' | 'rapidTurrets' | 'mortar' | 'magneticStorm' | 'foreman' | 'fieldEngineer' | 'failSafe'
  | 'drill' | 'spoils' | 'giants' | 'outriders' | 'shieldbearers' | 'horde' | 'elite' | 'healers' | 'catapults' | 'massTraining' | 'raiders' | 'levies' | 'trebuchets'
  | ArmyAbilityTalent
  | 'woodAndStone' | 'ironAndWeapons' | 'steelAndShells' | 'siege'
  | 'bigCrew' | 'thrifty' | 'fastWorks' | 'deepMines' | 'strongWalls' | 'salvageCrews' | 'frostTowers' | 'masterBuilder' | 'forwardBase'

export type Talent = {
  id: TalentId
  name: string
  about: string
}

export type Step = { points: number; options: readonly Talent[] }

export const HERO_TREES: Readonly<Record<HeroKind, readonly Step[]>> = {
  champion: [
    { points: 1, options: [
      { id: 'brawler', name: 'Brawler', about: '+20% health, and your attacks hit everyone close to the target' },
      { id: 'duelist', name: 'Duelist', about: 'Attack 20% faster, and 25% more damage to Champions' },
    ] },
    { points: 1, options: [
      { id: 'dash', name: 'Dash', about: 'E: jump toward the mouse. You also walk 10% faster' },
      { id: 'warCry', name: 'War cry', about: 'E: your Units nearby move and hit 35% faster for 6 seconds' },
    ] },
    { points: 2, options: [
      { id: 'earthquake', name: 'Earthquake', about: 'W reaches much further and stops enemies for a second' },
      { id: 'tripleBolt', name: 'Triple bolt', about: 'Q shoots three bolts in a fan' },
    ] },
    { points: 3, options: [
      { id: 'meteor', name: 'Meteor', about: 'R: a huge blast where you point' },
      { id: 'rage', name: 'Rage', about: 'R: for 10 seconds, attack twice as fast and heal from every hit' },
    ] },
    { points: 2, options: [
      { id: 'warden', name: 'Warden', about: "Your Team's Units near your Champion take 15% less damage" },
      { id: 'hunter', name: 'Hunter', about: '30% more damage to monsters, and your Trophies count double' },
    ] },
    { points: 2, options: [
      { id: 'secondWind', name: 'Second wind', about: 'Once a life, a killing blow leaves you at 25% health and shielded for 3 seconds' },
    ] },
  ],
  bulwark: [
    { points: 1, options: [
      { id: 'thickPlate', name: 'Thick plate', about: '+20% health' },
      { id: 'heavyMace', name: 'Heavy mace', about: 'Your attacks hit everyone close to the target' },
    ] },
    { points: 1, options: [
      { id: 'challenge', name: 'Challenge', about: 'E: enemy Units and monsters nearby have to fight you for 3.5 seconds' },
      { id: 'hurlShield', name: 'Hurl shield', about: 'E: your shield flies toward the mouse and stuns everyone it hits' },
    ] },
    { points: 2, options: [
      { id: 'longCharge', name: 'Long charge', about: 'Q goes 60% further, and slows whoever it hits' },
      { id: 'sharedPlate', name: 'Shared plate', about: "W's barriers are 60% stronger" },
    ] },
    { points: 3, options: [
      { id: 'bastion', name: 'Bastion', about: 'R: a dome for 8 seconds. Friends inside it take half damage' },
      { id: 'avalanche', name: 'Avalanche', about: 'R: everyone round you is hurt, thrown back and stunned' },
    ] },
    { points: 2, options: [
      { id: 'spikes', name: 'Spikes', about: 'Whoever hits you from close by takes a quarter of it back' },
      { id: 'siegebreaker', name: 'Siegebreaker', about: 'Your attacks do 60% more to buildings' },
    ] },
    { points: 2, options: [
      { id: 'unbroken', name: 'Unbroken', about: 'Below 40% health, you take a quarter less damage' },
    ] },
  ],
  longshot: [
    { points: 1, options: [
      { id: 'longBarrel', name: 'Long barrel', about: 'Attack from even further away' },
      { id: 'heavyRounds', name: 'Heavy rounds', about: 'Your attacks slow whoever they hit' },
    ] },
    { points: 1, options: [
      { id: 'vault', name: 'Vault', about: 'E: leap backward, away from the mouse' },
      { id: 'quickstep', name: 'Quickstep', about: 'E: walk and shoot 35% faster for 4 seconds' },
    ] },
    { points: 2, options: [
      { id: 'quickReload', name: 'Quick reload', about: 'Q is ready 40% sooner' },
      { id: 'wideSnare', name: 'Wide snare', about: 'W holds everyone near it, and not only who steps on it' },
    ] },
    { points: 3, options: [
      { id: 'barrage', name: 'Barrage', about: 'R: shots rain on a place for 3 seconds' },
      { id: 'deadeye', name: 'Deadeye', about: 'R: one enormous shot that crosses a third of the map' },
    ] },
    { points: 2, options: [
      { id: 'bigGame', name: 'Big game', about: '30% more damage to monsters, and your Trophies count double' },
      { id: 'headhunter', name: 'Headhunter', about: '25% more damage to Champions' },
    ] },
    { points: 2, options: [
      { id: 'spotter', name: 'Spotter', about: 'Your Champion sees 40% further' },
    ] },
  ],
  mender: [
    { points: 1, options: [
      { id: 'gentleHands', name: 'Gentle hands', about: 'All your healing is 30% stronger' },
      { id: 'thornStaff', name: 'Thorn staff', about: '+35% damage' },
    ] },
    { points: 1, options: [
      { id: 'quicken', name: 'Quicken', about: 'E: you and friends nearby move and hit 35% faster for 5 seconds' },
      { id: 'lifeline', name: 'Lifeline', about: 'E: the most hurt friend nearby gets back 35% of their health' },
    ] },
    { points: 2, options: [
      { id: 'deepMire', name: 'Deep mire', about: 'W is much wider and lasts half as long again' },
      { id: 'echo', name: 'Echo', about: 'Q sends three bolts in a fan' },
    ] },
    { points: 3, options: [
      { id: 'sanctuary', name: 'Sanctuary', about: 'R: a circle that heals friends in it for 7 seconds' },
      { id: 'secondDawn', name: 'Second dawn', about: 'R: every friend in a huge circle gets back 40% of their health' },
    ] },
    { points: 2, options: [
      { id: 'fieldMedic', name: 'Field medic', about: 'Friends near you always heal, 1.5% of their health a second' },
      { id: 'swiftRecovery', name: 'Swift recovery', about: "Your Team's Champions come back a fifth sooner" },
    ] },
    { points: 2, options: [
      { id: 'selfless', name: 'Selfless', about: 'Healing others heals you by 40% of it' },
    ] },
  ],
  tinker: [
    { points: 1, options: [
      { id: 'extraParts', name: 'Extra parts', about: 'You can have three turrets at once' },
      { id: 'toughCasing', name: 'Tough casing', about: 'Turrets have 50% more health and last 10 seconds longer' },
    ] },
    { points: 1, options: [
      { id: 'overclock', name: 'Overclock', about: 'E: machines, your Core, Mini-Cores, Towers and turrets nearby work faster for 9 seconds' },
      { id: 'shockMine', name: 'Shock mine', about: 'E: a hidden mine that bursts and slows' },
    ] },
    { points: 2, options: [
      { id: 'widePulse', name: 'Wide pulse', about: 'W reaches much further and mends half as much again' },
      { id: 'rapidTurrets', name: 'Rapid turrets', about: 'Turrets shoot 40% faster' },
    ] },
    { points: 3, options: [
      { id: 'mortar', name: 'Mortar', about: 'R: a big turret that outranges Towers and breaks buildings' },
      { id: 'magneticStorm', name: 'Magnetic storm', about: 'R: a storm that hurts and slows everyone in it' },
    ] },
    { points: 2, options: [
      { id: 'foreman', name: 'Foreman', about: "Your Team's machines near you work 30% faster" },
      { id: 'fieldEngineer', name: 'Field engineer', about: 'Your Champion builds and repairs three times as fast' },
    ] },
    { points: 2, options: [
      { id: 'failSafe', name: 'Fail-safe', about: 'Turrets explode when they break or wear out' },
    ] },
  ],
}

const SHARED: Readonly<Record<Exclude<Branch, 'hero'>, readonly Step[]>> = {
  army: [
    { points: 1, options: [
      { id: 'drill', name: 'Drill', about: 'Units cost 20% less gold and train 30% faster' },
      { id: 'spoils', name: 'Spoils of war', about: 'Your Units earn 50% more gold from fighting. Camps they help clear give weapons, armor plates and siege parts, and buildings they destroy give gold and some of what they made' },
    ] },
    { points: 1, options: [
      { id: 'giants', name: 'Giants', about: 'A new Unit. Slow and strong, breaks Towers. Weak to Archers' },
    ] },
    { points: 1, options: [
      { id: 'outriders', name: 'Outriders', about: 'A new Unit. Fast riders that hunt Belts, factories and Builders. Weak to Towers' },
      { id: 'shieldbearers', name: 'Shieldbearers', about: 'A new Unit. Shrugs off arrows. Weak to Giants and crowds' },
    ] },
    { points: 2, options: [
      { id: 'horde', name: 'Horde', about: '+12 population' },
      { id: 'elite', name: 'Elite', about: '+30% Unit health and damage' },
    ] },
    { points: 2, options: [
      { id: 'healers', name: 'Healers', about: "A new Unit. Heals Units and Champions nearby. Can't fight" },
      { id: 'catapults', name: 'Catapults', about: 'A new Unit. Shells buildings from beyond Tower range. Weak up close' },
    ] },
    { points: 2, options: [
      { id: 'levies', name: 'Levies', about: 'Your Core trains a free Grunt for you every 30 seconds, if you have room' },
      { id: 'trebuchets', name: 'Trebuchets', about: 'A new Unit. Breaks bases from beyond any Tower. Needs siege parts, guarding, and someone to see for it' },
    ] },
    { points: 3, options: [
      { id: 'massTraining', name: 'Mass training', about: 'Your Core trains two of each kind for you at once' },
      { id: 'raiders', name: 'Raiders', about: "Units move 30% faster, and heal when they aren't fighting" },
    ] },
  ],
  // odd Steps open what can be made, in the order it's needed, and even ones make the Engineer better at it
  engineer: [
    { points: 1, options: [
      { id: 'woodAndStone', name: 'Wood and stone', about: 'Collect rock and logs, refine stone and planks, make bolts. Unlocks the Refiner, Fabricator, Splitter, Mini-Core and Ballista Tower' },
    ] },
    { points: 1, options: [
      { id: 'bigCrew', name: 'Big crew', about: 'You get 3 more Builders' },
      { id: 'thrifty', name: 'Thrifty', about: 'You get 1 more Builder, and buildings cost 25% less' },
    ] },
    { points: 1, options: [
      { id: 'ironAndWeapons', name: 'Iron and weapons', about: 'Collect iron ore and coal, refine iron, make weapons for Giants and Outriders. Unlocks the Forge and the Underpass' },
    ] },
    { points: 1, options: [
      { id: 'fastWorks', name: 'Fast works', about: 'Belts and machines run 60% faster' },
      { id: 'deepMines', name: 'Deep mines', about: 'Collectors on gold pay 80% more' },
    ] },
    { points: 1, options: [
      { id: 'steelAndShells', name: 'Steel and shells', about: 'Refine steel for the best Gear, make armor plates for Shieldbearers, and shells. Unlocks the Cannon Tower' },
    ] },
    { points: 1, options: [
      { id: 'strongWalls', name: 'Strong walls', about: 'Towers do 60% more damage and shoot further. Towers and Walls have 50% more health' },
      { id: 'salvageCrews', name: 'Salvage crews', about: 'Repairs cost a quarter instead of half, and clearing Wreckage gives back a quarter' },
      { id: 'frostTowers', name: 'Frost towers', about: 'Tower shots burst wider and slow everyone they hit' },
    ] },
    { points: 1, options: [
      { id: 'siege', name: 'Siege', about: 'Make gears and siege parts, for Catapults and Trebuchets' },
    ] },
    { points: 3, options: [
      { id: 'masterBuilder', name: 'Master builder', about: '2 more Builders, buildings 30% cheaper, and they repair themselves' },
      { id: 'forwardBase', name: 'Forward base', about: 'Build Towers anywhere near your Champion' },
    ] },
  ],
}

/** With Roles the Engineer has its first Step already, so that it can begin before its first point. */
export const FREE_WITH_ROLES: Readonly<Record<Branch, readonly TalentId[]>> = { hero: [], army: [], engineer: ['woodAndStone'] }

/** The Army player's abilities, each a Step after so many of the others. That puts each new Unit a Level after the Engineer can first make what it costs. */
const ARMY_STEPS: readonly (Step & { after: number })[] = [
  { after: 1, points: 1, options: [
    { id: 'skyward', name: 'Shields skyward', about: 'W: Grunts and Shieldbearers raise their shields against shots from afar' },
    { id: 'patchUp', name: 'Patch up', about: 'W: your Units get back part of their health' },
  ] },
  { after: 2, points: 1, options: [
    { id: 'standFast', name: 'Stand fast', about: "E: Grunts, Giants and Shieldbearers can't be moved, and are hard to beat up close" },
    { id: 'markTarget', name: 'Mark', about: 'E: one enemy takes more damage from your whole Team' },
  ] },
  { after: 5, points: 2, options: [
    { id: 'volley', name: 'Volley', about: 'R: your Archers rain arrows on a circle' },
    { id: 'breakthrough', name: 'Breakthrough', about: 'R: Giants or Outriders charge along a strip, and stun whoever is in it' },
  ] },
]
const ARMY_WITH_ROLES: readonly Step[] = SHARED.army.flatMap((step, i) => [step, ...ARMY_STEPS.filter(({ after }) => after === i + 1)])

/** A Branch, as someone playing this hero has it. With Roles, the Army's has its abilities as well. */
export const stepsOf = (hero: HeroKind, branch: Branch, role: Branch | null = null): readonly Step[] =>
  branch === 'hero' ? HERO_TREES[hero] : branch === 'army' && role !== null ? ARMY_WITH_ROLES : SHARED[branch]

type Found = { branch: Branch; talent: Talent; points: number; hero: HeroKind | null }
const FOUND = new Map<TalentId, Found>()
const find = (branch: Branch, steps: readonly Step[], hero: HeroKind | null): void =>
  steps.forEach(({ points, options }) => {
    for (const talent of options) FOUND.set(talent.id, { branch, talent, points, hero })
  })
for (const [hero, steps] of Object.entries(HERO_TREES)) find('hero', steps, hero as HeroKind)
find('army', SHARED.army, null)
find('engineer', SHARED.engineer, null)
find('army', ARMY_STEPS, null)

export const TALENT_IDS = [...FOUND.keys()]
/** `hero` is whose it is, if it isn't everyone's. */
export const talentOf = (id: TalentId): Found => FOUND.get(id)!

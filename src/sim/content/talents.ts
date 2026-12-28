// The three Branches. Each Step is a choice of two Talents, or a single one, and Steps are bought in order.

export const BRANCHES = ['hero', 'army', 'engineer'] as const
export type Branch = (typeof BRANCHES)[number]

export const BRANCH_NAMES: Readonly<Record<Branch, string>> = { hero: 'Hero', army: 'Army', engineer: 'Engineer' }

export type TalentId =
  | 'brawler' | 'sharpshooter' | 'dash' | 'warCry' | 'earthquake' | 'tripleBolt' | 'meteor' | 'rage' | 'warden' | 'hunter' | 'secondWind'
  | 'drill' | 'looters' | 'giants' | 'archers' | 'outriders' | 'shieldbearers' | 'horde' | 'elite' | 'healers' | 'catapults' | 'massTraining' | 'raiders' | 'levies'
  | 'bigCrew' | 'thrifty' | 'underpass' | 'fastWorks' | 'deepMines' | 'strongWalls' | 'frostTowers' | 'salvageCrews' | 'masterBuilder' | 'forwardBase' | 'steelworks'

export type Talent = {
  id: TalentId
  name: string
  about: string
  /** It can't be bought until the phase that builds what it gives. */
  soon?: true
}

export type Step = { points: number; options: readonly Talent[] }

export const TREE: Readonly<Record<Branch, readonly Step[]>> = {
  hero: [
    { points: 1, options: [
      { id: 'brawler', name: 'Brawler', about: '+20% health, and your attacks hit everyone close to the target' },
      { id: 'sharpshooter', name: 'Sharpshooter', about: 'Attack from much further away, and +10% damage' },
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
  army: [
    { points: 1, options: [
      { id: 'drill', name: 'Drill', about: 'Units cost 20% less gold and train 30% faster' },
      { id: 'looters', name: 'Looters', about: 'Your Units earn 50% more gold from fighting' },
    ] },
    { points: 1, options: [
      { id: 'giants', name: 'Giants', about: 'A new Unit. Slow and strong, breaks Towers. Weak to Archers', soon: true },
      { id: 'archers', name: 'Archers', about: 'A new Unit. Beats Giants and Champions from far. Weak to Grunts', soon: true },
    ] },
    { points: 1, options: [
      { id: 'outriders', name: 'Outriders', about: 'A new Unit. Fast riders that hunt Belts, factories and Builders. Weak to Towers', soon: true },
      { id: 'shieldbearers', name: 'Shieldbearers', about: 'A new Unit. Shrugs off arrows. Weak to Giants and crowds', soon: true },
    ] },
    { points: 2, options: [
      { id: 'horde', name: 'Horde', about: '+12 population' },
      { id: 'elite', name: 'Elite', about: '+30% Unit health and damage' },
    ] },
    { points: 2, options: [
      { id: 'healers', name: 'Healers', about: "A new Unit. Heals Units and Champions nearby. Can't fight", soon: true },
      { id: 'catapults', name: 'Catapults', about: 'A new Unit. Shells buildings from beyond Tower range. Weak up close', soon: true },
    ] },
    { points: 3, options: [
      { id: 'massTraining', name: 'Mass training', about: 'Every Barracks trains two at once' },
      { id: 'raiders', name: 'Raiders', about: "Units move 30% faster, and heal when they aren't fighting" },
    ] },
    { points: 2, options: [
      { id: 'levies', name: 'Levies', about: 'Every Barracks trains a free Grunt every 30 seconds, if you have room' },
    ] },
  ],
  engineer: [
    { points: 1, options: [
      { id: 'bigCrew', name: 'Big crew', about: 'Unlocks factory buildings and Storage. You get 3 Builders' },
      { id: 'thrifty', name: 'Thrifty', about: 'Unlocks factory buildings and Storage. 1 Builder, and buildings cost 25% less' },
    ] },
    { points: 1, options: [
      { id: 'underpass', name: 'Underpass', about: 'Unlocks the Underpass, where two lines cross', soon: true },
    ] },
    { points: 1, options: [
      { id: 'fastWorks', name: 'Fast works', about: 'Belts and machines run 60% faster' },
      { id: 'deepMines', name: 'Deep mines', about: 'Gold Mines pay 80% more gold' },
    ] },
    { points: 2, options: [
      { id: 'strongWalls', name: 'Strong walls', about: 'Towers do 60% more damage and shoot further. Towers and Walls have 50% more health' },
      { id: 'frostTowers', name: 'Frost towers', about: 'Tower shots burst wider and slow everyone they hit' },
    ] },
    { points: 1, options: [
      { id: 'salvageCrews', name: 'Salvage crews', about: 'Repairs cost a quarter instead of half, and clearing Wreckage gives back a quarter', soon: true },
    ] },
    { points: 3, options: [
      { id: 'masterBuilder', name: 'Master builder', about: '2 more Builders, buildings 30% cheaper, and they repair themselves' },
      { id: 'forwardBase', name: 'Forward base', about: 'Build Towers, Walls and Barracks anywhere near your Champion' },
    ] },
    { points: 2, options: [
      { id: 'steelworks', name: 'Steelworks', about: 'Unlocks the Steelworks: stone and planks make steel, for level 4 Gear', soon: true },
    ] },
  ],
}

const FOUND = new Map<TalentId, { branch: Branch; step: number; talent: Talent; points: number }>()
for (const branch of BRANCHES)
  TREE[branch].forEach(({ points, options }, step) => {
    for (const talent of options) FOUND.set(talent.id, { branch, step, talent, points })
  })

export const TALENT_IDS = [...FOUND.keys()]
export const talentOf = (id: TalentId) => FOUND.get(id)!

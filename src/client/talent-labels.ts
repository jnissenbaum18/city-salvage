// What each talent says under its picture: a number, a sign or one word. Its tooltip has the rest.

import type { TalentId } from '../sim/content/talents.ts'
import type { Sign } from './talent-icons.ts'

/** `key` is the ability it gives or improves. */
export type Label = { key?: 'Q' | 'W' | 'E' | 'R'; text: string; signs?: readonly Sign[] }

export const NEW = 'NEW'
const ability = (key: 'W' | 'E' | 'R'): Label => ({ key, text: NEW })
const E = ability('E')
const R = ability('R')

/** A number here has to be in what the talent says it does: a scenario checks. */
export const TALENT_LABELS: Readonly<Record<TalentId, Label>> = {
  brawler: { text: '+20%', signs: ['heart'] }, duelist: { text: '+20%', signs: ['faster', 'sword'] }, dash: E, warCry: E, earthquake: { key: 'W', text: 'STUN' }, tripleBolt: { key: 'Q', text: '×3' },
  meteor: R, rage: R, warden: { text: '−15%', signs: ['brokenHeart'] }, hunter: { text: '+30%', signs: ['sword'] }, secondWind: { text: '+1', signs: ['heart'] },

  thickPlate: { text: '+20%', signs: ['heart'] }, heavyMace: { text: 'AREA' }, challenge: E, hurlShield: E, longCharge: { key: 'Q', text: '+60%', signs: ['reach'] }, sharedPlate: { key: 'W', text: '+60%', signs: ['shield'] },
  bastion: R, avalanche: R, spikes: { text: '25%', signs: ['thorn'] }, siegebreaker: { text: '+60%', signs: ['sword'] }, unbroken: { text: '−25%', signs: ['brokenHeart'] },

  longBarrel: { text: 'RANGE' }, heavyRounds: { text: 'SLOW' }, vault: E, quickstep: E, quickReload: { key: 'Q', text: '−40%', signs: ['glass'] }, wideSnare: { key: 'W', text: 'AREA' },
  barrage: R, deadeye: R, bigGame: { text: '+30%', signs: ['sword'] }, headhunter: { text: '+25%', signs: ['sword'] }, spotter: { text: '+40%', signs: ['reach'] },

  gentleHands: { text: '+30%', signs: ['heart'] }, thornStaff: { text: '+35%', signs: ['sword'] }, quicken: E, lifeline: E, deepMire: { key: 'W', text: 'WIDER' }, echo: { key: 'Q', text: '×3' },
  sanctuary: R, secondDawn: R, fieldMedic: { text: '+1.5%', signs: ['heart'] }, swiftRecovery: { text: '−20%', signs: ['glass'] }, selfless: { text: '40%', signs: ['heart'] },

  extraParts: { text: '×3' }, toughCasing: { text: '+50%', signs: ['heart'] }, overclock: E, shockMine: E, widePulse: { key: 'W', text: 'WIDER' }, rapidTurrets: { text: '+40%', signs: ['faster'] },
  mortar: R, magneticStorm: R, foreman: { text: '+30%', signs: ['faster'] }, fieldEngineer: { text: '×3', signs: ['hammer'] }, failSafe: { text: 'BLAST' },

  skyward: ability('W'), patchUp: ability('W'), standFast: E, markTarget: E, volley: R, breakthrough: R,
  drill: { text: '−20%', signs: ['coins'] }, spoils: { text: '+50%', signs: ['coins', 'sword'] }, giants: { text: NEW }, outriders: { text: NEW }, shieldbearers: { text: NEW },
  horde: { text: '+12' }, elite: { text: '+30%', signs: ['heart', 'sword'] }, healers: { text: NEW }, catapults: { text: NEW }, levies: { text: 'FREE' }, trebuchets: { text: NEW },
  massTraining: { text: '×2' }, raiders: { text: '+30%', signs: ['boot'] },

  woodAndStone: { text: NEW }, ironAndWeapons: { text: NEW }, steelAndShells: { text: NEW }, siege: { text: NEW },
  bigCrew: { text: '+3' }, thrifty: { text: '−25%', signs: ['hammer'] }, fastWorks: { text: '+60%', signs: ['faster'] }, deepMines: { text: '+80%', signs: ['coins'] },
  strongWalls: { text: '+60%', signs: ['sword'] }, frostTowers: { text: 'SLOW' }, masterBuilder: { text: '+2' }, forwardBase: { text: 'FORWARD' }, salvageCrews: { text: '−50%', signs: ['wrench'] },
}

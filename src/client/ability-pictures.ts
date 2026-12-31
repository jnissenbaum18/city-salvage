// A picture for every ability a hero or an army can have. A button of Gear has the Gear's.

import type { AbilityKind } from '../sim/content/abilities.ts'
import type { GearAbility } from '../sim/content/gear.ts'
import type { BodyKind } from '../sim/content/kinds.ts'
import type { Look } from './look.ts'
import { picture, sign } from './pieces.ts'
import { bodyPicture, type Sign } from './talent-icons.ts'

type HeroAbility = Exclude<AbilityKind, GearAbility>

export const ABILITY_ICONS: Readonly<Record<HeroAbility, { sign: Sign } | { body: BodyKind }>> = {
  bolt: { sign: 'spark' }, slam: { sign: 'quake' }, dash: { sign: 'dash' }, warCry: { sign: 'shout' }, meteor: { sign: 'meteor' }, rage: { sign: 'flame' },
  charge: { sign: 'reach' }, brace: { sign: 'shields' }, challenge: { sign: 'bang' }, hurlShield: { sign: 'thrown' }, bastion: { sign: 'dome' }, avalanche: { sign: 'burst' },
  piercingShot: { sign: 'reach' }, snare: { sign: 'trap' }, vault: { sign: 'leap' }, quickstep: { sign: 'boot' }, barrage: { sign: 'rain' }, deadeye: { sign: 'aim' },
  mendingBolt: { sign: 'plus' }, mire: { sign: 'drops' }, quicken: { sign: 'faster' }, lifeline: { sign: 'pulse' }, sanctuary: { sign: 'haven' }, secondDawn: { sign: 'sun' },
  rush: { sign: 'boot' }, skyward: { sign: 'shields' }, patchUp: { sign: 'hearts' }, standFast: { sign: 'bricks' }, markTarget: { sign: 'marked' }, volley: { sign: 'rain' }, breakthrough: { sign: 'reach' },
  turret: { body: 'turret' }, repairPulse: { sign: 'wrench' }, overclock: { sign: 'spark' }, shockMine: { sign: 'mine' }, mortar: { body: 'mortar' }, magneticStorm: { sign: 'storm' },
}

export function abilityPicture(ability: AbilityKind, look: Look): HTMLElement {
  const icon = ABILITY_ICONS[ability as HeroAbility]
  return 'sign' in icon ? sign(icon.sign) : picture(bodyPicture(icon.body, look))
}

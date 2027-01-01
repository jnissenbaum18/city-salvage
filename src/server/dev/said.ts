// What someone did with dev mode, in a few words, for the mark everyone in the match sees.

import type { DevAct, Setup } from '../../dev-messages.ts'
import { numberAt } from '../../dev-numbers.ts'
import { GEAR } from '../../sim/content/gear.ts'
import { RELIC_NAMES } from '../../sim/content/relics.ts'
import { bodyOf, kindOf } from '../../sim/content/kinds.ts'
import { nameOf } from '../../sim/systems/finds.ts'

export const SETUP_NAMES: Readonly<Record<Setup, string>> = { armies: 'two armies', base: 'a big base', late: 'a late match' }
const TREATED = { heal: 'healed', hurt: 'hurt', kill: 'killed', remove: 'removed' } as const
const TARGETS = { champion: 'a Champion', crowd: 'a crowd', siege: 'a siege engine' } as const

export function said(act: DevAct): string {
  switch (act.type) {
    case 'add': return act.count > 1 && kindOf(act.kind).shape === 'body' ? `added ${act.count} of: ${kindOf(act.kind).name}` : `added: ${kindOf(act.kind).name}`
    case 'bring': return 'moved a Champion'
    case 'hero': return `changed a hero to ${bodyOf(act.hero).name}`
    case 'gold': return act.more > 0 ? `gave ${act.more} gold` : 'took gold'
    case 'goods': return act.full ? 'filled a Team storage' : 'emptied a Team storage'
    case 'points': return 'gave talent points'
    case 'level': return `set Level ${act.level}`
    case 'teamLevel': return `set Team level ${act.level}`
    case 'talents': return act.all ? 'gave every talent' : 'took back talents'
    case 'swap': return `changed which ${act.slot.toUpperCase()} is used`
    case 'gear': return `gave or took ${GEAR[act.gear].name}`
    case 'dropGear': return 'took items'
    case 'upgrade': return `${act.take ? 'took back' : 'gave'} an upgrade for ${act.kind ? `${bodyOf(act.kind).name}s` : 'every Unit'}`
    case 'relic': return `put down a ${RELIC_NAMES[act.kind]}`
    case 'find': return `put down a find: ${nameOf(act.holds)}`
    case 'bigFind': return 'called the big find'
    case 'coreRelic': return act.has ? 'put a strong Relic into a Core' : 'took the strong Relic out of a Core'
    case 'ready': return 'made abilities ready'
    case 'quick': return `turned waiting for abilities ${act.on ? 'off' : 'on'}`
    case 'free': return `turned free buying ${act.on ? 'on' : 'off'}`
    case 'practice': return act.target ? `put ${TARGETS[act.target]} to practice on` : 'cleared the practice targets'
    case 'clearMeter': return 'started the damage meter'
    case 'picked': return `${TREATED[act.how]} what was picked`
    case 'clear': return `cleared ${act.what === 'units' ? "everyone's Units" : 'the monsters'}`
    case 'attack': return 'sent Units to attack'
    case 'wave': return 'called a wave'
    case 'bigMonster': return 'called the big monster'
    case 'littleBoss': return 'called the little boss'
    case 'sight': return `turned Whole map ${act.all ? 'on' : 'off'}`
    case 'freeze': return `${act.frozen ? 'froze' : 'woke'} computer players`
    case 'speed': return `set the speed to ${act.speed}×`
    case 'setup': return `set up ${SETUP_NAMES[act.setup]}`
    case 'usualNumbers': return 'put every number back'
    case 'numbers': {
      const [first] = act.to
      const known = first && numberAt(first.path)
      if (!known || act.to.length > 1) return `changed ${act.to.length} numbers`
      return first.value === null ? `put back ${known.label}` : `changed ${known.label}`
    }
  }
}

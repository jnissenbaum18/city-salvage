// The rows a clicked thing's details are made of: its numbers, what makes them bigger, what it beats and what beats it, and what it pays.
// Pictures and numbers only, with the words in tooltips. Green is stronger than it began.

import type { TeamId } from '../sim/basics.ts'
import { FORMATION_NAMES, effectsOf } from './formations.ts'
import { againstKind, kindOf, type BodyKind, type BuildingKind, type Kind } from '../sim/content/kinds.ts'
import { talentOf } from '../sim/content/talents.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { Known } from '../sim/shared/known.ts'
import { healBy, shareAgainst } from '../sim/shared/strength.ts'
import { isUnitKind, saysOf, upgradesOf } from '../sim/shared/upgrades.ts'
import type { UnitKind } from '../sim/content/upgrades.ts'
import { bigMonsterBonus, littleBossBonus, worthOf, type Worth } from '../sim/shared/worth.ts'
import type { Seen, View } from '../sim/view.ts'
import { boostsOf, matchupsOf, numbersOf, strongFrom, type Boost, type Change, type Rival } from './details.ts'
import { el, type Child } from './dom.ts'
import { bodyRole, ownerLook, sideLook, type Look } from './look.ts'
import { picture, sign, tile } from './pieces.ts'
import { bodyPicture, buildingPicture, talentPicture, type Sign } from './talent-icons.ts'
import { tipped } from './tips.ts'

export const pictureOf = (kind: Kind, look: Look): HTMLImageElement =>
  picture(bodyRole(kind) === null ? buildingPicture(kind as BuildingKind, look) : bodyPicture(kind as BodyKind, look))

const oneDecimal = (value: number): string => String(Math.round(value * 10) / 10)
const inTiles = (pixels: number, { map }: Known): string => oneDecimal(pixels / map.tile)

const boostName = ({ from }: Boost, { view }: Known, it: Seen): string => {
  switch (from) {
    case 'teamLevel': return `Team level ${view.teamLevels[it.team!]}`
    case 'level': return `Level ${view.players.find((player) => player.id === it.owner)?.level}`
    case 'trophies': return 'Trophies'
    case 'bigMonster': return view.lord ? 'The monster lord' : 'The big monster'
    case 'upgrades': return 'Upgrades'
    default: return talentOf(from).talent.name
  }
}
const changeText = ({ of, times }: Change): string => (Number.isFinite(times) ? `+${Math.round((times - 1) * 100)}% ${of}` : `Its hits ${of}`)

/** What makes it stronger, by what's stronger. */
const reasons = (known: Known, it: Seen, boosts: readonly Boost[], of: Change['of']): Child[] =>
  boosts.flatMap((boost) => boost.changes.filter((change) => change.of === of).map((change) => el('span', 'has', `${changeText(change)}: ${boostName(boost, known, it)}`)))

/** Its health, damage, range and speed. A building that can't shoot has only its health. */
export function numberRow(known: Known, it: Seen): HTMLElement {
  const { view } = known
  const stats = kindOf(it.kind)
  const boosts = boostsOf(strongFrom(view, it))
  const { damage, every, reach, speed, splash } = numbersOf(view, it)
  const chip = (icon: Sign, value: string, name: string, of: readonly Change['of'][], more: () => Child[]): HTMLElement => {
    const better = of.some((part) => boosts.some(({ changes }) => changes.some((change) => change.of === part)))
    return tipped(el('span', `number ${better ? 'has' : ''}`, sign(icon), el('b', '', value)), name, () => [...more(), ...of.flatMap((part) => reasons(known, it, boosts, part))])
  }
  const { attack } = stats
  const heal = stats.shape === 'body' ? stats.heal : undefined
  const healing = healBy(strongFrom(view, it))
  const strong = strongFrom(view, it)
  // a Hero's with Roles counts otherwise against some of them
  const times = attack ? ([['buildings', 'building'], ['champion', strong.role === 'hero' ? 'hero' : 'other'], ['builder', 'other']] as const).map(([what, struck]) =>
    [what, Math.round((what === 'buildings' ? (attack.againstBuildings ?? 1) : againstKind(attack, what)) * shareAgainst(strong, struck, 'attacks') * 100) / 100] as const) : []
  const words = { buildings: 'buildings', champion: 'Champions', builder: 'Builders' } as const
  return el('div', 'numbers',
    chip('heart', it.team === null ? `${it.health}%` : String(it.health), 'Health', ['health'], () => [
      el('span', '', it.team === null ? `${it.health}% left` : `${it.health} of ${it.maxHealth}`),
      it.barrier ? el('span', '', `and a barrier that takes ${it.barrier}`) : null,
    ]),
    attack ? chip('sword', String(Math.round(damage)), 'Damage', ['damage', 'attack speed', 'burst'], () => [
      el('span', '', `${Math.round(damage)} a hit, every ${oneDecimal(every)}s: ${oneDecimal(damage / every)} a second`),
      splash > 0 && el('span', '', `Others within ${inTiles(splash, known)} tiles take part of it`),
      ...times.filter(([, by]) => by !== 1).map(([what, by]) => el('span', '', `×${by} against ${words[what]}`)),
      it.team !== null && it.team !== view.you.team && el('span', '', "Without their Trophies, which you can't see"),
    ]) : null,
    heal ? chip('plus', String(Math.round(healing)), 'Healing', ['healing'], () => [el('span', '', `${Math.round(healing)} every ${heal.cooldown}s, within ${inTiles(heal.reach, known)} tiles`)]) : null,
    attack ? chip('reach', inTiles(reach, known), 'Range', ['range'], () => [el('span', '', `${inTiles(reach, known)} tiles`)]) : null,
    speed > 0 ? chip('boot', inTiles(speed, known), 'Speed', ['speed'], () => [el('span', '', `${inTiles(speed, known)} tiles a second`)]) : null,
  )
}

/** Whatever makes it stronger now, or slower. */
export function boostRow(known: Known, it: Seen): HTMLElement | null {
  const { view } = known
  const look = ownerLook(view, it.team, it.owner)
  const boosts = boostsOf(strongFrom(view, it))
  const icon = ({ from }: Boost): [Element, number | undefined] => {
    switch (from) {
      case 'teamLevel': return [sign('ranks'), view.teamLevels[it.team!]]
      case 'level': return [sign('star'), view.players.find((player) => player.id === it.owner)?.level]
      case 'trophies': return [sign('crown'), view.base.trophies]
      case 'bigMonster': return [sign('paw'), undefined]
      case 'upgrades': return [sign('faster'), it.upgrades]
      default: return [talentPicture(from, look), undefined]
    }
  }
  const small = (picture: Element, count: number | undefined, name: string, more: () => Child[], bad = false): HTMLElement => {
    const made = tile(`boost-tile ${bad ? 'lacks' : ''}`, null, count !== undefined && el('b', 'count', String(count)))
    made.prepend(picture)
    return tipped(made, name, more)
  }
  const tiles = boosts.map((boost) => {
    const [made, count] = icon(boost)
    return small(made, count, boostName(boost, known, it), () => boost.from === 'upgrades' && isUnitKind(it.kind)
      ? upgradesOf(it.kind).slice(0, it.upgrades).map((upgrade) => el('span', 'has', saysOf(it.kind as UnitKind, upgrade)))
      : boost.changes.map((change) => el('span', 'has', changeText(change))))
  })
  const { formed } = it
  if (formed) {
    const { helps, costs } = effectsOf(formed)
    tiles.push(small(sign(formed), undefined, `${FORMATION_NAMES[formed]} formation`, () => [...helps.map((text) => el('span', 'has', text)), ...costs.map((text) => el('span', '', text))]))
  }
  if (it.hasted) tiles.push(small(sign('faster'), undefined, 'Faster for a moment', () => []))
  if (it.slowed) tiles.push(small(sign('slow'), undefined, 'Slowed', () => [], true))
  return tiles.length ? el('div', 'boosts', ...tiles) : null
}

const rivalName = (rival: Rival): string => (rival === 'champions' ? 'Champions' : rival === 'buildings' ? 'Buildings' : `${kindOf(rival).name}s`)
const rivalPicture = (rival: Rival, look: Look): HTMLElement =>
  rival === 'champions' ? sign('crown') : rival === 'buildings' ? pictureOf('house', look) : pictureOf(rival, look)

/** For words, where there's no room for a picture of each. */
export function matchupLines(kind: Kind): Child[] {
  const { good, bad } = matchupsOf(kind)
  return [
    good.length > 0 && el('span', 'has', `Good against ${good.map(rivalName).join(', ')}`),
    bad.length > 0 && el('span', 'short', `Bad against ${bad.map(rivalName).join(', ')}`),
  ]
}

/** What it's good against, in green, and bad against, in red. */
export function matchupRow({ view }: Known, kind: Kind, side: TeamId): HTMLElement | null {
  const { good, bad } = matchupsOf(kind)
  if (!good.length && !bad.length) return null
  const look = side === view.you.team ? sideLook(side === 0 ? 1 : 0) : sideLook(view.you.team)
  const part = (rivals: readonly Rival[], className: string, name: string): HTMLElement | null => rivals.length ? tipped(
    el('span', `rivals ${className}`, sign('rise'), ...rivals.map((rival) => tile('rival', null, rivalPicture(rival, look)))),
    name, () => [el('span', '', rivals.map(rivalName).join(', '))]) : null
  return el('div', 'matchups', part(good, 'good', 'Good against'), part(bad, 'bad', 'Bad against'))
}

/** Gold and XP for killing it. */
function payment({ gold, xp }: Worth, name: string, more: () => Child[]): HTMLElement | null {
  if (gold <= 0 && xp <= 0) return null
  return tipped(el('span', 'pay', el('i', 'coin'), el('b', '', String(Math.round(gold))), sign('star'), el('b', '', String(Math.round(xp)))), name, () => [
    el('span', 'plain', `${Math.round(gold)} gold and ${Math.round(xp)} XP`), ...more(),
  ])
}
const SPLIT = 'Whoever does it keeps half, and the rest is shared by the whole Team'

export function payFor(view: View, kind: Kind, xpTimes = 1): HTMLElement | null {
  const worth = worthOf(kind, xpTimes)
  if (kind === 'littleBoss') return payment(littleBossBonus(), 'Killing it pays each of your Team', () => [
    el('span', '', `And ${Math.round(worth.gold)} gold and ${Math.round(worth.xp)} XP more, split. More damage to buildings for ${TUNING.bigMonster.breaking.seconds}s`),
  ])
  if (kind !== 'bigMonster') return payment(worth, 'Killing it pays', () => [el('span', '', SPLIT)])
  const each = bigMonsterBonus(view.bigMonster.fallen)
  return payment(each, 'Killing it pays each of your Team', () => [
    el('span', '', `And ${Math.round(worth.gold)} gold and ${Math.round(worth.xp)} XP more, split. Goods, and a Trophy with your Champion near`),
    el('span', 'has', `+${Math.round(TUNING.bigMonster.trophy.damage * 100)}% damage for each Trophy, for good`),
  ])
}
export const payForCamp = (worth: Worth): HTMLElement | null => payment(worth, 'Clearing it pays', () => [el('span', '', SPLIT)])

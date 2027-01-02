// The Team's level beside the clock. Pointing at it says what it gives now, and a click opens every level, how far the next one is,
// and what earns it.

import { TUNING } from '../sim/content/tuning.ts'
import type { Known } from '../sim/shared/known.ts'
import { teamLevelsGive } from '../sim/shared/strength.ts'
import { bigMonsterBonus, worthOf } from '../sim/shared/worth.ts'
import type { View } from '../sim/view.ts'
import { createPanel, el, find, type Child } from './dom.ts'
import { itemIcon, meter, picture, sign } from './pieces.ts'
import { sideLook, ownerLook } from './look.ts'
import { createPopover } from './popover.ts'
import { bodyPicture, buildingPicture } from './talent-icons.ts'
import { doing, tipped } from './tips.ts'

/** Each Team level, the XP the Team needs in all, and what it gives on top of the first. */
export function levelRows(teamSize: number): { level: number; xp: number; units: number; damage: number; buildings: number; room: number }[] {
  const { armyHealth, teamDamage, teamBuildingHealth } = TUNING.growth
  return [0, ...TUNING.xp.teamLevels].map((xp, levels) => ({
    level: levels + 1, xp: xp * teamSize,
    units: armyHealth * levels, damage: teamDamage * levels, buildings: teamBuildingHealth * levels, room: TUNING.population.eachTeamLevel * levels,
  }))
}

/** How far it is from this level to the next, 0 to 1. */
export function levelProgress({ base, teamLevels, you }: View, rows: ReturnType<typeof levelRows>): number {
  if (base.nextTeamLevel === null) return 1
  const from = rows[teamLevels[you.team] - 1]!.xp
  return (base.xp - from) / (base.nextTeamLevel - from)
}

const number = (it: number): string => Math.round(it).toLocaleString('en-US')
const share = (it: number): string => (it ? `+${Math.round(it * 100)}%` : '–')

export function createTeamLevel() {
  const box = find('team-level') as HTMLButtonElement
  const panel = find('team-levels')
  const showBox = createPanel(box)
  const showPanel = createPanel(panel)
  const popover = createPopover(box, panel)

  function build({ view, me }: Known): Child[] {
    const { base, teamLevels, you } = view
    const rows = levelRows(view.players.filter((player) => player.team === you.team).length)
    const mine = teamLevels[you.team]
    const look = ownerLook(view, you.team, me.id)
    const cell = (name: string, icon: HTMLElement): HTMLElement => tipped(el('span', 'of', icon), name)
    const earns = (icon: HTMLElement, name: string, xp: string): HTMLElement => el('span', 'earns', icon, el('span', '', name), el('b', '', xp))
    return [
      el('div', 'over', sign('ranks'), el('b', '', `Team level ${mine}`),
        el('span', 'xp', base.nextTeamLevel === null ? 'The highest' : `${number(base.xp)} / ${number(base.nextTeamLevel)} XP`)),
      meter(levelProgress(view, rows), 'going'),
      el('div', 'levels',
        el('span'), cell('Health of Units', sign('heart')), cell('Damage of Units and Towers', sign('sword')),
        cell('Health of buildings', picture(buildingPicture('core', look))), cell('Room for more Units', picture(buildingPicture('house', look))), el('span', 'of', 'XP'),
        ...rows.flatMap(({ level, xp, units, damage, buildings, room }) =>
          [String(level), share(units), share(damage), share(buildings), room ? `+${room}` : '–', number(xp)]
            .map((text) => el('span', level === mine ? 'now' : level < mine ? 'past' : '', text)))),
      el('b', 'how', 'Everyone on your Team earns it'),
      el('div', 'ways',
        earns(itemIcon('planks'), 'Each item a building makes', `${TUNING.xp.eachItem}`),
        earns(el('i', 'coin'), 'A Collector on gold, every 5 seconds'.replace('5', String(TUNING.income.mine.seconds)), `${TUNING.income.mine.xp}`),
        earns(picture(bodyPicture('beast', sideLook(null))), 'A kill, more for bigger ones', `${number(worthOf('grunt').xp)}+`),
        earns(picture(bodyPicture('bigMonster', sideLook(null))), 'The big monster, for each of you', `${number(bigMonsterBonus(view.bigMonster.fallen).xp)}`)),
      el('span', 'other', `The other Team: level ${teamLevels[you.team === 0 ? 1 : 0]}`),
    ]
  }

  return (known: Known): void => {
    const { view } = known
    const { base, teamLevels, you } = view
    const level = teamLevels[you.team]
    showBox([level], () => [sign('ranks'), el('b', '', String(level))])
    tipped(box, `Team level ${level}`, () => [
      el('span', '', base.nextTeamLevel === null ? 'The highest there is' : `${number(base.xp)} of ${number(base.nextTeamLevel)} XP to the next`),
      level > 1 && el('span', 'has', teamLevelsGive(level - 1)),
      doing('Click to see every level'),
    ])
    if (view.result) popover.close()
    if (!panel.hidden) showPanel([level, teamLevels, Math.floor(base.xp), base.nextTeamLevel, view.bigMonster.fallen, view.players.length], () => build(known))
  }
}

// The top edge: your gold and the Team's goods at the left, and the clock with what's coming in the middle.

import { TICKS_PER_SECOND } from '../sim/basics.ts'
import { GOODS, ITEM_NAMES } from '../sim/content/items.ts'
import { buildingOf, makerOf } from '../sim/content/kinds.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { Known } from '../sim/shared/known.ts'
import { leadsUnits, mayDo } from '../sim/shared/roles.ts'
import { whyNotAsk, type Need } from '../sim/shared/requests.ts'
import { teamLevelsGive } from '../sim/shared/strength.ts'
import type { View } from '../sim/view.ts'
import type { Controls } from './controls.ts'
import { createPanel, el, find, type Child } from './dom.ts'
import { ownerLook, sideLook, TEAM_LOOK, type Look } from './look.ts'
import { capital, clockText, itemIcon, picture, recipeRow, sign } from './pieces.ts'
import { isSimple } from './stamps.ts'
import { bodyPicture, buildingPicture } from './talent-icons.ts'
import { doing, problem, tipped } from './tips.ts'
import { waveClock } from './wave-marks.ts'

export function createTopBar(controls: Controls) {
  const showStrip = createPanel(find('strip'))
  const showWave = createPanel(find('wave'))
  const showMonster = createPanel(find('big-monster'))
  const showBoost = createPanel(find('boost'))
  const clock = find('clock')
  const time = find('time')

  function strip({ view, me }: Known): void {
    const { you, base } = view
    const some = TUNING.requests.some
    const mayAsk = (need: Need): boolean => whyNotAsk(view.players, me, need) === null
    const asked = [mayAsk('gold'), mayAsk(GOODS[0])]
    /** Alt-click: some more of it, for nothing in particular. */
    const asks = (made: HTMLElement, need: Need, count: number): HTMLElement => {
      made.onmousedown = (event) => {
        if (event.button !== 0 || !event.altKey) return
        event.preventDefault()
        controls.askFor(need, count, null)
      }
      return made
    }
    showStrip([you.gold, base, you.population, you.populationRoom, asked, isSimple()], () => {
      const look = ownerLook(view, you.team, me.id)
      const amount = (className: string, icon: HTMLElement, value: string, name: string, more: () => Child[]): HTMLElement =>
        tipped(el('span', `amount ${className}`, icon, el('b', '', value)), name, more)
      const crowded = you.population >= you.populationRoom
      return [
        asks(amount('', el('i', 'coin'), String(you.gold), 'Your gold', () => [el('span', '', 'From Gold Mines and kills'), mayAsk('gold') && doing(`Alt-click to ask teammates for ${some.gold}`)]), 'gold', some.gold),
        ...GOODS.map((good) => {
          const have = base[good]
          const maker = makerOf(good)!
          return asks(amount(have >= base.room ? 'full' : have ? '' : 'none', itemIcon(good), String(have), capital(ITEM_NAMES[good]), () => [
            el('span', '', `Team storage: ${have} of ${base.room}`),
            el('span', 'maker', picture(buildingPicture(maker, look)), `Made by a ${buildingOf(maker).name}`),
            recipeRow(maker),
            have >= base.room ? problem('Full: spend some, or build Storage') : mayAsk(good) && doing(`Alt-click to ask teammates for ${some.goods}`),
          ]), good, some.goods)
        }),
        amount(crowded ? 'full' : '', picture(buildingPicture('house', look)), `${you.population}/${you.populationRoom}`, 'Population', () => [
          el('span', '', leadsUnits(me.role) ? 'Your Units, and room for them' : "Your Team's army, and room for it"),
          crowded && problem(mayDo(me.role, 'build') ? 'Full: build a House (H)' : 'Full: your Engineer can build a House'),
        ]),
      ]
    })
  }

  function boost({ base, tick }: View): void {
    const { trophy, buff, breaking } = TUNING.bigMonster
    const times = (1 + trophy.damage * base.trophies) * (base.buffUntil ? buff.times : 1)
    const share = (by: number): string => `+${Math.round((by - 1) * 100)}%`
    const left = base.breakingUntil ? Math.ceil((base.breakingUntil - tick) / TICKS_PER_SECOND) : 0
    showBoost([times, left], () => times <= 1 ? [] : [
      tipped(el('span', 'boost', sign('sword'), el('b', '', share(times))), `${share(times)} damage`, () => [
        el('span', '', 'From Trophies and the big monster'),
        left > 0 && el('span', '', `${share(times * breaking.times)} to buildings, for ${left}s more`),
      ]),
    ])
  }

  return (known: Known): void => {
    const { view } = known
    strip(known)
    const monster: Look = sideLook(null)
    const total = Math.floor(view.tick / TICKS_PER_SECOND)
    const now = clockText(total)
    if (clock.textContent !== now) clock.textContent = now
    const team = view.you.team
    const { teamLevels, base } = view
    time.style.setProperty('--team', TEAM_LOOK[team].color)
    tipped(clock, `You are ${TEAM_LOOK[team].name}`, () => [
      el('span', '', `Team level ${teamLevels[team]}${base.nextTeamLevel === null ? '' : `: ${base.xp} of ${base.nextTeamLevel} XP to the next`}`),
      teamLevels[team] > 1 && el('span', 'has', `${teamLevelsGive(teamLevels[team] - 1)}. Towers hit harder too, and your base is bigger`),
      el('span', '', `The other Team: level ${teamLevels[team === 0 ? 1 : 0]}`),
    ])

    const { left, soon } = waveClock(view)
    const wave = find('wave')
    wave.classList.toggle('soon', soon)
    showWave([left, soon, isSimple()], () => [
      el('span', 'pack', ...[0, 1, 2].map(() => picture(bodyPicture('beast', monster)))), el('b', '', left ? clockText(left) : '!'),
    ])
    tipped(wave, 'Monster wave', () => [
      el('span', '', left ? `Sets out for both bases in ${clockText(left)}` : 'On its way to your base'),
      soon && el('span', '', 'The minimap shows where from'),
    ])

    const { here, backAt } = view.bigMonster
    const due = Math.max(0, Math.ceil((backAt - view.tick) / TICKS_PER_SECOND))
    const big = find('big-monster')
    big.classList.toggle('soon', here)
    showMonster([here || due, isSimple()], () => [picture(bodyPicture('bigMonster', monster)), el('b', '', here ? '!' : clockText(due))])
    tipped(big, 'Big monster', () => [
      el('span', '', here ? 'In the middle now' : `Comes to the middle in ${clockText(due)}`),
      el('span', '', 'Kill it for gold, XP, goods and more damage, to buildings most of all'),
    ])
    boost(view)
  }
}

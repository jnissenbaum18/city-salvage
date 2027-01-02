// The top edge: your gold and the Team's goods at the left, and the clock with what's coming in the middle.

import { TICKS_PER_SECOND } from '../sim/basics.ts'
import { GOODS, ITEM_NAMES } from '../sim/content/items.ts'
import { buildingOf, makerOf } from '../sim/content/kinds.ts'
import { LORD } from '../sim/content/lord.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { Known } from '../sim/shared/known.ts'
import { leadsUnits, mayDo } from '../sim/shared/roles.ts'
import { whyNotAsk, type Need } from '../sim/shared/requests.ts'
import type { View } from '../sim/view.ts'
import { bossClock, bossName } from './boss-marks.ts'
import type { Controls } from './controls.ts'
import { createPanel, el, find, type Child } from './dom.ts'
import { ownerLook, sideLook, TEAM_LOOK, type Look } from './look.ts'
import { capital, clockText, itemIcon, picture, recipeRow, sign } from './pieces.ts'
import { isSimple } from './stamps.ts'
import { bodyPicture, buildingPicture } from './talent-icons.ts'
import { createTeamLevel } from './team-level.ts'
import { doing, problem, tipped } from './tips.ts'
import { waveClock } from './wave-marks.ts'

export function createTopBar(controls: Controls) {
  const showStrip = createPanel(find('strip'))
  const showWave = createPanel(find('wave'))
  const showMonster = createPanel(find('big-monster'))
  const showBoost = createPanel(find('boost'))
  const clock = find('clock')
  const time = find('time')
  const teamLevel = createTeamLevel()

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
        asks(amount('', el('i', 'coin'), String(you.gold), 'Your gold', () => [el('span', '', 'From Collectors on gold veins, and kills'), mayAsk('gold') && doing(`Alt-click to ask teammates for ${some.gold}`)]), 'gold', some.gold),
        ...GOODS.map((good) => {
          const have = base[good]
          const maker = makerOf(good)!
          return asks(amount(have >= base.room ? 'full' : have ? '' : 'none', itemIcon(good), String(have), capital(ITEM_NAMES[good]), () => [
            el('span', '', `Team storage: ${have} of ${base.room}`),
            el('span', 'maker', picture(buildingPicture(maker, look)), `Made by a ${buildingOf(maker).name}`),
            recipeRow(good),
            have >= base.room ? problem('Full: spend some, or build a Mini-Core') : mayAsk(good) && doing(`Alt-click to ask teammates for ${some.goods}`),
          ]), good, some.goods)
        }),
        amount(crowded ? 'full' : '', picture(buildingPicture('house', look)), `${you.population}/${you.populationRoom}`, 'Population', () => [
          el('span', '', leadsUnits(me.role) ? 'Your Units, and room for them' : "Your Team's army, and room for it"),
          crowded && problem(mayDo(me.role, 'build') ? 'Full: build a House (H)' : 'Full: your Engineer can build a House'),
        ]),
      ]
    })
  }

  const share = (by: number): string => `+${Math.round((by - 1) * 100)}%`

  function boost({ base, tick }: View): void {
    const { trophy } = TUNING.bigMonster
    const times = (1 + trophy.damage * base.trophies) * (base.buffUntil ? base.buffTimes : 1)
    const left = base.breakingUntil ? Math.ceil((base.breakingUntil - tick) / TICKS_PER_SECOND) : 0
    showBoost([times, left], () => times <= 1 && !left ? [] : [
      tipped(el('span', 'boost', sign('sword'), el('b', '', share(times > 1 ? times : base.breakingTimes))), `${share(times)} damage`, () => [
        el('span', '', 'From Trophies and the big monster'),
        left > 0 && el('span', '', `${share(times * base.breakingTimes)} to buildings, for ${left}s more`),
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
    time.style.setProperty('--team', TEAM_LOOK[team].color)
    tipped(clock, `You are ${TEAM_LOOK[team].name}`)
    teamLevel(known)

    const { left, soon } = waveClock(view)
    const wave = find('wave')
    wave.classList.toggle('soon', soon)
    const { lord } = view
    const stopped = lord?.over === true
    const found = known.map.lairs.length > 0
    showWave([left, soon, stopped, isSimple()], () => stopped ? [] : [
      el('span', 'pack', ...[0, 1, 2].map(() => picture(bodyPicture('beast', monster)))), el('b', '', left ? clockText(left) : '!'),
    ])
    tipped(wave, 'Monster wave', () => [
      el('span', '', left ? `Sets out for both bases in ${clockText(left)}` : 'On its way to your base'),
      !lord && soon && el('span', '', 'The minimap shows where from'),
      lord && el('span', '', found ? 'It comes out of a Lair' : 'It comes out of a Lair on your side of the river. Find it to see which way they come'),
      lord && el('span', '', `${LORD.minions.count} minions come out every ${LORD.minions.every}s as well, until the monster lord comes`),
    ])

    const { here, left: due, kind } = bossClock(view, known.map)
    const big = find('big-monster')
    big.classList.toggle('soon', here)
    showMonster([kind, here || due, isSimple()], () => [picture(bodyPicture(kind, monster)), el('b', '', here ? '!' : clockText(due))])
    const where = lord ? 'between the rivers' : 'in the middle'
    tipped(big, bossName(view, kind), () => [
      el('span', '', here ? `Here now, ${where}` : `Comes in ${clockText(due)}, ${where}`),
      ...(kind === 'littleBoss' ? [
        el('span', '', `Beat it for some gold and XP, and more damage to buildings for ${TUNING.bigMonster.breaking.seconds}s`),
        el('span', '', `The monster lord comes ${LORD.lord.after / 60} minutes after it falls, or at ${clockText(LORD.lord.latest)}`),
      ] : [
        el('span', '', 'Kill it for gold, XP, goods and more damage, to buildings most of all'),
        lord && el('span', 'has', `${share(LORD.lord.buff.times)} damage for ${LORD.lord.buff.seconds / 60} minutes, ${share(LORD.lord.buff.times * LORD.lord.breaking.times)} to buildings`),
        lord && !stopped && el('span', '', 'From then on no minions or waves set out'),
      ]),
    ])
    boost(view)
  }
}

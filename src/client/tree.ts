// The talent tree: a column for each Branch, and the match runs on behind it.

import { kindOf } from '../sim/content/kinds.ts'
import { BRANCHES, BRANCH_NAMES, stepsOf, type Branch, type TalentId } from '../sim/content/talents.ts'
import { TUNING } from '../sim/content/tuning.ts'
import { GEAR, gearPrice, whyShort, type GearKind } from '../sim/shared/prices.ts'
import { priceText } from './commands.ts'
import type { Known } from '../sim/shared/known.ts'
import { stepsIn, whyNotBuy } from '../sim/shared/talents.ts'
import { button, createPanel, el, type Child } from './dom.ts'
import { BRANCH_COLOR } from './look.ts'

/** 1 and 2 are the Hero's next choice, 3 and 4 the Army's, 5 and 6 the Engineer's. */
export function talentByNumber(known: Known, choice: number): TalentId | null {
  const branch = BRANCHES[Math.floor((choice - 1) / 2)]
  if (!branch) return null
  const step = stepsOf(known.me.hero, branch)[stepsIn(known.me.picks, branch)]
  return step?.options[(choice - 1) % 2]?.id ?? null
}

export function createTree(box: HTMLElement, buy: (id: TalentId) => void, buyGear: (gear: GearKind) => void, close: () => void) {
  const show = createPanel(box)
  /** What's pointed at, kept through rebuilding. */
  let about = ''
  const aboutLine = el('div')
  aboutLine.id = 'talent-about'
  const tell = (target: EventTarget | null): void => {
    const text = target instanceof Element ? target.closest<HTMLElement>('[data-about]')?.dataset['about'] : undefined
    if (text === undefined) return
    about = text
    aboutLine.textContent = about
  }
  box.addEventListener('mouseover', (event) => tell(event.target))
  box.addEventListener('focusin', (event) => tell(event.target))

  function column(known: Known, branch: Branch): HTMLElement {
    const { picks, hero } = known.me
    const steps = stepsOf(hero, branch)
    const done = stepsIn(picks, branch)
    const title = el('h3', '', branch === 'hero' ? `${BRANCH_NAMES.hero}: ${kindOf(hero).name}` : BRANCH_NAMES[branch], el('small', '', ` ${done}/${steps.length}`))
    title.style.color = BRANCH_COLOR[branch]
    const rows: Child[] = steps.map(({ points, options }, step) => {
      const boxes: Child[] = options.map((talent, option) => {
        const mine = picks.includes(talent.id)
        const why = whyNotBuy(hero, picks, known.view.you.points, talent.id)
        const state = mine ? 'got' : step < done ? 'gone' : !why ? 'can' : step === done ? 'next' : 'far'
        const number = step === done ? el('kbd', '', String(BRANCHES.indexOf(branch) * 2 + option + 1)) : null
        const made = button(`talent ${state}`, () => buy(talent.id), el('b', '', mine ? `✓ ${talent.name}` : talent.name), number, el('small', '', talent.about))
        made.dataset['talent'] = talent.id
        made.title = mine ? 'Bought' : (why ?? 'Click to buy')
        made.dataset['about'] = `${talent.name}: ${talent.about}.${!mine && why ? ` ${why}.` : ''}`
        return made
      })
      const cost = el('span', `cost${step < done ? ' got' : ''}`, String(points))
      cost.title = `Costs ${points} point${points > 1 ? 's' : ''}`
      return el('div', 'step', cost, el('div', options.length > 1 ? 'pair' : 'pair one', ...boxes))
    })
    return el('section', 'branch', title, ...rows)
  }

  function gearButtons(known: Known): HTMLElement[] {
    const { view } = known
    const forge = known.buildings.some((it) => it.kind === 'forge' && it.team === view.you.team && it.built)
    const choices = GEAR.map((gear) => {
      const name = gear === 'weapon' ? 'Weapon' : 'Armor'
      const level = view.you.gear[gear]
      const price = gearPrice(gear, level)
      if (!price) return el('span', 'talent got', el('b', '', `${name}: best`))
      const why = level >= TUNING.gear.withoutForge && !forge ? 'Needs a Forge, an Engineer building' : whyShort(view.you.gold, view.base, price)
      const gains = `+${Math.round(TUNING.gear.eachLevel * 100)}% ${gear === 'weapon' ? 'damage' : 'health'}`
      const made = button(`talent ${why ? 'far' : 'can'}`, () => buyGear(gear), el('b', '', `${name} ${level + 1}`))
      made.dataset['about'] = `${name} level ${level + 1}: ${gains}, for ${priceText(price)}.${why ? ` ${why}.` : ''}`
      made.dataset['gear'] = gear
      made.title = made.dataset['about'] ?? ''
      return made
    })
    return choices
  }

  return (known: Known | null, open: boolean): void => {
    box.hidden = !open || !known
    if (!open || !known) {
      about = ''
      return
    }
    aboutLine.textContent = about || "Point at a talent to see what it does. The numbers on the left are points, and a row unlocks the next."
    const { points } = known.view.you
    const { you, base } = known.view
    const forge = known.buildings.some((it) => it.kind === 'forge' && it.built && it.team === you.team)
    show([points, known.me.picks, you.gear, forge, GEAR.map((gear) => {
      const price = gearPrice(gear, you.gear[gear])
      return price && whyShort(you.gold, base, price)
    })], () => [
      el(
        'header', '',
        el('h2', '', `${points} point${points === 1 ? '' : 's'} to spend`),
        ...gearButtons(known),
        button('', close, 'Close ', el('kbd', '', 'Tab')),
      ),
      aboutLine,
      el('div', 'branches', ...BRANCHES.map((branch) => column(known, branch))),
    ])
  }
}

// The talent tree: a column for each Branch, and the match runs on behind it.

import { BRANCHES, BRANCH_NAMES, TREE, type Branch, type TalentId } from '../sim/content/talents.ts'
import type { Known } from '../sim/shared/known.ts'
import { stepsIn, whyNotBuy } from '../sim/shared/talents.ts'
import { button, createPanel, el, type Child } from './dom.ts'
import { BRANCH_COLOR } from './look.ts'

/** 1 and 2 are the Hero's next choice, 3 and 4 the Army's, 5 and 6 the Engineer's. */
export function talentByNumber(known: Known, choice: number): TalentId | null {
  const branch = BRANCHES[Math.floor((choice - 1) / 2)]
  if (!branch) return null
  const step = TREE[branch][stepsIn(known.me.picks, branch)]
  return step?.options[(choice - 1) % 2]?.id ?? null
}

export function createTree(box: HTMLElement, buy: (id: TalentId) => void, close: () => void) {
  const show = createPanel(box)

  function column(known: Known, branch: Branch): HTMLElement {
    const { picks } = known.me
    const done = stepsIn(picks, branch)
    const title = el('h3', '', BRANCH_NAMES[branch], el('small', '', ` ${done}/${TREE[branch].length}`))
    title.style.color = BRANCH_COLOR[branch]
    const rows: Child[] = TREE[branch].map(({ points, options }, step) => {
      const boxes: Child[] = options.map((talent, option) => {
        const mine = picks.includes(talent.id)
        const why = whyNotBuy(picks, known.view.you.points, talent.id)
        const state = mine ? 'got' : step < done ? 'gone' : !why ? 'can' : step === done && !talent.soon ? 'next' : 'far'
        const number = step === done && !talent.soon ? el('kbd', '', String(BRANCHES.indexOf(branch) * 2 + option + 1)) : null
        const made = button(`talent ${state}`, () => buy(talent.id), el('b', '', mine ? `✓ ${talent.name}` : talent.name), number, el('small', '', talent.about))
        made.dataset['talent'] = talent.id
        made.title = mine ? 'Bought' : (why ?? 'Click to buy')
        return made
      })
      const cost = el('span', `cost${step < done ? ' got' : ''}`, `${points} point${points > 1 ? 's' : ''}`)
      return el('div', 'step', cost, el('div', options.length > 1 ? 'pair' : 'pair one', ...boxes))
    })
    return el('section', 'branch', title, ...rows)
  }

  return (known: Known | null, open: boolean): void => {
    box.hidden = !open || !known
    if (!open || !known) return
    const { points } = known.view.you
    show([points, known.me.picks], () => [
      el(
        'header', '',
        el('h2', '', `${points} point${points === 1 ? '' : 's'} to spend`),
        el('span', 'note', 'Buy a row to unlock the next. The match keeps running.'),
        button('', close, 'Close ', el('kbd', '', 'Tab')),
      ),
      el('div', 'branches', ...BRANCHES.map((branch) => column(known, branch))),
    ])
  }
}

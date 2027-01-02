// The talent tree: a choice in each row, with your way through it lit. The match runs on behind it.

import { kindOf } from '../sim/content/kinds.ts'
import { inWordsOf } from '../sim/shared/roles.ts'
import { BRANCH_NAMES, stepsOf, type Branch, type TalentId } from '../sim/content/talents.ts'
import type { Known } from '../sim/shared/known.ts'
import { mayHaveBoth, nextStep, stepsIn, whyNotBuy, type Picks } from '../sim/shared/talents.ts'
import { button, createPanel, el } from './dom.ts'
import { ownerLook, type Look } from './look.ts'
import { panelsFor, roleOf } from './panels.ts'
import { isSimple } from './stamps.ts'
import { signOf, svg, talentPicture, type Sign } from './talent-icons.ts'
import { NEW, TALENT_LABELS } from './talent-labels.ts'
import { lineOf, placesOf, TILE, TREE_WIDTH, treeHeight, type Lit, type Point } from './tree-shape.ts'

export type TalentState = 'got' | 'gone' | 'can' | 'next' | 'far'

/** `gone` is what you gave up for the other one, `next` is only short of points, and `far` is further up. `both` is whether you may have the other one too. */
export function stateOf(picks: Picks, id: TalentId, step: number, done: number, why: string | null, both = false): TalentState {
  if (picks.includes(id)) return 'got'
  if (step < done && !both) return 'gone'
  if (!why) return 'can'
  return step <= done ? 'next' : 'far'
}

/** 1, 2 and 3 are the next choice on the tree you're looking at. */
export function talentByNumber(known: Known, branch: Branch, choice: number): TalentId | null {
  return stepsOf(known.me.hero, branch, known.me.role)[nextStep(known.me.hero, known.me.picks, branch, known.me.role)]?.options[choice - 1]?.id ?? null
}

export const BRANCH_SIGN: Record<Branch, Sign> = { hero: 'sword', army: 'crowd', engineer: 'gear' }
const counted = (points: number): string => `${points} point${points === 1 ? '' : 's'}`

function labelOf(id: TalentId): HTMLElement {
  const { key, text, signs = [] } = TALENT_LABELS[id]
  const made = el('span', `label${text === NEW ? ' new' : ''}`, key ? el('u', '', key) : null, el('b', '', text))
  made.append(...signs.map(signOf))
  return made
}

function place(made: HTMLElement, { x, y }: Point, height: number): HTMLElement {
  made.style.left = `${(x / TREE_WIDTH) * 100}%`
  made.style.top = `${(y / height) * 100}%`
  return made
}

export function createTree(box: HTMLElement, buy: (id: TalentId) => void, close: () => void) {
  const show = createPanel(box)
  let shown: Branch | null = null

  /** The one being looked at. It opens on the one you've put the most into. */
  function branchOf(known: Known): Branch {
    const may = panelsFor(roleOf(known.view))
    if (shown === null || !may.includes(shown)) {
      const { picks } = known.me
      shown = may.reduce((best, branch) => (stepsIn(picks, branch) > stepsIn(picks, best) ? branch : best))
    }
    return shown
  }

  function tree(known: Known, branch: Branch, look: Look): HTMLElement {
    const { picks, hero } = known.me
    const { points } = known.view.you
    const steps = stepsOf(hero, branch, known.me.role)
    const done = nextStep(hero, picks, branch, known.me.role)
    const height = treeHeight(steps.length)
    const places = placesOf(steps.map(({ options }) => options.length))
    const lines: Record<Lit, SVGElement[]> = { dark: [], open: [], path: [] }
    const rows: HTMLElement[] = []

    steps.forEach((it, step) => {
      const { points: price, options } = it
      const both = mayHaveBoth(hero, it, known.me.role)
      const left = step >= done || (both && options.some(({ id }) => !picks.includes(id)))
      const row = el('div', 'row')
      options.forEach((talent, option) => {
        const at = places[step]![option]!
        const why = whyNotBuy(hero, picks, points, talent.id, known.me.role)
        const state = stateOf(picks, talent.id, step, done, why, both)
        steps[step - 1]?.options.forEach((before, i) => {
          const from = places[step - 1]![i]!
          const lit = lineOf(picks.includes(before.id), state === 'got', step === done)
          lines[lit].push(svg('line', { x1: String(from.x), y1: String(from.y), x2: String(at.x), y2: String(at.y), class: lit }))
        })

        const note = state === 'got' ? null : el('em', '', state === 'gone' ? 'You chose the other one' : state === 'far' ? 'Choose from the row above first' : state === 'next' ? `Needs ${counted(price)}` : counted(price))
        // three tips: the middle one's goes under the right one's
        const three = options.length === 3 ? (option === 1 ? ' under' : option === 2 ? ' over' : '') : ''
        const side = (at.x === TREE_WIDTH / 2 ? ' middle' : at.x < TREE_WIDTH / 2 ? ' left' : '') + three
        const made = button(`talent ${state}${side}`, () => buy(talent.id))
        made.append(talentPicture(talent.id, look), labelOf(talent.id), el('span', `tip${side}${step < 2 ? ' high' : ''}`, el('b', '', talent.name), el('span', '', inWordsOf(known.me.role, talent.about)), note))
        if (step === done) made.append(el('kbd', '', String(option + 1)))
        made.dataset['talent'] = talent.id
        made.setAttribute('aria-label', `${talent.name}: ${inWordsOf(known.me.role, talent.about)}. ${note?.textContent ?? 'Bought'}`)
        row.append(place(made, at, height))
      })
      const [first, second] = places[step]!
      // beside a single one, and between the first two of more
      const priceAt = { x: second ? (first!.x + second.x) / 2 : TREE_WIDTH / 2 + TILE, y: first!.y }
      if (left) row.append(place(el('i', `price${step <= done && points >= price ? ' can' : ''}`, el('span', '', String(price))), priceAt, height))
      rows.push(row)
    })

    const made = el('div', steps.length > 8 ? 'tree deep' : 'tree')
    made.style.setProperty('--shape', String(TREE_WIDTH / height))
    made.style.setProperty('--tile', `${(TILE / TREE_WIDTH) * 100}cqw`)
    // the lit ones last, so that no dark one crosses them
    made.append(svg('svg', { viewBox: `0 0 ${TREE_WIDTH} ${height}`, 'aria-hidden': 'true' }, ...lines.dark, ...lines.open, ...lines.path), ...rows)
    return made
  }

  function pointsLeft({ view }: Known): HTMLElement {
    const { points } = view.you
    const made = el('b', `points${points ? ' some' : ''}`, el('span', '', String(points)))
    made.title = `${counted(points)} to spend. Each Level gives one`
    return made
  }

  function tabs(known: Known, now: Branch): HTMLElement | null {
    const may = panelsFor(roleOf(known.view))
    if (may.length < 2) return null
    return el('nav', '', ...may.map((branch) => {
      const name = branch === 'hero' ? `${BRANCH_NAMES.hero}: ${kindOf(known.me.hero).name}` : BRANCH_NAMES[branch]
      const made = button(branch === now ? 'on' : '', () => {
        shown = branch
        draw(known)
      })
      made.append(signOf(BRANCH_SIGN[branch]), el('span', 'tip', el('b', '', name)))
      made.setAttribute('aria-label', name)
      made.setAttribute('aria-pressed', String(branch === now))
      return made
    }))
  }

  function draw(known: Known): void {
    const branch = branchOf(known)
    const { you } = known.view
    const look = ownerLook(known.view, you.team, known.me.id)
    const focused = box.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset['talent'] : undefined
    show([branch, you.points, known.me.picks, known.me.hero, look, isSimple()], () => {
      const shut = button('close', close, '✕')
      shut.title = 'Close (Tab)'
      shut.setAttribute('aria-label', 'Close')
      return [pointsLeft(known), tabs(known, branch), shut, tree(known, branch, look)]
    })
    // someone using the keyboard stays where they were
    if (focused && !box.contains(document.activeElement)) box.querySelector<HTMLElement>(`[data-talent="${focused}"]`)?.focus()
  }

  return {
    show(known: Known | null, open: boolean): void {
      box.hidden = !open || !known
      if (open && known) draw(known)
    },
    /** Buys with a number, from the tree you're looking at. */
    buy(known: Known, choice: number): void {
      const talent = talentByNumber(known, branchOf(known), choice)
      if (talent) buy(talent)
    },
    /** A new match opens on its own best tree. */
    reset(): void { shown = null },
  }
}

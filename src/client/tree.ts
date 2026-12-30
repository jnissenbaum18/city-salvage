// The talent tree: a choice in each row, with your way through it lit. The match runs on behind it.

import { kindOf } from '../sim/content/kinds.ts'
import { BRANCHES, BRANCH_NAMES, stepsOf, type Branch, type TalentId } from '../sim/content/talents.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { Known } from '../sim/shared/known.ts'
import { GEAR, gearPrice, whyShort, type GearKind } from '../sim/shared/prices.ts'
import { stepsIn, whyNotBuy, type Picks } from '../sim/shared/talents.ts'
import { priceText } from './commands.ts'
import { button, createPanel, el } from './dom.ts'
import { itemPicture } from './item-shapes.ts'
import { ownerLook, type Look } from './look.ts'
import { isSimple } from './stamps.ts'
import { signOf, svg, talentPicture, type Sign } from './talent-icons.ts'
import { NEW, TALENT_LABELS } from './talent-labels.ts'
import { lineOf, placesOf, TILE, TREE_WIDTH, treeHeight, type Lit, type Point } from './tree-shape.ts'

/** The trees a Player may look at: their own Role's, or all three in a match without Roles. */
export const treesFor = (role: Branch | null): readonly Branch[] => (role ? [role] : BRANCHES)

export type TalentState = 'got' | 'gone' | 'can' | 'next' | 'far'

/** `gone` is what you gave up for the other one, `next` is only short of points, and `far` is further up. */
export function stateOf(picks: Picks, id: TalentId, step: number, done: number, why: string | null): TalentState {
  if (picks.includes(id)) return 'got'
  if (step < done) return 'gone'
  if (!why) return 'can'
  return step === done ? 'next' : 'far'
}

/** 1 and 2 are the next choice on the tree you're looking at. */
export function talentByNumber(known: Known, branch: Branch, choice: number): TalentId | null {
  return stepsOf(known.me.hero, branch)[stepsIn(known.me.picks, branch)]?.options[choice - 1]?.id ?? null
}

const BRANCH_SIGN: Record<Branch, Sign> = { hero: 'sword', army: 'crowd', engineer: 'gear' }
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

export function createTree(box: HTMLElement, buy: (id: TalentId) => void, buyGear: (gear: GearKind) => void, close: () => void) {
  const show = createPanel(box)
  let shown: Branch | null = null

  /** The one being looked at. It opens on the one you've put the most into. */
  function branchOf(known: Known): Branch {
    const may = treesFor(null)
    if (shown === null || !may.includes(shown)) {
      const { picks } = known.me
      shown = may.reduce((best, branch) => (stepsIn(picks, branch) > stepsIn(picks, best) ? branch : best))
    }
    return shown
  }

  function tree(known: Known, branch: Branch, look: Look): HTMLElement {
    const { picks, hero } = known.me
    const { points } = known.view.you
    const steps = stepsOf(hero, branch)
    const done = stepsIn(picks, branch)
    const height = treeHeight(steps.length)
    const places = placesOf(steps.map(({ options }) => options.length))
    const lines: Record<Lit, SVGElement[]> = { dark: [], open: [], path: [] }
    const rows: HTMLElement[] = []

    steps.forEach(({ points: price, options }, step) => {
      const row = el('div', 'row')
      options.forEach((talent, option) => {
        const at = places[step]![option]!
        const why = whyNotBuy(hero, picks, points, talent.id)
        const state = stateOf(picks, talent.id, step, done, why)
        steps[step - 1]?.options.forEach((before, i) => {
          const from = places[step - 1]![i]!
          const lit = lineOf(picks.includes(before.id), state === 'got', step === done)
          lines[lit].push(svg('line', { x1: String(from.x), y1: String(from.y), x2: String(at.x), y2: String(at.y), class: lit }))
        })

        const note = state === 'got' ? null : el('em', '', state === 'gone' ? 'You chose the other one' : state === 'far' ? 'Choose from the row above first' : state === 'next' ? `Needs ${counted(price)}` : counted(price))
        const side = options.length === 1 ? ' middle' : at.x < TREE_WIDTH / 2 ? ' left' : ''
        const made = button(`talent ${state}`, () => buy(talent.id))
        made.append(talentPicture(talent.id, look), labelOf(talent.id), el('span', `tip${side}${step < 2 ? ' high' : ''}`, el('b', '', talent.name), el('span', '', talent.about), note))
        if (step === done) made.append(el('kbd', '', String(option + 1)))
        made.dataset['talent'] = talent.id
        made.setAttribute('aria-label', `${talent.name}: ${talent.about}. ${note?.textContent ?? 'Bought'}`)
        row.append(place(made, at, height))
      })
      const middle = places[step]![0]!
      if (step >= done) row.append(place(el('i', `price${step === done && points >= price ? ' can' : ''}`, el('span', '', String(price))), { x: TREE_WIDTH / 2 + (options.length === 1 ? TILE : 0), y: middle.y }, height))
      rows.push(row)
    })

    const made = el('div', 'tree')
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
    const may = treesFor(null)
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

  const hasForge = ({ buildings, view }: Known): boolean => buildings.some((it) => it.kind === 'forge' && it.team === view.you.team && it.built)

  /** Your Champion's sword and armor, until the Hero's shop sells them. */
  function gear(known: Known): HTMLElement {
    const { you, base } = known.view
    return el('div', 'gear', ...GEAR.map((kind) => {
      const name = kind === 'weapon' ? 'Weapon' : 'Armor'
      const level = you.gear[kind]
      const price = gearPrice(kind, level)
      const why = !price ? null : level >= TUNING.gear.withoutForge && !hasForge(known) ? 'Needs a Forge, an Engineer building' : whyShort(you.gold, base, price)
      const gains = `+${Math.round(TUNING.gear.eachLevel * 100)}% ${kind === 'weapon' ? 'damage' : 'health'}`
      const made = button(!price ? 'got' : why ? 'far' : 'can', () => { if (price) buyGear(kind) })
      const picture = el('img')
      picture.alt = ''
      picture.src = itemPicture(kind === 'weapon' ? 'weapons' : 'plates')
      const about = price ? [el('b', '', `${name} ${level + 1}`), el('span', '', `${gains}. ${priceText(price)}`), why ? el('em', '', why) : null] : [el('b', '', `${name} ${level}`), el('span', '', 'The best there is')]
      made.append(picture, el('i', '', String(level)), el('span', 'tip', ...about))
      made.dataset['gear'] = kind
      made.setAttribute('aria-label', price ? `${name} ${level + 1}: ${gains}, for ${priceText(price)}. ${why ?? ''}` : `${name} ${level}, the best`)
      return made
    }))
  }

  function draw(known: Known): void {
    const branch = branchOf(known)
    const { you, base } = known.view
    const look = ownerLook(known.view, you.team, known.me.id)
    const focused = box.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset['talent'] : undefined
    show([branch, you.points, known.me.picks, known.me.hero, look, isSimple(), you.gear, hasForge(known), GEAR.map((kind) => {
      const price = gearPrice(kind, you.gear[kind])
      return price && whyShort(you.gold, base, price)
    })], () => {
      const shut = button('close', close, '✕')
      shut.title = 'Close (Tab)'
      shut.setAttribute('aria-label', 'Close')
      return [pointsLeft(known), tabs(known, branch), shut, tree(known, branch, look), branch === 'hero' ? gear(known) : null]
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

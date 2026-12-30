// Both Teams, behind the Teams button.

import { TICKS_PER_SECOND } from '../sim/basics.ts'
import { kindOf } from '../sim/content/kinds.ts'
import { BRANCHES, BRANCH_NAMES, talentOf, type Branch } from '../sim/content/talents.ts'
import type { Known } from '../sim/shared/known.ts'
import { stepsIn } from '../sim/shared/talents.ts'
import type { Order } from '../sim/orders.ts'
import type { PublicPlayer } from '../sim/view.ts'
import { button, createPanel, el, type Child } from './dom.ts'
import { BRANCH_COLOR, ownerLook } from './look.ts'
import { carriedRow } from './relic-pictures.ts'
import { tipped } from './tips.ts'

const GIFT = 50

function mainBranch(player: PublicPlayer): Branch | null {
  let best: Branch | null = null
  let most = 0
  for (const branch of BRANCHES) {
    const steps = stepsIn(player.picks, branch)
    if (steps > most) {
      best = branch
      most = steps
    }
  }
  return best
}

/** What beats what they're mostly doing. */
function counter(players: readonly PublicPlayer[]): string | null {
  const picks = players.flatMap((player) => player.picks)
  if (picks.length <= players.length) return null
  const top = BRANCHES.reduce((best, branch) => (stepsIn(picks, branch) > stepsIn(picks, best) ? branch : best))
  if (top === 'hero') return "A strong Champion: don't fight it alone"
  if (top === 'engineer') return 'Towers and gold: break them early'
  if (picks.includes('giants')) return 'Giants break Towers. Archers beat them'
  if (picks.includes('archers')) return 'Archers hurt Champions and Giants. Grunts beat them'
  return 'Many Grunts: use Towers, Slam and Brawler'
}

export function createSides(foesBox: HTMLElement, matesBox: HTMLElement, dotsBox: HTMLElement, send: (order: Order) => void) {
  const showFoes = createPanel(foesBox)
  const showMates = createPanel(matesBox)
  const showDots = createPanel(dotsBox)

  function row(known: Known, player: PublicPlayer, more: Child = null): HTMLElement {
    const { view } = known
    const swatch = el('i', 'swatch')
    swatch.style.background = ownerLook(view, player.team, player.id).color
    const top = mainBranch(player)
    const branch = top ? el('em', '', `${BRANCH_NAMES[top]} ${stepsIn(player.picks, top)}`) : null
    if (branch && top) branch.style.color = BRANCH_COLOR[top]
    const back = player.respawnAt === null ? null : Math.max(0, Math.ceil((player.respawnAt - view.tick) / TICKS_PER_SECOND))
    const made = el('div', 'who', swatch, el('b', '', player.name), el('small', '', kindOf(player.hero).name), branch, el('small', '', back === null ? `level ${player.level}` : `back in ${back}s`), more)
    return tipped(made, player.name, () => [el('span', '', player.picks.map((id) => talentOf(id).talent.name).join(', ') || 'No talents yet')])
  }

  const show = (known: Known): void => {
    const { view } = known
    const seconds = Math.floor(view.tick / TICKS_PER_SECOND)
    const foes = view.players.filter((player) => player.team !== view.you.team)
    const level = view.teamLevels[view.you.team === 0 ? 1 : 0]
    const downs = foes.map((player) => (player.respawnAt === null ? 0 : seconds))
    showFoes([foes, level, downs], () => {
      const tip = counter(foes)
      return [el('h4', '', `Other Team, level ${level}`), ...foes.map((player) => row(known, player)), tip ? el('p', '', el('b', '', 'To beat them: '), tip) : null]
    })

    const mates = view.players.filter((player) => player.team === view.you.team && player.id !== view.you.player)
    matesBox.hidden = mates.length === 0
    const canGive = view.you.gold >= GIFT
    showMates([mates, canGive, mates.map((player) => (player.respawnAt === null ? 0 : seconds))], () => [
      el('h4', '', 'Your teammates'),
      ...mates.flatMap((player) => [
        row(known, player, tipped(button(canGive ? 'give' : 'give off', () => send({ type: 'gift', player: player.id, gold: GIFT }), '+', el('i', 'coin'), String(GIFT)), `Give ${GIFT} gold`)),
        carriedRow(player),
      ]),
    ])

    const everyone = [...mates, known.me]
    showDots([everyone.map((p) => [p.id, p.respawnAt !== null]), downs.map(Boolean), foes.map((p) => p.id)], () =>
      [...everyone, ...foes].map((player, i) => {
        const made = el('i', `dot${player.respawnAt === null ? '' : ' down'}${i === everyone.length ? ' apart' : ''}`)
        made.style.background = ownerLook(view, player.team, player.id).color
        return made
      }))
  }
  return show
}

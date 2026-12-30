// Both Teams behind the Teams button, and the one next thing to do.

import { TICKS_PER_SECOND, distance } from '../sim/basics.ts'
import { countOf } from '../sim/content/items.ts'
import { kindOf } from '../sim/content/kinds.ts'
import { BRANCHES, BRANCH_NAMES, talentOf, type Branch } from '../sim/content/talents.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { Known } from '../sim/shared/known.ts'
import { stepsIn } from '../sim/shared/talents.ts'
import type { Order } from '../sim/orders.ts'
import type { PublicPlayer } from '../sim/view.ts'
import { button, createPanel, el, type Child } from './dom.ts'
import { BRANCH_COLOR, ownerLook } from './look.ts'
import { carriedRow } from './relic-pictures.ts'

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

export function createSides(foesBox: HTMLElement, matesBox: HTMLElement, todoBox: HTMLElement, dotsBox: HTMLElement, send: (order: Order) => void) {
  const showFoes = createPanel(foesBox)
  const showMates = createPanel(matesBox)
  const showTodo = createPanel(todoBox)
  const showDots = createPanel(dotsBox)
  let expanded = false
  let lastKnown: Known | null = null

  function row(known: Known, player: PublicPlayer, more: Child = null): HTMLElement {
    const { view } = known
    const swatch = el('i', 'swatch')
    swatch.style.background = ownerLook(view, player.team, player.id).color
    const top = mainBranch(player)
    const branch = top ? el('em', '', `${BRANCH_NAMES[top]} ${stepsIn(player.picks, top)}`) : null
    if (branch && top) branch.style.color = BRANCH_COLOR[top]
    const back = player.respawnAt === null ? null : Math.max(0, Math.ceil((player.respawnAt - view.tick) / TICKS_PER_SECOND))
    const made = el('div', 'who', swatch, el('b', '', player.name), el('small', '', kindOf(player.hero).name), branch, el('small', '', back === null ? `level ${player.level}` : `back in ${back}s`), more)
    made.title = player.picks.map((id) => talentOf(id).talent.name).join(', ') || 'No talents yet'
    return made
  }

  const show = (known: Known): void => {
    lastKnown = known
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
        row(known, player, button(canGive ? 'give' : 'give off', () => send({ type: 'gift', player: player.id, gold: GIFT }), `Give ${GIFT}`)),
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

    const next = whatNext(known, seconds)
    todoBox.hidden = next.length === 0
    const shown = expanded ? next : next.slice(0, 1)
    showTodo([shown, expanded], () =>
      shown.map(({ what, how, bad }) => {
        const made = button(bad ? 'bad' : '', () => {
          expanded = !expanded
          if (lastKnown) show(lastKnown)
        }, what, expanded ? el('small', '', how) : null)
        made.title = expanded ? 'Show less' : how
        return made
      }))
  }
  return show
}

type Tip = { what: string; how: string; bad?: boolean }

/** One to three things, in the order they matter. */
function whatNext(known: Known, seconds: number): Tip[] {
  const { view, me, buildings, champion } = known
  const { you, base } = view
  const tips: Tip[] = []
  const ours = buildings.filter((it) => it.team === you.team)
  const has = (kind: string): boolean => ours.some((it) => it.kind === kind)
  const myBarracks = ours.some((it) => it.kind === 'barracks' && it.owner === you.player)
  const core = ours.find((it) => it.kind === 'core')
  const raiders = core ? view.entities.filter((e) => e.team !== null && e.team !== you.team && kindOf(e.kind).shape === 'body' && distance(e, core) < 620).length : 0
  const army = view.entities.filter((e) => {
    const stats = kindOf(e.kind)
    return e.owner === you.player && stats.shape === 'body' && stats.role === 'army'
  }).length

  if (raiders) tips.push({ what: 'Enemies at your base', how: `${raiders} near your Core`, bad: true })
  if (countOf(you.inventory) >= TUNING.inventory.holds)
    tips.push({ what: 'Your inventory is full', how: 'Right-click your Core, a Storage or a machine that uses what you carry', bad: true })
  if (champion && champion.health < champion.maxHealth * 0.35) tips.push({ what: 'Your Champion is hurt', how: 'It heals quickly beside your Core', bad: true })
  if (you.points > 0 && me.picks.length === 0) tips.push({ what: 'Choose your first talent', how: 'Press Tab. Engineer unlocks factories, Army and Hero help you fight' })

  if (!has('goldMine')) tips.push({ what: 'Build a Gold Mine', how: 'Press G and click a gold vein near your Core' })
  else if (army < 3 && seconds < 400) tips.push({ what: 'Train Grunts at your Core', how: 'Press Z. It trains one of each kind at a time' })
  else if (!myBarracks) tips.push({ what: 'Build a Barracks', how: 'Press K. It trains more Units, beside what your Core does' })
  else if (army < 5 && seconds < 400) tips.push({ what: 'Train Grunts', how: 'Press Z a few times. Shift+Z trains five' })
  else if (you.points > 0 && seconds > 60) tips.push({ what: 'You have a point to spend', how: 'Press Tab' })

  if (stepsIn(me.picks, 'engineer') > 0) {
    if (!has('quarry') && !has('lumberCamp')) tips.push({ what: 'Start a factory line', how: 'U: a Quarry on rock. N: a Masonry close by' })
    else if (!has('belt')) tips.push({ what: 'Connect it with Belts', how: 'Press C and drag from the Quarry to the Masonry, then from there to your Core' })
    else if (!has('lumberCamp') && seconds < 600) tips.push({ what: 'Add planks', how: 'M: a Lumber Camp beside a forest. J: a Sawmill' })
    else if (!has('smelter')) tips.push({ what: 'Start on iron', how: 'D opens the Factory menu: an Iron Mine and a Coal Pit, both into a Smelter' })
    else if (!has('weaponsmith') && !has('gearworks') && !has('shellworks') && !has('steelworks'))
      tips.push({ what: 'Make something of your iron', how: 'A Weaponsmith for the army, a Shellworks for Cannon Towers, or a Gearworks. Split your coal to it too' })
  }
  if (you.population >= you.populationRoom - 1) tips.push({ what: "You're out of room", how: 'H: a House adds 4 population' })
  if (base.stone >= base.room || base.planks >= base.room) tips.push({ what: 'Storage is full', how: 'Spend stone and planks, or build Storage' })
  return tips.slice(0, 3)
}

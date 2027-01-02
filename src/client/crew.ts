// Right above the minimap: who's on your side, your Builders, and what needs you now.

import { distance, TICKS_PER_SECOND, type Point } from '../sim/basics.ts'
import { bodyOf, kindOf } from '../sim/content/kinds.ts'
import { BRANCHES, BRANCH_NAMES } from '../sim/content/talents.ts'
import type { Known } from '../sim/shared/known.ts'
import { hasChampion } from '../sim/shared/roles.ts'
import { stepsIn } from '../sim/shared/talents.ts'
import type { PublicPlayer } from '../sim/view.ts'
import type { Controls } from './controls.ts'
import { createPanel, el, find, type Child } from './dom.ts'
import { bodyRole, ownerLook } from './look.ts'
import { buildersNumber, playsAs } from './panels.ts'
import { nextSteps, type Step } from './next-steps.ts'
import { keyOf, meter, picture, sign, tile } from './pieces.ts'
import { carriedRow } from './gear-pictures.ts'
import type { Selection } from './selection.ts'
import { isSimple } from './stamps.ts'
import { bodyPicture, buildingPicture } from './talent-icons.ts'
import { doing, problem, tipped } from './tips.ts'

/** This near your Core, an enemy is at your base. */
const AT_BASE = 620

type Uses = { controls: Controls; selection: Selection; changed(): void; look(at: Point): void; teams(): void; hints(): boolean }

export function createCrew({ controls, selection, changed, look, teams, hints }: Uses) {
  const show = createPanel(find('crew'))
  const then = (act: () => void) => (): void => {
    act()
    changed()
  }

  /** A Champion of your Team's: how hurt it is, or how long until it's back. */
  function champion(known: Known, player: PublicPlayer, act: () => void, key: string | null, more: () => Child[]): HTMLElement {
    const { view } = known
    const body = view.entities.find((it) => it.owner === player.id && bodyRole(it.kind) === 'champion')
    const down = player.respawnAt === null ? null : Math.max(0, Math.ceil((player.respawnAt - view.tick) / TICKS_PER_SECOND))
    const share = body ? body.health / body.maxHealth : 0
    const picked = body !== undefined && player.id === view.you.player && selection.has(body.id)
    const made = tile(`${down === null ? '' : 'down '}${picked ? 'on' : ''}`, act, picture(bodyPicture(player.hero, ownerLook(view, player.team, player.id))),
      key && keyOf(key), down === null ? meter(share, share < 0.35 ? 'low' : '') : el('b', 'wait', String(down)))
    return tipped(made, player.name, () => [
      el('span', '', `${kindOf(player.hero).name}, level ${player.level}${down === null ? `, ${Math.round(share * 100)}% health` : ''}`),
      down !== null && problem(`Back in ${down}s`),
      ...more(),
    ])
  }

  const about = (player: PublicPlayer) => (): Child[] => {
    const steps = BRANCHES.filter((branch) => stepsIn(player.picks, branch)).map((branch) => `${BRANCH_NAMES[branch]} ${stepsIn(player.picks, branch)}`)
    return [steps.length > 0 && el('span', '', steps.join(', ')), carriedRow(player), doing('Click for both Teams, and to give gold')]
  }

  /** A teammate with no Champion of their own, by what they lead. */
  function inRole({ view }: Known, player: PublicPlayer): HTMLElement {
    const made = tile('', teams, picture(bodyPicture(player.role === 'army' ? 'grunt' : 'builder', ownerLook(view, player.team, player.id))))
    return tipped(made, player.name, () => [el('span', '', `${playsAs(player)}, level ${player.level}`), ...about(player)()])
  }

  function step(known: Known, { what, how, bad, do: it }: Step): HTMLElement {
    const mine = ownerLook(known.view, known.view.you.team, known.me.id)
    const act = then(() => {
      if ('place' in it) controls.startPlace(it.place, it.set)
      else if ('train' in it) controls.train(it.train, false)
      else if (it.open === 'champion') controls.selectChampion()
      else if (controls.menu() !== it.open) controls.toggleMenu(it.open)
    })
    const face = 'place' in it ? picture(buildingPicture(it.place, mine, it.set)) : 'train' in it ? picture(bodyPicture(it.train, mine)) : sign(it.sign)
    return tipped(tile(bad ? 'alert' : 'next', act, face, !bad && el('b', 'more', '+')), what, () => [el('span', '', how)])
  }

  return (known: Known): void => {
    const { view, me } = known
    const mates = view.players.filter((player) => player.team === view.you.team && player.id !== me.id)
    const builders = view.entities.filter((it) => it.owner === me.id && bodyRole(it.kind) === 'builder')
    const enemies = view.entities.filter((it) => it.team !== null && it.team !== view.you.team && bodyRole(it.kind) !== null)
    const core = known.buildings.find((it) => it.kind === 'core' && it.team === view.you.team)
    const near = core ? enemies.filter((it) => distance(it, core) < AT_BASE).length : 0
    const steps = hints() ? nextSteps(known) : []
    const alone = controls.panel() !== 'hero' && hasChampion(me.role)
    const bodies = view.entities.filter((it) => it.team === view.you.team && bodyRole(it.kind) === 'champion')
    const second = [me, ...mates].some((player) => player.respawnAt !== null) ? Math.floor(view.tick / TICKS_PER_SECOND) : 0
    const picked = builders.length > 0 && builders.every((it) => selection.has(it.id))

    show([alone, mates, me, bodies.map((it) => [it.id, it.health, it.maxHealth, selection.has(it.id)]), second, builders.length, picked, enemies.length, near, steps, isSimple()], () => [
      alone && champion(known, me, then(() => controls.selectChampion()), '1', () => [doing('Click to pick your Champion')]),
      ...mates.map((player) => hasChampion(player.role) ? champion(known, player, teams, null, about(player)) : inRole(known, player)),
      builders.length > 0 && tipped(
        tile(picked ? 'on' : '', then(() => controls.selectBuilders()), picture(bodyPicture('builder', ownerLook(view, view.you.team, me.id))), keyOf(String(buildersNumber(me.role))), el('b', 'count', String(builders.length))),
        `${builders.length} Builder${builders.length > 1 ? 's' : ''}`,
        () => [el('span', '', bodyOf('builder').about ?? ''), doing('Click to pick them')],
      ),
      enemies.length > 0 && tipped(
        tile(near ? 'alert' : 'spotted', () => look(enemies.reduce((best, it) => (core && distance(it, core) < distance(best, core) ? it : best))), sign('bang'), el('b', 'count', String(enemies.length))),
        near ? 'Enemies at your base' : 'Enemies in sight',
        () => [el('span', '', near ? `${near} near your Core, ${enemies.length} in sight` : `${enemies.length} of them`), doing('Click to look')],
      ),
      ...steps.map((it) => step(known, it)),
    ])
  }
}

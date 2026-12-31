// Everything over the map in a match: the panels at the edges, what's said, and the end. Each panel is a file of its own.

import { TICKS_PER_SECOND, type Point } from '../sim/basics.ts'
import { ITEM_NAMES } from '../sim/content/items.ts'
import { buildingOf, kindOf } from '../sim/content/kinds.ts'
import { inWordsOf } from '../sim/shared/roles.ts'
import { BRANCH_NAMES, type Branch } from '../sim/content/talents.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { Order } from '../sim/orders.ts'
import type { Known } from '../sim/shared/known.ts'
import type { View } from '../sim/view.ts'
import { createArmyPanel } from './army-panel.ts'
import { createBags } from './bags.ts'
import type { Controls, Mode } from './controls.ts'
import { createCrew } from './crew.ts'
import { createPanel, el, find } from './dom.ts'
import { createEngineerPanel } from './engineer-panel.ts'
import { createGoal } from './goal.ts'
import { createHeroPanel } from './hero-panel.ts'
import { TEAM_LOOK } from './look.ts'
import { panelsFor, playsAs, roleOf } from './panels.ts'
import { createPicked } from './picked.ts'
import { keyOf, sign, tile } from './pieces.ts'
import type { Selection } from './selection.ts'
import { createRequests } from './requests.ts'
import { createShop } from './shop.ts'
import { createSides } from './sides.ts'
import { createTips, doing, tipped } from './tips.ts'
import { createTopBar } from './top-bar.ts'
import { BRANCH_SIGN, createTree } from './tree.ts'
import { waveNote } from './wave-marks.ts'

const inSeconds = (ticks: number): number => Math.ceil(ticks / TICKS_PER_SECOND)
const NOTE_MS = 4500

function modeText(mode: Mode, role: Branch | null): string {
  if (!mode) return ''
  switch (mode.aim) {
    case 'attackMove': return 'Click where to attack, or drag a line'
    case 'cast': return 'Click where to aim'
    case 'rally': return 'Click where new Units go'
    case 'put': return `Click a green building for ${ITEM_NAMES[mode.item]}`
    case 'remove': return 'Click or drag to remove · Right-click stops'
    case 'place': {
      const { name, line, makes, takes, item } = buildingOf(mode.placing.kind)
      if (item) return inWordsOf(role, `Drag near your Champion to set ${name}s down · Right-click stops`)
      if (line) return `Drag to lay ${name}s${mode.placing.kind === 'belt' ? ' · R turns' : ''} · Right-click stops`
      return `Click to place the ${name}${makes || takes ? ' · R turns' : ''} · Shift: several · Right-click cancels`
    }
  }
}

/** The keys that bring each panel up. */
const PANEL_KEYS: Record<Branch, string> = { hero: '1', army: 'v', engineer: 'b' }

type Uses = {
  controls: Controls
  selection: Selection
  send(order: Order): void
  again(): void
  lobby(): void
  changed(): void
  look(at: Point): void
  teams(): void
  hints(): boolean
}

export function createHud({ controls, selection, send, again, lobby, changed, look, teams, hints }: Uses) {
  const modeLine = find('mode')
  const notes = find('notes')
  const over = find('over')
  const title = find('over-title')
  const table = find('over-table')
  const hostOnly = find('over-host')
  const wait = find('over-wait')
  const deck = find('deck')
  const decks: Record<Branch, HTMLElement> = { hero: find('hero-panel'), army: find('army-panel'), engineer: find('engineer-panel') }
  const purse = find('purse')
  const places = find('places')
  const trainList = find('train-list')
  const showTabs = createPanel(find('tabs'))
  const showPoint = createPanel(find('point'))
  const tree = createTree(
    find('tree'),
    (talent) => send({ type: 'talent', talent }),
    () => {
      controls.toggleTree(false)
      changed()
    },
  )
  const goal = createGoal()
  const shop = createShop(find('shop'), goal, send, () => {
    controls.toggleShop(false)
    changed()
  }, changed, controls)
  const tips = createTips(find('tip'))
  const topBar = createTopBar(controls)
  const requests = createRequests(find('requests'), { send, look, teams })
  const crew = createCrew({ controls, selection, changed, look, teams, hints })
  const hero = createHeroPanel({ box: decks.hero, purse, controls, goal, send, changed })
  const army = createArmyPanel({ deck: decks.army, places, list: trainList, controls, selection, changed })
  const engineer = createEngineerPanel(decks.engineer, controls, changed)
  const bags = createBags({ controls, send, changed })
  const picked = createPicked({ controls, selection, bags, send })
  const showSides = createSides(find('foes'), find('mates'), find('team-dots'), send)
  find('again').onclick = again
  find('to-lobby').onclick = lobby
  // the browser's own menu has no place in a match
  addEventListener('contextmenu', (event) => { if (event.target instanceof Element && event.target.closest('.panel')) event.preventDefault() })

  let said: { text: string; bad: boolean; at: number }[] = []
  let before: View | null = null
  let shownResult: View['result'] = null

  const say = (text: string, bad = false): void => {
    said = [...said.filter((line) => line.text !== text), { text, bad, at: performance.now() }].slice(-2)
  }

  /** Everything here is either public or this Team's own. */
  function tellNews(view: View): void {
    for (const { text, bad } of view.told) say(text, bad)
    for (const event of view.events) {
      if (event.type !== 'alarm') continue
      const mate = event.owner !== null && event.owner !== view.you.player ? view.players.find((p) => p.id === event.owner) : null
      say(`${mate ? `${mate.name}'s` : 'Your'} ${kindOf(event.kind).name} is under attack`, true)
    }
    if (!before || before.tick > view.tick) return
    for (const player of view.players) {
      const old = before.players.find((p) => p.id === player.id)
      if (!old) continue
      const you = player.id === view.you.player
      const friend = player.team === view.you.team
      if (player.respawnAt !== null && old.respawnAt === null) {
        const back = inSeconds(player.respawnAt - view.tick)
        if (you) say(`Your Champion is down. Back in ${back}s`, true)
        else say(`${friend ? 'Teammate' : 'Enemy Champion'} down: ${player.name}`, friend)
      } else if (you && player.respawnAt === null && old.respawnAt !== null) {
        say('Your Champion is back')
      }
    }
    for (const team of [0, 1] as const)
      if (team !== view.you.team && view.teamLevels[team] > before.teamLevels[team]) say(`The other Team reached level ${view.teamLevels[team]}`, true)
    const coming = waveNote(before, view)
    if (coming) say(coming, true)
    const monster = view.bigMonster
    const was = before.bigMonster
    const warnAt = monster.backAt - TUNING.bigMonster.warning * TICKS_PER_SECOND
    if (!monster.here && before.tick < warnAt && view.tick >= warnAt) say('The big monster comes in 30s')
    if (monster.here && !was.here) say('The big monster is in the middle', true)
    if (monster.fallen > was.fallen && monster.lastKilledBy !== null) {
      if (monster.lastKilledBy === view.you.team) say('You killed the big monster: more damage, to buildings most of all')
      else say('The other Team killed the big monster: they hit harder, buildings most of all', true)
    }
  }

  function showEnd(view: View, host: boolean): void {
    over.hidden = view.result === null
    if (!view.result) {
      shownResult = null
      return
    }
    hostOnly.hidden = !host
    wait.hidden = host
    if (shownResult === view.result) return
    shownResult = view.result
    const { winner, players } = view.result
    title.textContent = winner === 'draw' ? 'A draw: both Cores fell at once' : winner === view.you.team ? 'You won!' : 'You lost'
    const headings = ['Player', 'Level', 'Kills', 'Deaths', 'Lost', 'Trained', 'Items made', 'Gold mined', 'Gold from fighting']
    const head = el('tr', '', ...headings.map((text) => el('th', '', text)))
    const rows = players.map((stats) => {
      const player = view.players.find((p) => p.id === stats.id)!
      const cells = [
        `${player.name}, ${playsAs(player)} (${TEAM_LOOK[player.team].name})`,
        player.level, stats.kills, stats.deaths, stats.lost, stats.trained, stats.made, stats.mined, stats.fought,
      ]
      return el('tr', '', ...cells.map((value) => el('td', '', String(value))))
    })
    table.replaceChildren(head, ...rows)
  }

  /** The small tabs beside the minimap. With only one panel there's nothing to choose. */
  function tabs(may: readonly Branch[], now: Branch): void {
    showTabs([may, now], () => may.length < 2 ? [] : may.map((panel) => {
      const made = tile(panel === now ? 'on' : '', () => {
        if (panel === 'engineer') controls.showGroup(controls.group())
        else controls.showPanel(panel)
        changed()
      }, sign(BRANCH_SIGN[panel]), keyOf(PANEL_KEYS[panel]))
      made.dataset['panel'] = panel
      return tipped(made, BRANCH_NAMES[panel])
    }))
  }

  function point({ view, me }: Known): void {
    const { points } = view.you
    showPoint([points, me.picks.length === 0], () => points === 0 ? [] : [
      tipped(tile('point', () => {
        controls.toggleTree()
        changed()
      }, sign('plus'), el('span', 'left', String(points))), me.picks.length ? 'New talent' : 'Choose your first talent', () => [
        el('span', '', me.picks.length || me.role ? `${points} point${points > 1 ? 's' : ''} to spend` : 'Engineer unlocks factories. Army and Hero help you fight'),
        doing('Click or Tab'),
      ]),
    ])
  }

  function panels(known: Known): void {
    const now = controls.panel()
    tabs(panelsFor(roleOf(known.view)), now)
    point(known)
    deck.dataset['panel'] = now
    for (const [panel, box] of Object.entries(decks)) box.hidden = panel !== now
    purse.hidden = now !== 'hero'
    places.hidden = now !== 'army'
    if (now === 'hero') hero.update(known)
    if (now === 'engineer') engineer(known)
    if (now === 'army') army.update(known)
    else trainList.hidden = true
    picked(known)
    bags.bag(known)
    crew(known)
    tips.refresh()
  }

  return {
    say,
    /** Buys with a number while the tree is open. */
    buy(known: Known, choice: number): void {
      tree.buy(known, choice)
    },
    /** After a click or a key, which changes panels before any View does. */
    refresh(known: Known | null): void {
      if (!known) {
        tree.show(null, false)
        shop.show(null, false)
        return
      }
      tree.show(known, controls.treeOpen())
      shop.show(known, controls.shopOpen())
      panels(known)
    },
    /** For each new View. */
    update(known: Known | null, host: boolean): void {
      if (!known) {
        over.hidden = true
        bags.bag(null)
        requests(null)
        tips.refresh()
        said = []
        before = null
        tree.show(null, false)
        shop.show(null, false)
        tree.reset()
        goal.reset()
        return
      }
      const { view } = known
      if (before !== view) tellNews(view)
      before = view
      showEnd(view, host)

      topBar(known)
      requests(view.result ? null : known)
      showSides(known)
      tree.show(known, controls.treeOpen() && !view.result)
      shop.show(known, controls.shopOpen() && !view.result)
      panels(known)
    },
    /** Every frame: what changes between Views. */
    tick(now: number): void {
      const mode = controls.mode()
      document.body.classList.toggle('placing', mode?.aim === 'place' || mode?.aim === 'remove')
      const text = modeText(mode, before && roleOf(before))
      if (modeLine.textContent !== text) modeLine.textContent = text
      hero.aiming(mode?.aim === 'cast' ? mode.by : null)
      army.aiming(mode?.aim === 'cast' ? mode.by : null)

      said = said.filter((line) => now - line.at < NOTE_MS)
      const lines = said.map((line) => line.text)
      if (notes.dataset['shown'] === lines.join('\n')) return
      notes.dataset['shown'] = lines.join('\n')
      notes.replaceChildren(...said.map(({ text: words, bad }) => el('div', bad ? 'bad' : '', words)))
    },
  }
}

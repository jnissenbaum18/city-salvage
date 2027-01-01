// Dev mode's panel: set up any situation, try items, and change the game's numbers while it runs. Each person turns it on for
// themselves in the Menu, for one match. Once anyone has used it (state.dev), everyone sees the DEV mark.

import {
  DEV_SPEEDS, METER_SECONDS, UNUSED, type DevAct, type DevAnswer, type DevState, type Meter, type PracticeTarget, type Setup, type Treatment,
} from '../dev-messages.ts'
import { findNumbers, GAME_NUMBERS, numberAt, numbersAsText, useNumbers, type GameNumber, type Numbers } from '../dev-numbers.ts'
import type { PlayerId, Point, TeamId } from '../sim/basics.ts'
import { HEROES } from '../sim/content/heroes.ts'
import { FIND_HOLDS, FINDS, type FindHolds } from '../sim/content/finds.ts'
import { RELIC_KINDS, RELIC_NAMES } from '../sim/content/relics.ts'
import { BODY_KINDS, bodyOf, BUILDING_KINDS, kindOf, type BodyKind, type BuildingKind, type Kind } from '../sim/content/kinds.ts'
import { TUNING } from '../sim/content/tuning.ts'
import { UNIT_KINDS, type UnitKind } from '../sim/content/upgrades.ts'
import { boughtOf, saysOf, upgradesOf } from '../sim/shared/upgrades.ts'
import type { View } from '../sim/view.ts'
import type { Camera } from './camera.ts'
import { createAim } from './dev-aim.ts'
import { bestItems, devItems, dropItem, heldItems, SHOP_REACH } from './dev-items.ts'
import { button, createPanel, el, refreshPanels, type Child } from './dom.ts'
import { sideLook, TEAM_LOOK } from './look.ts'
import { picture } from './pieces.ts'
import { findLines, findName, findPicture } from './find-marks.ts'
import { relicLines, relicPicture } from './relic-marks.ts'
import type { Selection } from './selection.ts'
import type { State } from './state.ts'
import { bodyPicture, buildingPicture } from './talent-icons.ts'
import { doing, tipped } from './tips.ts'

const TABS = { items: 'Items', add: 'Add', give: 'Give', match: 'Match', numbers: 'Numbers' } as const
type Tab = keyof typeof TABS
const COUNTS = [1, 5, 10, 20, 40]
const SAVED = { numbers: 'dev-numbers', at: 'dev-panel-at' }

type Uses = {
  /** The Menu's switch. */
  onOff: HTMLInputElement
  /** Where the result screen has its own mark. */
  over: HTMLElement
  canvas: HTMLCanvasElement
  camera: Camera
  state: State
  selection: Selection
  send: (act: DevAct) => void
  say: (text: string, bad?: boolean) => void
  look: (at: Point) => void
}

const saved = (key: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
const save = (key: string, value: unknown): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch { /* it's only a convenience */ }
}

/** To at most three figures, as they'd be written in the code. */
export const tidy = (value: number): number => Number(value.toPrecision(value >= 1000 ? 5 : 3))
/** What − and + do: about a tenth, and always something. */
export function stepped(it: GameNumber, value: number, by: 1 | -1): number {
  if (it.whole) return value + by * Math.max(1, Math.round(Math.abs(value) / 10))
  const step = 10 ** Math.floor(Math.log10(Math.abs(value) || 1) - 0.7)
  return tidy(value + by * step)
}

const findLabel = (holds: FindHolds): string => findName({ holds, count: FINDS.amount })

export function createDevPanel({ onOff, over, canvas, camera, state, selection, send, say, look }: Uses) {
  let tab: Tab = 'items'
  let who: PlayerId[] = []
  let count = 1
  let asked = ''
  /** Numbers of one thing, until something is typed. */
  let about: { name: string; from: string[] } | null = null
  let last = (saved(SAVED.numbers) ?? {}) as Numbers
  let on = false
  let open = false
  let had: DevState | null = null

  const box = el('aside', 'panel sheet')
  box.id = 'dev'
  box.dataset['tips'] = 'right'
  const opener = button('panel', () => toggle(), 'DEV ', el('kbd', '', '`'))
  opener.id = 'dev-open'
  tipped(opener, 'Dev mode', () => [doing('Or press the ` key, under Esc')])
  const tabs = el('nav')
  const people = el('div', 'dev-who')
  const body = el('div', 'dev-body')
  const search = el('input')
  search.placeholder = 'Part of a name: grunt health'
  search.spellcheck = false
  const found = el('div', 'dev-found')
  const showTabs = createPanel(tabs)
  const showPeople = createPanel(people)
  const showBody = createPanel(body)
  const showFound = createPanel(found)
  const head = el('header', '', el('b', '', 'DEV MODE'), button('dev-x', () => toggle(), '×'))
  box.append(head, tabs, people, body, search, found)
  document.body.append(box, opener)

  const markTip = () => {
    const { last } = state.dev ?? UNUSED
    return last ? [el('span', '', `Last: ${last.by} ${last.what}`)] : []
  }
  const mark = (): HTMLElement => tipped(el('span', 'dev-mark', 'DEV'), 'Dev mode was used in this match', markTip)
  const corner = mark()
  corner.dataset['tips'] = 'left'
  const atTheEnd = mark()
  atTheEnd.dataset['tips'] = 'below'
  over.append(atTheEnd)
  const busy = el('div', 'sheet')
  busy.id = 'dev-busy'
  document.body.append(corner, busy)

  onOff.onchange = () => {
    on = open = onOff.checked
    onOff.blur() // or the game's keys would go to it
    if (!on) aim.drop()
    update()
  }

  const aim = createAim(canvas, camera, () => state.map, () => update())

  // moved by its top line, and it stays where it was put
  head.onmousedown = (event) => {
    if (event.target instanceof HTMLButtonElement) return
    event.preventDefault()
    const from = box.getBoundingClientRect()
    const move = (to: MouseEvent): void => putAt({ x: from.left + to.clientX - event.clientX, y: from.top + to.clientY - event.clientY })
    const up = (): void => {
      removeEventListener('mousemove', move)
      removeEventListener('mouseup', up)
      const { left, top } = box.getBoundingClientRect()
      save(SAVED.at, { x: left, y: top })
    }
    addEventListener('mousemove', move)
    addEventListener('mouseup', up)
  }
  function putAt({ x, y }: Point): void {
    const inside = (value: number, room: number): number => Math.max(0, Math.min(room, value))
    box.style.left = `${inside(x, innerWidth - 80)}px`
    box.style.top = `${inside(y, innerHeight - 40)}px`
    box.style.maxHeight = `calc(100% - ${box.style.top} - 4px)`
  }
  const wasAt = saved(SAVED.at) as Point | null
  if (wasAt) putAt(wasAt)

  addEventListener('keydown', (event) => {
    if (event.code !== 'Backquote' || !on || !state.view || state.view.result || event.ctrlKey || event.altKey || event.metaKey) return
    event.preventDefault()
    event.stopImmediatePropagation()
    toggle()
  }, true)

  function toggle(): void {
    open = !open
    if (!open) {
      aim.drop()
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    }
    update()
  }

  // ---- pieces

  const choice = (text: string, on: boolean, act: () => void, tip: string, more = ''): HTMLElement =>
    tipped(button(on ? 'on' : '', () => { act(); update() }, text), tip, () => (more ? [el('span', '', more)] : []))
  const row = (name: string, ...children: Child[]): HTMLElement => el('div', 'dev-row', el('span', '', name), el('div', '', ...children))
  const doIt = (text: string, act: DevAct, tip = text, more = ''): HTMLElement => choice(text, false, () => send(act), tip, more)
  const viewNow = (): View => state.view!
  const teamOf = (view: View): TeamId => view.players.find((player) => player.id === who[0])?.team ?? view.you.team

  function tile(name: string, on: boolean, face: Element, act: () => void, more: (string | HTMLElement)[], corner: HTMLElement | null = null): HTMLElement {
    const made = tipped(button(`tile ${on ? 'on' : ''}`, () => { act(); update() }), name, () => more.map((it) => (typeof it === 'string' ? doing(it) : it)))
    made.append(face)
    return el('span', 'dev-tile', made, corner)
  }

  function small(...as: Parameters<typeof tile>): HTMLElement {
    const made = tile(...as)
    made.classList.add('small')
    return made
  }

  function showNumbers(name: string, from: string[]): void {
    about = { name, from }
    asked = search.value = ''
    tab = 'numbers'
    aim.drop()
  }
  const toNumbers = (name: string, from: string[]): HTMLElement =>
    tipped(button('dev-tune', () => { showNumbers(name, from); update() }, '#'), `Numbers of ${name}`)

  // ---- tabs

  function peopleRow(view: View): Child[] {
    const own = view.you.player
    const pick = (ids: PlayerId[], add: boolean): void => {
      who = add ? [...new Set([...who, ...ids])] : ids
      update()
    }
    const chips = view.players.map(({ id, name, team }) => {
      const dot = el('i', 'swatch')
      dot.style.background = TEAM_LOOK[team].color
      return tipped(button(who.includes(id) ? 'on' : '', (event) => pick([id], event.shiftKey), dot, id === own ? 'You' : name), id === own ? 'For you' : `For ${name}`, () => [doing('Shift adds another')])
    })
    const teams = ([0, 1] as const).map((team) => {
      const ids = view.players.filter((player) => player.team === team).map((player) => player.id)
      const all = ids.length > 1 && ids.length === who.length && ids.every((id) => who.includes(id))
      const made = tipped(button(all ? 'on' : '', () => pick(ids, false), `All ${TEAM_LOOK[team].name}`), `For everyone on ${TEAM_LOOK[team].name}`)
      return ids.length > 1 ? made : null
    })
    return [...chips, ...teams]
  }

  function itemsTab(view: View, dev: DevState): Child[] {
    const mine = who.length === 1 && who[0] === view.you.player
    const tiers = devItems().map(({ tier, items }) => row(tier, ...items.map((it) => {
      const count = mine ? it.count(view) : 0
      const made = small(it.name, count > 0, it.picture(), () => send(it.act(who)), [...it.about(), mine ? it.click(view) : "Click to give it, or take it away if it's there"], toNumbers(it.name, it.numbers))
      if (count > 1) made.append(el('b', 'dev-count', String(count)))
      return made
    })))
    const hero = view.players.find((player) => player.id === who[0])!.hero
    const held = heldItems(view).map((it, i) =>
      it ? small(it.name, true, it.picture(), () => send(dropItem(who, i)), [...it.about(), 'Click to take it away']) : el('span', 'dev-tile small', el('span', 'tile none')))
    // only your own Team's is known here
    const opened = teamOf(view) === view.you.team && view.base.relics > 0
    const every = who.every((id) => dev.quick.includes(id))
    const free = who.every((id) => dev.free.includes(id))
    const anywhere = SHOP_REACH in dev.numbers
    const target = (text: string, what: PracticeTarget, tip: string): HTMLElement =>
      doIt(text, { type: 'practice', target: what }, tip, "Stands still, never hits back, and heals once you've left it alone for 4 seconds. Computer players are frozen")
    return [
      ...tiers,
      row('On the map', ...RELIC_KINDS.map((kind) => small(RELIC_NAMES[kind], aim.holds(RELIC_NAMES[kind]), relicPicture(kind), () => aim.take({
        kind: null, name: RELIC_NAMES[kind], picture: null, place: (to) => send({ type: 'relic', kind, to }),
      }), [...relicLines(kind), 'Then click the map']))),
      row('Finds', ...FIND_HOLDS.map((holds) => small(findLabel(holds), aim.holds(findLabel(holds)), findPicture(holds), () => aim.take({
        kind: null, name: findLabel(holds), picture: null, place: (to) => send({ type: 'find', holds, to }),
      }), [...findLines(holds), 'Then click the map'])), doIt('Big one now', { type: 'bigFind' }, 'The next big find lands at once')),
      row('In the Core', choice('Strong Relic', opened, () => send({ type: 'coreRelic', who, has: true }), "Put a strong Relic into their Team's Core", 'Top items need no steel'), doIt('None', { type: 'coreRelic', who, has: false }, 'Take it out again')),
      mine ? row('Held', ...held) : null,
      row('Items', choice('Best three', false, () => bestItems(who, hero).forEach(send), 'All three top ones', 'In place of what they hold'), doIt('None', dropItem(who, null), 'Take them all away')),
      row('Abilities',
        doIt('Ready now', { type: 'ready', who }, 'Every waiting time is over'),
        choice('Never wait', every, () => send({ type: 'quick', who, on: !every }), 'No waiting at all', "Leave it off to feel an item's own waiting time")),
      row('Targets', target('Champion', 'champion', 'An enemy Champion near yours'), target('Crowd', 'crowd', '12 enemy Units near your Champion'), target('Siege', 'siege', 'An enemy siege engine near your Champion'),
        choice('Clear', false, () => send({ type: 'practice', target: null }), 'Take them away', 'The Champion goes home')),
      meterTable(dev),
      row('Hero', ...HEROES.map((hero) => {
        const { name } = bodyOf(hero)
        const team = teamOf(view)
        return small(name, who.every((id) => view.players.find((player) => player.id === id)?.hero === hero), picture(bodyPicture(hero, sideLook(team))),
          () => send({ type: 'hero', who, hero }), ['Talents of the hero before are taken back'])
      })),
      row('Buying',
        choice('Free', free, () => send({ type: 'free', who, on: !free }), 'Gold and goods never run out', 'What they had comes back when it goes off'),
        choice('From anywhere', anywhere, () => send({ type: 'numbers', to: [{ path: SHOP_REACH, value: anywhere ? null : numberAt(SHOP_REACH)!.high }] }), 'The Shop sells to you wherever you are')),
    ]
  }

  function meterTable({ meter, last }: DevState): HTMLElement {
    const line = (name: string, part: keyof Meter): HTMLElement =>
      el('tr', '', el('td', '', name), el('td', '', String(meter.rate[part])), el('td', '', String(meter.total[part])))
    const clear = tipped(button('', () => send({ type: 'clearMeter' }), last ? 'Clear' : 'Start'), last ? 'Count from nothing again' : 'Count from now on')
    return el('table', 'dev-meter',
      el('tr', '', el('th', '', clear), tipped(el('th', '', 'each second'), `Over the last ${METER_SECONDS} seconds`), el('th', '', 'in all')),
      line('Champion’s damage', 'champion'), line('Units’ damage', 'units'), line('Champion took', 'taken'),
      line('Champion healed', 'healed'), line('Units healed', 'unitsHealed'))
  }

  function addTab(view: View): Child[] {
    const team = teamOf(view)
    const sort = (role: 'army' | 'monster' | 'other') => BODY_KINDS.filter((kind) => {
      const is = bodyOf(kind).role
      return is !== 'champion' && (role === 'other' ? is !== 'army' && is !== 'monster' : is === role)
    })
    const kindTile = (kind: Kind): HTMLElement => {
      const { name, shape } = kindOf(kind)
      const isBody = shape === 'body'
      const side = isBody && bodyOf(kind as BodyKind).role === 'monster' ? null : team
      const face = isBody ? bodyPicture(kind as BodyKind, sideLook(side)) : buildingPicture(kind as BuildingKind, sideLook(side))
      return tile(name, aim.holds(name), picture(face), () => aim.take({
        kind, name, picture: face, place: (to, dir) => send({ type: 'add', kind, who, to, count: isBody ? count : 1, dir }),
      }), [isBody ? 'Then click the map, as often as you like' : 'Then click the map. R turns it'])
    }
    const champion = aim.holds('Champion here')
    return [
      row('How many', ...COUNTS.map((many) => choice(String(many), count === many, () => { count = many }, `${many} at a time`))),
      el('h4', '', 'Units'), el('div', 'dev-tiles', ...sort('army').map(kindTile), ...sort('other').map(kindTile)),
      el('h4', '', 'Monsters'), el('div', 'dev-tiles', ...sort('monster').map(kindTile)),
      el('h4', '', 'Buildings'), el('div', 'dev-tiles', ...BUILDING_KINDS.filter((kind) => kind !== 'core').map(kindTile)),
      row('Champion', choice('Bring here', champion, () => aim.take({ kind: null, name: 'Champion here', picture: null, place: (to) => send({ type: 'bring', who, to }) }), 'Then click the map', "Back at once if it's down")),
    ]
  }

  function giveTab(view: View): Child[] {
    const one = view.players.find((player) => player.id === who[0])
    const level = who.length === 1 ? one?.level : null
    return [
      row('Gold', doIt('+100', { type: 'gold', who, more: 100 }), doIt('+1000', { type: 'gold', who, more: 1000 }), doIt('None', { type: 'gold', who, more: -1e6 }, 'Take it all')),
      row('Goods', doIt('Full', { type: 'goods', who, full: true }, 'Fill their Team storage'), doIt('Empty', { type: 'goods', who, full: false }, 'Empty their Team storage')),
      row('Level', ...[1, 5, 10, 15, 20].map((to) => choice(String(to), level === to, () => send({ type: 'level', who, level: to }), `Level ${to}`, 'With its talent points'))),
      row('Team level', ...[0, ...TUNING.xp.teamLevels].map((_, i) => i + 1).map((to) => choice(String(to), one !== undefined && view.teamLevels[one.team] === to, () => send({ type: 'teamLevel', who, level: to }), `Team level ${to}`))),
      row('Talents', doIt('+1 point', { type: 'points', who, more: 1 }), doIt('All', { type: 'talents', who, all: true }, 'Every talent there is', 'Both of each pair too'), doIt('None', { type: 'talents', who, all: false }, 'Take them all back', 'The points come back')),
      row('Other of pair', one?.role === 'army' && doIt('W', { type: 'swap', who, slot: 'w' }, 'The other W', 'With every talent, they have both and use one'), doIt('E', { type: 'swap', who, slot: 'e' }, 'The other E', 'With every talent, they have both and use one'), doIt('R', { type: 'swap', who, slot: 'r' }, 'The other R', 'With every talent, they have both and use one')),
      ...upgradeRows(view),
      ...pickedRow(),
    ]
  }

  /** Each of them buys as many as you like without a Forge. What someone else has can only be seen on their Units. */
  function upgradeRows(view: View): Child[] {
    const mine = who.length === 1 && who[0] === view.you.player
    const give = (kind: UnitKind | null, take: boolean): DevAct => ({ type: 'upgrade', who, kind, take })
    return [
      row('Upgrades', doIt('+1 each', give(null, false), 'The next upgrade for every kind of Unit'), doIt('−1 each', give(null, true), 'Take the last one back, for every kind')),
      el('div', 'dev-tiles', ...UNIT_KINDS.map((kind) => {
        const { name } = bodyOf(kind)
        const bought = mine ? boughtOf(view.you.upgrades, kind) : 0
        const made = tipped(button(`tile ${bought ? 'on' : ''}`, (event) => { send(give(kind, event.shiftKey)); update() }), `${name} upgrades`, () => [
          ...upgradesOf(kind).map((it, i) => el('span', '', `${i < bought ? '✓ ' : ''}${it.name}: ${saysOf(kind, it)}`)), doing('Click gives the next. Shift-click takes the last back'),
        ])
        made.append(picture(bodyPicture(kind, sideLook(teamOf(view)))))
        const tiled = el('span', 'dev-tile', made, toNumbers(`${name} upgrades`, [`UPGRADES.${kind}.`, `UPGRADED.${kind}.`]))
        if (bought) tiled.append(el('b', 'dev-count', String(bought)))
        return tiled
      })),
    ]
  }

  function pickedRow(): Child[] {
    const how = (text: string, treatment: Treatment, tip: string): HTMLElement => choice(text, false, () => {
      const ids = selection.ids()
      if (ids.length) send({ type: 'picked', how: treatment, ids })
      else say('Pick something on the map first', true)
    }, tip, 'Whatever is picked on the map, whoever it belongs to')
    return [row('Picked', how('Heal', 'heal', 'Full health'), how('Hurt', 'hurt', 'A quarter of its health'), how('Kill', 'kill', 'As if it had been killed, but nobody is paid'), how('Remove', 'remove', 'Gone without a trace'))]
  }

  function matchTab(view: View, dev: DevState): Child[] {
    const setup = (text: string, which: Setup, tip: string, more: string): HTMLElement => doIt(text, { type: 'setup', setup: which }, tip, more)
    const sees = dev.seesAll.includes(view.you.team)
    return [
      row('Set up', setup('Two armies', 'armies', 'A mixed army each, face to face', 'They wait, and computer players are frozen'), setup('Big base', 'base', 'Your base, with factories running', 'Takes a few seconds'), setup('Late match', 'late', 'Twenty minutes in', 'Bases, armies, talents and items for both Teams. Takes a few seconds')),
      row('Units', doIt('Attack', { type: 'attack', who }, 'Their Units attack the nearest enemies', 'Whose is picked at the top'), doIt('All fight', { type: 'attack', who: view.players.map(({ id }) => id) }, 'Both Teams attack'), doIt('Clear', { type: 'clear', what: 'units' }, "Remove everyone's Units", 'Only Champions and buildings stay')),
      row('Monsters', doIt('Wave now', { type: 'wave' }), doIt(view.lord ? 'Monster lord' : 'Big monster', { type: 'bigMonster' }, view.lord ? 'Bring the monster lord' : 'Bring back the big monster'), ...(view.lord ? [doIt('Little boss', { type: 'littleBoss' }, 'Bring the little boss')] : []), doIt('Clear', { type: 'clear', what: 'monsters' }, 'Remove every monster')),
      row('See', choice('Whole map', sees, () => send({ type: 'sight', all: !sees }), 'Your Team sees everything')),
      row('Computers', choice('Frozen', dev.frozen, () => send({ type: 'freeze', frozen: !dev.frozen }), 'Computer players do nothing', 'Their Units still defend themselves')),
      row('Speed', ...DEV_SPEEDS.map((speed) => choice(`${speed}×`, dev.speed === speed, () => send({ type: 'speed', speed }), `${speed} times the usual`))),
      ...pickedRow(),
    ]
  }

  // ---- numbers

  /** What to change isn't the same as making the Shop reach everywhere. */
  const tuned = (numbers: Numbers): Numbers => Object.fromEntries(Object.entries(numbers).filter(([path]) => path !== SHOP_REACH))
  const set = (path: string, value: number | null): void => send({ type: 'numbers', to: [{ path, value }] })
  const putBack = (paths: string[]): void => send({ type: 'numbers', to: paths.slice(0, 100).map((path) => ({ path, value: null })) })

  function numberRow(it: GameNumber, numbers: Numbers): HTMLElement {
    const value = numbers[it.path] ?? it.usual
    const field = el('input')
    field.value = String(value)
    field.setAttribute('aria-label', it.label)
    field.onkeydown = (event) => {
      if (event.key === 'Escape') field.value = String(value)
      if (event.key === 'Enter' || event.key === 'Escape') field.blur()
    }
    field.onfocus = () => field.select()
    field.onblur = () => {
      const typed = field.value.trim() === '' ? NaN : Number(field.value.replace(',', '.'))
      if (Number.isFinite(typed) && typed !== value) set(it.path, typed)
      else field.value = String(value)
    }
    const changed = it.path in numbers
    return el('div', changed ? 'dev-number changed' : 'dev-number',
      tipped(el('span', '', it.label), it.label, () => [el('span', '', `Usually ${it.usual}`), el('span', '', `From ${it.low} to ${it.high}`), el('span', '', it.path)]),
      button('', () => set(it.path, stepped(it, value, -1)), '−'), field, button('', () => set(it.path, stepped(it, value, 1)), '+'),
      changed ? tipped(button('dev-back', () => set(it.path, null), String(it.usual)), `Back to ${it.usual}`) : el('i'))
  }

  function picked(): { name: string; from: string[] } | null {
    const view = viewNow()
    const [id] = selection.ids()
    const thing = [...view.entities, ...view.remembered].find((it) => it.id === id)
    if (!thing) return null
    const { name, shape } = kindOf(thing.kind)
    const slots = id === view.you.champion ? Object.values(view.you.abilities).flatMap((ability) => (ability ? [`ABILITIES.${ability}.`] : [])) : []
    return { name, from: [`${shape === 'body' ? 'BODIES' : 'BUILDINGS'}.${thing.kind}.`, `UPGRADES.${thing.kind}.`, `UPGRADED.${thing.kind}.`, ...slots] }
  }

  async function copy(numbers: Numbers): Promise<void> {
    const text = numbersAsText(numbers)
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // a browser that won't let the page near the clipboard still copies what's selected
      const area = el('textarea')
      area.value = text
      document.body.append(area)
      area.select()
      const copied = document.execCommand('copy')
      area.remove()
      if (!copied) return say("Your browser wouldn't copy it", true)
    }
    say('Copied. Paste it to Claude')
  }

  function numbersList(dev: DevState): void {
    // whoever is typing in one keeps it
    if (found.contains(document.activeElement)) return
    const changes = tuned(dev.numbers)
    const changed = Object.keys(changes).flatMap((path) => numberAt(path) ?? [])
    const of = asked ? null : (about ?? picked())
    const some = asked ? findNumbers(asked, 40) : of ? GAME_NUMBERS.filter(({ path }) => of.from.some((from) => path.startsWith(from))) : []
    const rest = some.filter((it) => !(it.path in changes))
    const before = Object.entries(last).filter(([path, value]) => dev.numbers[path] !== value && numberAt(path))
    showFound([dev.numbers, asked, of, before], () => [
      changed.length ? el('h4', '', `Changed (${changed.length})`) : null,
      ...changed.map((it) => numberRow(it, dev.numbers)),
      changed.length ? el('div', 'dev-row', button('gold', () => void copy(changes), 'Copy for Claude'), button('', () => putBack(Object.keys(changes)), 'Put all back')) : null,
      before.length && !changed.length ? el('div', 'dev-row', tipped(button('', () => send({ type: 'numbers', to: before.map(([path, value]) => ({ path, value })) }), `Use my last ${before.length} again`), 'The changes you had before',
        () => before.slice(0, 8).map(([path, value]) => el('span', '', `${numberAt(path)!.label}: ${value}`)))) : null,
      rest.length ? el('h4', '', of ? of.name : 'Found') : null,
      ...rest.map((it) => numberRow(it, dev.numbers)),
      asked && !some.length ? el('p', 'note', 'Nothing has that name') : null,
      !asked && !of ? el('p', 'note', 'Type part of a name, or pick something on the map') : null,
    ])
  }

  search.oninput = () => {
    asked = search.value.trim()
    if (asked) about = null
    update()
  }
  search.onkeydown = (event) => {
    if (event.key !== 'Escape') return
    asked = search.value = ''
    search.blur()
    update()
  }

  // ---- everything

  function update(): void {
    const { view } = state
    const dev = state.dev ?? UNUSED
    corner.hidden = !view || !dev.last || view.result !== null
    atTheEnd.hidden = !dev.last
    busy.hidden = !view || !dev.busy
    if (dev.busy) busy.textContent = `${dev.last?.by ?? 'Someone'} is setting up ${dev.busy}…`
    const shown = on && view !== null && view.result === null
    box.hidden = !shown || !open
    opener.hidden = !shown || open
    if (!shown) {
      aim.drop()
      return
    }
    if (!open) return
    if (!who.length || who.some((id) => !view.players.some((player) => player.id === id))) who = [view.you.player]
    showTabs(tab, () => (Object.keys(TABS) as Tab[]).map((it) => button(it === tab ? 'on' : '', () => {
      tab = it
      about = null
      aim.drop()
      update()
    }, TABS[it])))
    showPeople([who, view.players.map(({ id, name }) => [id, name])], () => peopleRow(view))
    people.hidden = tab === 'numbers'
    body.hidden = tab === 'numbers'
    search.hidden = found.hidden = tab !== 'numbers'
    if (tab === 'numbers') return numbersList(dev)
    const { gear } = view.you
    const heroes = view.players.map(({ hero, level }) => [hero, level])
    showBody([tab, who, count, BODY_KINDS.filter((kind) => aim.holds(kindOf(kind).name)), BUILDING_KINDS.filter((kind) => aim.holds(kindOf(kind).name)), aim.holds('Champion here'), RELIC_KINDS.map((kind) => aim.holds(RELIC_NAMES[kind])), FIND_HOLDS.map((holds) => aim.holds(findLabel(holds))), view.base.relics,
      tab === 'items' ? dev : { ...dev, meter: null }, gear, heroes, view.teamLevels],
    () => (tab === 'items' ? itemsTab(view, dev) : tab === 'add' ? addTab(view) : tab === 'give' ? giveTab(view) : matchTab(view, dev)))
  }

  return {
    /** No match, or another one: it starts off. */
    off(): void {
      onOff.checked = on = open = false
    },
    /** What the server sent. Its numbers go in place here too, before any panel is drawn from them. */
    update(): void {
      const { dev } = state
      if (dev?.numbers !== had?.numbers && JSON.stringify(dev?.numbers ?? {}) !== JSON.stringify(had?.numbers ?? {})) {
        useNumbers(dev?.numbers ?? {})
        refreshPanels()
        const changes = tuned(dev?.numbers ?? {})
        if (Object.keys(changes).length) save(SAVED.numbers, (last = changes))
      }
      had = dev
      update()
    },
    /** What came of something asked. */
    told({ why, look: at }: Partial<DevAnswer>): void {
      if (why) say(why, true)
      if (at) look(at)
    },
    /** The map moves under what's in hand. */
    frame: aim.draw,
  }
}

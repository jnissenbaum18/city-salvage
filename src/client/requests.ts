// Team requests on the screen: at most three at the left edge, what each says, and the small button to ask with.
// What makes a good is read from the recipes, so a new one needs nothing here.

import type { EntityId, PlayerId, Point } from '../sim/basics.ts'
import { GEAR } from '../sim/content/gear.ts'
import { ITEM_NAMES, ITEMS } from '../sim/content/items.ts'
import { bodyOf, buildingOf, makerOf, recipeFor, type Product } from '../sim/content/kinds.ts'
import { UPGRADES } from '../sim/content/upgrades.ts'
import type { Order } from '../sim/orders.ts'
import type { Known } from '../sim/shared/known.ts'
import type { Price } from '../sim/shared/prices.ts'
import { askKey, canHelp, isNeed, shortOf, stillToBuild, whyNotAsk, type Ask, type Need, type Purpose } from '../sim/shared/requests.ts'
import { leadsUnits } from '../sim/shared/roles.ts'
import type { SeenRequest } from '../sim/view.ts'
import { button, createPanel, el, type Child } from './dom.ts'
import { productName } from './commands.ts'
import { bodyRole, ownerLook } from './look.ts'
import { capital, itemIcon, picture, recipeRow, sign } from './pieces.ts'
import { isSimple } from './stamps.ts'
import { SIGNAL_LOOK } from './signal-ring.ts'
import { buildingPicture } from './talent-icons.ts'
import { doing, problem, tipped } from './tips.ts'

const AT_MOST = 3

const oneOf = (name: string): string => `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`
/** "a, b and c" */
export const listed = (names: readonly string[]): string => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`

export const needName = (need: Need): string => (need === 'gold' ? 'gold' : ITEM_NAMES[need])

export function purposeName(purpose: Purpose): string {
  switch (purpose.type) {
    case 'train': return oneOf(bodyOf(purpose.kind).name)
    case 'build': return oneOf(buildingOf(purpose.kind).name)
    case 'upgrade': return `${UPGRADES[purpose.kind][purpose.which]!.name} (${bodyOf(purpose.kind).name}s)`
    case 'gear': return GEAR[purpose.gear].name
  }
}

const mine = (known: Known, { asks }: SeenRequest): boolean => asks.some(({ by }) => by === known.me.id)
const theirs = (known: Known, { asks }: SeenRequest): boolean => asks.some(({ by }) => by !== known.me.id)
/** Whose part is the name of the tooltip: a teammate's, if any of them asks. */
const firstOf = (known: Known, { asks }: SeenRequest): Ask => asks.find(({ by }) => by !== known.me.id) ?? asks[0]!
const nameOf = ({ view, me }: Known, id: PlayerId): string => (id === me.id ? 'You' : view.players.find((player) => player.id === id)?.name ?? 'Someone')

/** What there is to defend, in words. */
function placeName(known: Known, id: EntityId | null): string {
  const thing = known.buildings.find((it) => it.id === id)
  if (!thing) return 'this place'
  return buildingOf(thing.kind).flat ? 'this Belt line' : `the ${buildingOf(thing.kind).name}`
}

/** "Peter needs 15 iron for Guard Plate". */
export function askText(known: Known, { need, building }: SeenRequest, { by, count, for: purpose }: Ask): string {
  const you = by === known.me.id
  const who = nameOf(known, by)
  if (need === 'attack') return `${who} ${you ? 'want' : 'wants'} to attack here`
  if (need === null) return `${who} ${you ? 'want' : 'wants'} help defending ${placeName(known, building)}`
  return `${who} ${you ? 'need' : 'needs'} ${count}${purpose || need === 'gold' ? '' : ' more'} ${needName(need)}${purpose ? ` for ${purposeName(purpose)}` : ''}`
}

/** "A Refiner makes it from iron ore and coal". Null for what no building makes. */
export function makesText(need: Need): string | null {
  const maker = need === 'gold' ? undefined : makerOf(need)
  if (!maker) return null
  const { from, near, burns } = recipeFor(need as Product)!
  const parts = [...ITEMS.filter((item) => from[item]).map((item) => ITEM_NAMES[item]), ...(burns && !from.coal ? [ITEM_NAMES.coal] : [])]
  return `${capital(oneOf(buildingOf(maker).name))} ${near ? 'collects' : 'makes'} it${parts.length ? ` from ${listed(parts)}` : ''}`
}

/** What a Team's own finished buildings don't collect or make yet, and have to before this can be made. */
export function toMakeFor(known: Known, need: Need): Product[] {
  if (need === 'gold') return []
  const team = known.view.you.team
  return stillToBuild(need, (made) => known.buildings.some((it) => it.set === made && it.team === team && it.built))
}

/** Whether the Team has one, and what else is missing: "Nobody in your Team makes it. Still to build: a Collector for iron ore and a Refiner for iron". */
export function haveText(known: Known, need: Need): string | null {
  const maker = need === 'gold' ? undefined : makerOf(need)
  if (!maker) return null
  const have = known.buildings.filter((it) => it.set === need && it.team === known.view.you.team && it.built).length
  const missing = toMakeFor(known, need).map((made) => `a ${buildingOf(makerOf(made)!).name} for ${productName(made)}`)
  return `${have ? `Your Team has ${have}` : 'Nobody in your Team makes it'}${missing.length ? `. Still to build: ${listed(missing)}` : ''}`
}

/** Those who need an answer first, then what you're on, then your own, answered ones before the rest. What you can't do is out of your way. */
export function shownRequests(known: Known): SeenRequest[] {
  const { view, me } = known
  const rank = (it: SeenRequest): number => {
    if (!theirs(known, it)) return it.onIt.length ? 2 : 3
    return it.onIt.includes(me.id) ? 1 : 0
  }
  return view.requests
    .filter((it) => mine(known, it) || !it.cant.includes(me.id))
    .sort((a, b) => rank(a) - rank(b) || a.id - b.id)
}

/** The Orders that ask for all of a price that's missing, from whoever could help. */
export function ordersToAsk(known: Known, price: Price, purpose: Purpose): Order[] {
  return wanted(known, price).map((need) => ({ type: 'ask', need, count: price[need], for: purpose }))
}

/** What you've asked for it already. */
const askedFor = ({ view, me }: Known, purpose: Purpose): SeenRequest[] => {
  const key = askKey({ by: me.id, for: purpose })
  return view.requests.filter((it) => isNeed(it.need) && it.asks.some((ask) => ask.by === me.id && askKey(ask) === key))
}

/** What's missing of a price that someone could help with. */
const wanted = ({ view, me }: Known, price: Price): Need[] =>
  shortOf(price, view.you.gold, view.base).filter((need) => !whyNotAsk(view.players, me, need))

/** What makes the button below look different, for a panel to know when to draw it again. */
export const askState = (known: Known, price: Price, purpose: Purpose): unknown =>
  [wanted(known, price), shortOf(price, known.view.you.gold, known.view.base), askedFor(known, purpose).map(({ id }) => id)]

/** The small button on what's too expensive, or null when there's nothing to ask for or nobody to ask. */
export function askButton(known: Known, price: Price, purpose: Purpose, uses: { ask(): void; cancel(requests: readonly number[]): void }): HTMLElement | null {
  const short = wanted(known, price)
  if (!short.length) return null
  const asked = askedFor(known, purpose)
  if (asked.length) return tipped(button('request asked', () => uses.cancel(asked.map(({ id }) => id)), sign('tick')), 'Asked your Team', () => [doing('Click to take it back')])
  return tipped(button('request', uses.ask, sign('shout')), `Ask your Team for ${listed(short.map((need) => `${price[need] - (need === 'gold' ? known.view.you.gold : known.view.base[need])} ${needName(need)}`))}`, () => [doing('Or Alt-click the picture')])
}

/** What a click on an attack's picture sends there: the whole army of whoever has one. */
export const sends = (known: Known, request: SeenRequest): EntityId[] => request.need === 'attack' && theirs(known, request) && leadsUnits(known.me.role)
  ? known.view.entities.filter((it) => it.owner === known.me.id && bodyRole(it.kind) === 'army').map(({ id }) => id)
  : []

type Uses = { send(order: Order): void; look(at: Point): void; teams(): void }

export function createRequests(box: HTMLElement, { send, look, teams }: Uses) {
  const show = createPanel(box)
  /** Those already on the screen, so that only a new one pulses. */
  let old = new Set<number>()

  function says(known: Known, request: SeenRequest): Child[] {
    const { missing, asks, onIt, cant, at } = request
    const need = isNeed(request.need) ? request.need : null
    const makes = need && makesText(need)
    const maker = need && need !== 'gold' ? makerOf(need) : undefined
    const others = theirs(known, request)
    return [
      ...asks.filter((ask) => ask !== firstOf(known, request)).map((ask) => el('span', 'plain', askText(known, request, ask))),
      need && need !== 'gold' && el('span', '', `Team storage has ${known.view.base[need]}, so ${missing} to go`),
      makes && el('span', '', makes), maker && recipeRow(need as Product),
      need && (toMakeFor(known, need).length ? problem(haveText(known, need)) : haveText(known, need) && el('span', '', haveText(known, need)!)),
      ...onIt.map((id) => el('span', 'yes', id === known.me.id ? "You're on it" : `${nameOf(known, id)} is on it`)),
      ...cant.map((id) => el('span', 'had', `${nameOf(known, id)} can't`)),
      at && doing(sends(known, request).length ? 'Click to send your whole army' : 'Click to look'), need === 'gold' && others && doing('Click to give gold'),
    ]
  }

  function row(known: Known, request: SeenRequest): HTMLElement {
    const { view, me } = known
    const { id, need, missing, asks, building, at, onIt, cant } = request
    const color = (player: PlayerId): string => ownerLook(view, view.you.team, player).color
    const people = [...new Set(asks.map(({ by }) => by))]
    const whose = el('i', 'whose')
    whose.style.background = `linear-gradient(${people.map((by, i) => `${color(by)} ${(i / people.length) * 100}% ${((i + 1) / people.length) * 100}%`).join(', ')})`
    const stands = known.buildings.find((it) => it.id === building)
    const icon = !isNeed(need)
      ? (stands ? picture(buildingPicture(stands.kind, ownerLook(view, stands.team, stands.owner)), 'item') : sign('flag'))
      : need === 'gold' ? el('i', 'coin') : itemIcon(need)
    const goes = sends(known, request)
    const sendAll = (to: Point): void => {
      send({ type: 'attackMove', to, units: goes })
      if (!onIt.includes(me.id)) send({ type: 'answer', request: id, can: true })
    }
    const act = at ? () => (goes.length ? sendAll(at) : look(at)) : need === 'gold' && theirs(known, request) ? teams : null
    const inside: Child[] = [whose, !isNeed(need) && sign(need ? SIGNAL_LOOK.attack.sign : 'shield'), icon, isNeed(need) && el('b', '', String(missing))]
    const what = act ? button('what', act, ...inside) : el('span', 'what', ...inside)
    tipped(what, askText(known, request, firstOf(known, request)), () => says(known, request))
    const answered = (players: readonly PlayerId[], name: 'tick' | 'cross'): HTMLElement[] => players.filter((player) => player !== me.id).map((player) => {
      const made = sign(name)
      made.classList.add('answer', name)
      made.style.setProperty('--who', color(player))
      return made
    })
    const on = onIt.includes(me.id)
    const answers = theirs(known, request) && canHelp(me.role, need)
    const made = el('div', `ask ${old.has(id) || !theirs(known, request) ? '' : 'new'} ${onIt.length ? 'going' : ''}`, what, ...answered(onIt, 'tick'), ...answered(cant, 'cross'),
      answers && tipped(button(`tile yes ${on ? 'on' : ''}`, () => { if (!on) send({ type: 'answer', request: id, can: true }) }, sign('tick')), on ? "You're on it" : 'On it'),
      answers && tipped(button('tile no', () => send({ type: 'answer', request: id, can: false }), sign('cross')), "Can't"),
      mine(known, request) && tipped(button('tile', () => send({ type: 'unask', request: id }), sign('bin')), 'Take it back'))
    made.dataset['request'] = String(id)
    return made
  }

  return (known: Known | null): void => {
    const all = known ? shownRequests(known) : []
    if (!known || !all.length) {
      show(null, () => [])
      old = new Set()
      return
    }
    // in the order they came, or one that's answered would jump from under the pointer
    const shown = all.slice(0, AT_MOST).sort((a, b) => a.id - b.id)
    show([all, known.view.players.map(({ name }) => name), known.buildings.length, isSimple()], () => [
      ...shown.map((request) => row(known, request)),
      all.length > AT_MOST && el('b', 'more', `+${all.length - AT_MOST}`),
    ])
    old = new Set(shown.map(({ id }) => id))
  }
}

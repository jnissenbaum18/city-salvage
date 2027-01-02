// What clicks and keys mean, given what's selected and what's being aimed or placed.

import { distance, TICKS_PER_SECOND, type EntityId, type Point } from '../sim/basics.ts'
import { ABILITIES, type AbilityKind, type Slot } from '../sim/content/abilities.ts'
import { isArmyAbility } from '../sim/content/army-abilities.ts'
import { ITEMS, ITEM_NAMES, type Item } from '../sim/content/items.ts'
import { bodyOf, buildingOf, kindOf, placedBy, type BodyKind, type BuildingKind, type Product, type Setup } from '../sim/content/kinds.ts'
import type { GearButton } from '../sim/content/gear.ts'
import type { FormationKind } from '../sim/content/formations.ts'
import type { SignalKind } from '../sim/content/signals.ts'
import { FLAGS } from '../sim/content/camps.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { Order } from '../sim/orders.ts'
import { priceOf, whyShort, type Price } from '../sim/shared/prices.ts'
import { shortOf, whyNotAsk, type Need, type Purpose } from '../sim/shared/requests.ts'
import type { Known, KnownStanding } from '../sim/shared/known.ts'
import { abilityOn } from '../sim/shared/gear.ts'
import { hasChampion, mayDo, trainsAt, whyNotYours } from '../sim/shared/roles.ts'
import { whyNoPlace } from '../sim/shared/shop.ts'
import { standingSpot } from '../sim/shared/standing.ts'
import { indexOf, onGrid, tileUnder } from '../sim/shared/tiles.ts'
import { whyLocked, whyUntrainable } from '../sim/shared/talents.ts'
import type { Branch } from '../sim/content/talents.ts'
import { partIn } from './army-abilities.ts'
import { insideMap, toWorld, type Camera } from './camera.ts'
import { CHEST } from './chest-shape.ts'
import type { Seen, View } from '../sim/view.ts'
import { FIRST_GROUP, GROUPS, holdsThings, mayHandIn, MENU_KEYS, offersFor, GEAR_KEYS, WALL_KEY, type GroupId, type MenuName } from './commands.ts'
import { spotAt } from './details.ts'
import { flagToRecall } from './flag-marks.ts'
import { createLineDrawing, marchers, orderFor, type DrawnLine, type LineOrder } from './line-drawing.ts'
import { bodyRole } from './look.ts'
import { formersIn, formsWith, type Formed } from './formations.ts'
import type { Motion } from './motion.ts'
import type { Hold } from './order-options/style.ts'
import type { UnitKind } from '../sim/content/upgrades.ts'
import { boughtOf, isUnitKind, nextUpgrade, upgradePrice, upgraderFrom, whyNotUpgrade } from '../sim/shared/upgrades.ts'
import { armyNumber, coreOpens, kindAt, panelForPicked, panelOfMenu, panelsFor, roleOf } from './panels.ts'
import { extendDrag, preview, startPlacing, turnNow, turnPlacing, type Placing } from './placing.ts'
import { thingAt, type Selection } from './selection.ts'
import { relicUnder } from './relic-marks.ts'
import { ordersToAsk } from './requests.ts'
import { soldiersIn } from './stance.ts'

export type Mode =
  | { aim: 'attackMove' }
  | { aim: 'cast'; by: Slot | GearButton }
  | { aim: 'rally' }
  | { aim: 'remove' }
  | { aim: 'place'; placing: Placing }
  /** One kind of what's carried, to put in a building. */
  | { aim: 'put'; item: Item }
  | null
export type OrderKind = 'move' | 'attackMove' | 'attack' | 'act' | 'open'
/** What an Order is at. `half` is half as wide as it is. `id` is null for things lying on the ground. */
export type OrderTarget = Point & { id: EntityId | null; half: number }
/** What a right-click means, there and then. */
export type Meaning = {
  kind: OrderKind
  /** Nobody would go, so nothing would happen. */
  cant: boolean
  /** Where they'd go: beside a rock that was clicked, as far as your Team knows the ground. */
  at: Point
  /** The ground under the pointer itself. */
  clicked: Point
  target: OrderTarget | null
  goes: readonly EntityId[]
}
/** An Order given with the mouse, for showing. `held` is while the button's down, steering, and `after` is on letting go. */
export type Mark = Meaning & { since: number; held: boolean; after: boolean }

type Uses = {
  known(): Known | null
  camera: Camera
  motion: Motion
  selection: Selection
  send(order: Order): void
  say(text: string, bad?: boolean): void
}

const isGear = (by: Slot | GearButton): by is GearButton => Object.hasOwn(GEAR_KEYS, by)

/** The Champion's own, or that of Gear it holds. */
export const abilityOf = (view: View, by: Slot | GearButton): AbilityKind | null =>
  isGear(by) ? abilityOn(view.you.gear, by) : view.you.abilities[by]

const DOUBLE_CLICK_MS = 350
/** With less than this share of its health, a right-click on a building means repair. */
const HURT = 0.97
const SEVERAL = 5
/** The button down this long steers, and shorter was a click. */
const STEER_AFTER_MS = 180

/** On the minimap, a click this near a flag is on it, as a share of the map's width. */
const MINIMAP_NEAR = 0.03

export function createControls({ known, camera, motion, selection, send, say }: Uses) {
  let mode: Mode = null
  let menu: MenuName | null = null
  let panel: Branch = 'hero'
  let group: GroupId = 'machines'
  let treeOpen = false
  let shopOpen = false
  let mark: Mark | null = null
  let formed: Formed | null = null
  let lastClick = { kind: '', at: 0 }
  /** Asked for in this drag. */
  let removed: Set<EntityId> | null = null
  const drawing = createLineDrawing()
  /** The right button is down, and moves this one Unit about. */
  let steering: { goes: EntityId[]; since: number; sent: number; to: Point | null } | null = null

  const playing = (): Known | null => {
    const now = known()
    return now && !now.view.result ? now : null
  }
  /** With no Units selected, an Order is for the Champion, and where there's none it isn't sent. */
  const units = (now: Known): { units?: EntityId[] } => {
    const ids = selection.units(now.view)
    return ids.length ? { units: ids } : {}
  }
  const nobody = (now: Known): boolean => !hasChampion(now.me.role) && selection.units(now.view).length === 0
  /** The Builders picked, for what's done by hand where Builders do it. With none picked the server sends the nearest free one. */
  const asked = (now: Known): EntityId[] => (hasChampion(now.me.role) ? [] : now.builders.filter((it) => selection.has(it.id)).map((it) => it.id))
  const byHand = (now: Known): { units?: EntityId[] } => {
    const ids = asked(now)
    return ids.length ? { units: ids } : {}
  }
  /** Who that is, as far as can be told here. */
  const hands = (now: Known, to: Point): EntityId[] => {
    const ids = asked(now)
    if (ids.length) return ids
    const near = [...now.hands].sort((a, b) => distance(a, to) - distance(b, to))
    return near.slice(0, 1).map((it) => it.id)
  }
  const under = (now: Known, pointer: Point) => thingAt(now.view, camera, motion, now.map.tile, pointer, performance.now())
  const place = (pointer: Point): Point => insideMap(camera, toWorld(camera, pointer))

  function endOf(now: Known, to: Point, goes: readonly EntityId[]): Point {
    const first = goes.map((id) => now.byId.get(id)).find((it) => it && kindOf(it.kind).shape === 'body')
    const tile = indexOf(now.map, tileUnder(now.map, insideMap(camera, to)))
    // nothing is said about ground nobody has seen
    if (!first || !(now.canSee(tile) || now.view.explored.includes(tile))) return to
    return standingSpot(now.ground(), to, bodyOf(first.kind as BodyKind).radius, first)
  }

  /** `who` is everyone asked, and whoever can't is left out. */
  function meant(now: Known, kind: OrderKind, clicked: Point, target: OrderTarget | null, who = selection.units(now.view)): Meaning {
    const orHis = who.length ? who : now.champion ? [now.champion.id] : []
    const fights = kind === 'attack' || kind === 'attackMove'
    const goes = orHis.filter((id) => !fights || bodyRole(now.byId.get(id)?.kind ?? 'champion') !== 'builder')
    return { kind, cant: goes.length === 0, at: target ?? endOf(now, clicked, goes), clicked, target, goes }
  }
  const show = (meaning: Meaning): void => { mark = { ...meaning, since: performance.now(), held: false, after: false } }
  /** Told to a building, so nobody walks. */
  const told = (to: Point): Meaning => ({ kind: 'act', cant: false, at: to, clicked: to, target: null, goes: [] })
  const aimedAt = ({ id, kind, x, y }: { id: EntityId; kind: Seen['kind']; x: number; y: number }, tile: number): OrderTarget => {
    const stats = kindOf(kind)
    return { id, x, y, half: stats.shape === 'body' ? stats.radius : (stats.size * tile) / 2 }
  }

  /** Up comes the panel for what was picked. */
  function follow(now: Known): void {
    const to = panelForPicked(now.view, selection.has)
    if (to) controls.showPanel(to)
  }

  function standingUnder(now: Known, pointer: Point): KnownStanding | null {
    const tile = tileUnder(now.map, place(pointer))
    return onGrid(now.map, tile) ? now.standingOn(indexOf(now.map, tile)) : null
  }

  /** Whether that's your Role's to do, and it's said whose it is if not. */
  function mine(now: Known, order: Order): boolean {
    const why = whyNotYours(now.me.role, order)
    if (why) say(why, true)
    return !why
  }

  function cast(by: Slot | GearButton, to: Point): void {
    const now = playing()
    if (!now) return
    mode = null
    if (notReady(now, by, to)) return
    const those = soldiersIn(now.view, selection.has).map((it) => it.id)
    if (now.me.role === 'army' && !isGear(by)) send({ type: 'cast', slot: by, to, ...(those.length && { units: those }) })
    else send(isGear(by) ? { type: 'pressGear', button: by, to } : { type: 'cast', slot: by, to })
  }

  /** Why it can't be cast now, said, so that nobody is asked where to aim it. */
  function notReady(now: Known, by: Slot | GearButton, to: Point | null = null): boolean {
    const { view } = now
    const at = { x: 0, y: 0 }
    if (!mine(now, isGear(by) ? { type: 'pressGear', button: by, to: at } : { type: 'cast', slot: by, to: at })) return true
    const ability = abilityOf(view, by)
    const wait = (isGear(by) ? (view.you.gearReady[by] ?? 0) : view.you.ready[by]) - view.tick
    if (!ability) say(isGear(by) ? 'None of your Gear does that' : `${by.toUpperCase()} needs ${now.me.role === 'army' ? 'an Army' : 'a Hero'} talent (Tab)`, true)
    else if (!now.champion && !isArmyAbility(ability)) say('Your Champion is down', true)
    else if (wait > 0) say(`${ABILITIES[ability].name} is ready in ${Math.ceil(wait / TICKS_PER_SECOND)}s`, true)
    else {
      const lacks = isArmyAbility(ability) ? partIn(view, selection.has, ability, to).lacks : null
      if (lacks) say(lacks, true)
      return lacks !== null
    }
    return true
  }

  function attackMove(now: Known, to: Point): void {
    send({ type: 'attackMove', to, ...units(now) })
    show(meant(now, 'attackMove', to, null))
    mode = null
  }

  /** Several sent somewhere by a press: dragging on from it draws the line they stand along. */
  function beginLine(now: Known, type: LineOrder, pointer: Point, from: Point): void {
    if (marchers(now, selection.units(now.view), type).length) drawing.begin(type, pointer, from, performance.now())
  }

  /** Whether any of what you carry can go in there. */
  function takesCarried(now: Known, it: Setup): boolean {
    return ITEMS.some((item) => (now.view.you.inventory[item] ?? 0) > 0 && mayHandIn(now.me.role, it, item))
  }

  /** What a right-click means for the Champion or Builders beyond walking, or null. */
  function errandFor(now: Known, pointer: Point): Order | null {
    if (!mayDo(now.me.role, 'work')) return null
    const thing = under(now, pointer)
    const standing = thing?.team === now.view.you.team ? now.buildings.find((it) => it.id === thing.id) : standingUnder(now, pointer)
    if (standing?.seen && standing.team === now.view.you.team) {
      const { health, maxHealth } = standing.seen
      if (!standing.built) return { type: 'work', target: standing.id, ...byHand(now) }
      if (takesCarried(now, standing)) return { type: 'handIn', target: standing.id, ...byHand(now) }
      if (health < maxHealth * HURT) return { type: 'work', target: standing.id, ...byHand(now) }
    }
    const to = place(pointer)
    const at = tileUnder(now.map, to)
    const lies = now.view.lying.some(({ tile }) => Math.abs((tile % now.map.width) - at.x) <= 1 && Math.abs(Math.floor(tile / now.map.width) - at.y) <= 1)
    if (lies && standing?.kind !== 'belt') return { type: 'pickUp', to, ...byHand(now) }
    return null
  }

  /** The Builders picked, when that's work for them: a building of your Team's that's hurt or going up. */
  function buildersFor(now: Known, pointer: Point): { target: KnownStanding; ids: EntityId[] } | null {
    if (!mayDo(now.me.role, 'work')) return null
    const ids = now.builders.filter((it) => selection.has(it.id)).map((it) => it.id)
    const target = ids.length ? standingUnder(now, pointer) : null
    if (!target?.seen || target.team !== now.view.you.team) return null
    const wants = target.built ? target.seen.health < target.seen.maxHealth * HURT : !buildingOf(target.kind).item
    return wants ? { target, ids } : null
  }

  /** Said when Builders are sent to a building that wants nothing, or it would look as if they couldn't repair. */
  function nothingToMend(now: Known, pointer: Point): void {
    const picked = selection.units(now.view)
    const standing = standingUnder(now, pointer)
    if (!picked.length || !picked.every((id) => now.builders.some((it) => it.id === id)) || !standing?.seen || standing.team !== now.view.you.team) return
    if (standing.built && standing.kind !== 'belt' && !buildersFor(now, pointer) && !errandFor(now, pointer)) say(`The ${buildingOf(standing.kind).name} isn't damaged`)
  }

  /** What a right-click does, and how it's shown, or null with nobody to do it. Pointing asks the same, so the pointer never promises something else. */
  function rightClickAt(now: Known, pointer: Point): { meaning: Meaning; orders: Order[] } | null {
    const { view, map } = now
    const { champion } = view.you
    const selected = selection.units(view)
    const to = place(pointer)
    if (selected.length === 0) {
      const places = now.buildings.filter((it) => selection.has(it.id) && it.kind === 'miniCore' && trainsAt(now.me, it))
      if (places.length && mayDo(now.me.role, 'rally')) return { meaning: told(to), orders: places.map((it) => ({ type: 'rally', to, at: it.id })) }
    }
    const target = under(now, pointer)
    if (target?.enemy && nobody(now)) return null
    if (target?.enemy) return { meaning: meant(now, 'attack', to, aimedAt(target, map.tile)), orders: [{ type: 'attack', target: target.id, ...units(now) }] }
    const work = hasChampion(now.me.role) ? buildersFor(now, pointer) : null
    if (work) {
      const others = selected.filter((id) => !work.ids.includes(id))
      const helps = champion !== null && others.includes(champion)
      const walks = others.filter((id) => id !== champion)
      return {
        meaning: meant(now, 'act', to, aimedAt(work.target, map.tile), helps ? [champion, ...work.ids] : work.ids),
        orders: [
          { type: 'work', target: work.target.id, units: work.ids },
          ...(helps ? [{ type: 'work', target: work.target.id } as const] : []),
          ...(walks.length ? [{ type: 'move', to, units: walks } as const] : []),
        ],
      }
    }
    const byThem = hasChampion(now.me.role) ? selected.length === 0 || (champion !== null && selected.includes(champion)) : now.hands.length > 0
    if (target?.wreck && target.team === view.you.team && (byThem || now.builders.some((it) => selection.has(it.id))) && mayDo(now.me.role, 'repair'))
      return { meaning: meant(now, 'act', to, aimedAt(target, map.tile), hands(now, to)), orders: [{ type: 'repair', targets: [target.id], ...byHand(now) }] }
    const chest = byThem && now.champion && mayDo(now.me.role, 'open') ? relicUnder(now, camera, pointer)?.relic : null
    if (chest && !chest.guarded) {
      const others = selected.filter((id) => id !== champion)
      const { x, y, id } = chest
      return {
        // the strong one takes a place, and without one the server says so
        meaning: { ...meant(now, 'open', to, { x, y, id: null, half: CHEST[chest.kind] }, [now.champion!.id]), cant: chest.kind === 'strong' && whyNoPlace(view.you.gear, view.you.relics) !== null },
        orders: [{ type: 'open', target: id }, ...(others.length ? [{ type: 'move', to, units: others } as const] : [])],
      }
    }
    const errand = byThem && now.hands.length ? errandFor(now, pointer) : null
    if (!errand && nobody(now)) return null
    if (!errand) return { meaning: meant(now, 'move', to, null), orders: [{ type: 'move', to, ...units(now) }] }
    // Builders are asked together, and those not needed stay where they are
    const others = hasChampion(now.me.role) ? selected.filter((id) => id !== champion) : []
    return {
      meaning: meant(now, 'act', to, errandAt(now, errand, to), hands(now, to)),
      orders: others.length ? [errand, { type: 'move', to, units: others }] : [errand],
    }
  }

  /** The building, or the nearest of what's lying there. */
  function errandAt(now: Known, errand: Order, to: Point): OrderTarget | null {
    const standing = 'target' in errand ? now.buildings.find((it) => it.id === errand.target) : undefined
    if (standing) return aimedAt(standing, now.map.tile)
    const { width, tile } = now.map
    const lying = now.view.lying.map((it) => ({ x: ((it.tile % width) + 0.5) * tile, y: (Math.floor(it.tile / width) + 0.5) * tile }))
    const nearest = lying.sort((a, b) => Math.hypot(a.x - to.x, a.y - to.y) - Math.hypot(b.x - to.x, b.y - to.y))[0]
    return nearest ? { ...nearest, id: null, half: tile / 2 } : null
  }

  /** Into a building of your Team's, if it has a use for it. */
  function putInto(now: Known, standing: KnownStanding | null, item: Item, count: number): boolean {
    if (!standing?.seen || standing.team !== now.view.you.team || !standing.built) return false
    if (mayHandIn(now.me.role, standing, item)) {
      send({ type: 'trade', target: standing.id, item, count, into: true, ...byHand(now) })
      return true
    }
    say(`The ${buildingOf(standing.kind).name} has no use for ${ITEM_NAMES[item]}`, true)
    return false
  }

  /** While its Hero stands there recalling, a click on a crossing's flag of its Team sends it there instead of home. */
  function recallTo(now: Known, at: Point, within: number): boolean {
    const flag = flagToRecall(now, at, within)
    if (flag) send({ type: 'recall', flag: flag.tile })
    return flag !== null
  }

  function removeUnder(now: Known, pointer: Point): void {
    if (!removed) return
    const standing = standingUnder(now, pointer)
    if (!standing) {
      const wreck = under(now, pointer)
      if (!wreck?.wreck || wreck.team !== now.view.you.team || removed.has(wreck.id)) return
      removed.add(wreck.id)
      send({ type: 'clearWreck', target: wreck.id })
      return
    }
    if (standing.owner !== now.view.you.player || removed.has(standing.id)) return
    removed.add(standing.id)
    send({ type: 'remove', target: standing.id })
  }

  function putDown(now: Known, placing: Placing, at: Point, several: boolean): void {
    const piece = preview(now, placing, at)[0]!
    const why = piece.why ?? (buildingOf(placing.kind).item ? null : whyShort(now.view.you.gold, now.view.base, priceOf(now.me.picks, placing.kind)))
    if (why) return say(why, true)
    send({ type: 'build', kind: placing.kind, first: { x: piece.x, y: piece.y }, dir: placing.dir, ...(piece.set ? { set: piece.set } : {}), ...byHand(now) })
    if (several) return
    mode = null
    menu = null
  }

  function layLine(now: Known, placing: Placing): void {
    const { path } = placing
    if (!path) return
    const pieces = preview(now, placing, { x: 0, y: 0 })
    // what's sent is the drag: the server works out the same line from it
    if (pieces.some((piece) => !piece.why)) send({ type: 'line', kind: placing.kind, path, turn: turnNow(placing), ...byHand(now) })
    else if (pieces[0]?.why) say(pieces[0].why, true)
    placing.path = null
    placing.turnedInDrag = false
    // the last of them is out of hand
    const { item } = buildingOf(placing.kind)
    if (item && pieces.filter((piece) => !piece.why).length >= (now.view.you.inventory[item] ?? 0)) mode = null
  }

  /** Whether there's a teammate to ask, and it's said if there isn't. */
  function mayAsk(now: Known, need: Need | null): boolean {
    const why = whyNotAsk(now.view.players, now.me, need)
    if (why) say(why, true)
    return !why
  }
  function askDefense(to: Point, standing: KnownStanding | null | undefined): void {
    const now = playing()
    if (!now || !mayAsk(now, null)) return
    send(standing?.team === now.view.you.team ? { type: 'askDefense', to, at: standing.id } : { type: 'askDefense', to })
  }

  const controls = {
    /** Whether an Order that depends only on its type is your Role's. */
    may: (type: Parameters<typeof mayDo>[1]): boolean => mayDo(known()?.me.role ?? null, type),
    /** Asks teammates for one thing: `count` is as many as it takes in all, or how many more when it's for nothing in particular. */
    askFor(need: Need, count: number, purpose: Purpose | null): void {
      const now = playing()
      if (now && mayAsk(now, need)) send({ type: 'ask', need, count, for: purpose })
    },
    /** Asks for everything that's missing of a price. */
    askForAll(price: Price, purpose: Purpose): void {
      const now = playing()
      if (!now) return
      const orders = ordersToAsk(now, price, purpose)
      if (!orders.length) {
        const [need] = shortOf(price, now.view.you.gold, now.view.base)
        if (need) mayAsk(now, need)
        else say('You have the gold and goods for that')
      }
      for (const order of orders) send(order)
    },
    unask(requests: readonly number[]): void {
      if (playing()) for (const request of requests) send({ type: 'unask', request })
    },
    /** The place on the map under the pointer. */
    placeAt: (pointer: Point): Point => place(pointer),
    signal(kind: SignalKind, to: Point): void {
      if (playing()) send({ type: 'signal', kind, to })
    },
    /** Alt-click: help here, or with the building or Belt line under it now. It's asked for when that's called, on letting go. */
    helpAt(pointer: Point): () => void {
      const now = playing()
      if (!now) return () => {}
      const thing = under(now, pointer)
      const own = thing && !thing.wreck && thing.team === now.view.you.team ? now.buildings.find((it) => it.id === thing.id) : undefined
      const to = place(pointer)
      const standing = own ?? standingUnder(now, pointer)
      return () => askDefense(to, standing)
    },
    minimapHelpAt(to: Point): () => void {
      const now = playing()
      if (!now) return () => {}
      const tile = tileUnder(now.map, to)
      const standing = onGrid(now.map, tile) ? now.standingOn(indexOf(now.map, tile)) : null
      return () => askDefense(to, standing)
    },
    mode: (): Mode => mode,
    mark: (): Mark | null => mark,
    /** The last change of formation, for the mark on the ground. */
    formed: (): Formed | null => formed,
    /** The line being drawn. */
    line: (): DrawnLine | null => drawing.line(),
    menu: (): MenuName | null => menu,
    /** The bottom panel that's up: never one that isn't this Player's. */
    panel(): Branch {
      const now = known()
      const may = panelsFor(now && roleOf(now.view))
      return may.includes(panel) ? panel : may[0]!
    },
    /** A menu that belongs to another panel closes, so that its letters aren't left on out of sight. */
    showPanel(to: Branch): void {
      panel = to
      if (menu && (panelOfMenu(menu) ?? to) !== to) menu = null
    },
    /** The part of the bar of buildings that's showing. */
    group: (): GroupId => group,
    showGroup(to: GroupId): void {
      controls.showPanel('engineer')
      group = to
      menu = GROUPS[to].menu
    },
    treeOpen: (): boolean => treeOpen,
    shopOpen: (): boolean => shopOpen,
    /** The building whose inside is open: one of your Team's, picked alone, that holds things. */
    opened(): Seen | null {
      const now = playing()
      if (!now) return null
      const ids = selection.ids()
      const picked = ids.length === 1 ? now.byId.get(ids[0]!) : undefined
      return picked && holdsThings(picked) ? picked : null
    },
    toggleTree(open = !treeOpen): void {
      treeOpen = open && playing() !== null
      if (treeOpen) shopOpen = false
    },
    toggleShop(open = !shopOpen): void {
      const now = playing()
      if (open && now && !mayDo(now.me.role, 'buyGear')) return
      shopOpen = open && now !== null
      if (shopOpen) treeOpen = false
    },
    reset(): void {
      mode = null
      menu = null
      panel = 'hero'
      group = 'machines'
      treeOpen = false
      shopOpen = false
      removed = null
      drawing.cancel()
      steering = null
      mark = null
    },
    /** Esc: the nearest thing open. False if there was nothing, and only having your Champion picked is nothing. */
    cancel(): boolean {
      if (drawing.cancel()) return true
      if (treeOpen) treeOpen = false
      else if (shopOpen) shopOpen = false
      else if (mode) {
        mode = null
        removed = null
      } else if (menu) menu = null
      else if (selection.ids().some((id) => id !== known()?.view.you.champion) || selection.spot()) selection.set([])
      else return false
      return true
    },
    toggleMenu(name: MenuName): void {
      // an open building shows the inventory already, so this closes both
      if (name === 'items' && menu === null && controls.opened()) {
        selection.set([])
        return
      }
      const on = panelOfMenu(name)
      const now = known()
      if (name === 'items' && now && !mayDo(now.me.role, 'trade')) return
      if (on && now && !panelsFor(roleOf(now.view)).includes(on)) return
      menu = menu === name ? null : name
      if (on) controls.showPanel(on)
      if ((menu === 'build' || menu === 'factory') && GROUPS[group].menu !== menu) group = FIRST_GROUP[menu]
      if (mode?.aim === 'place') mode = null
    },
    startPlace(kind: BuildingKind, set: Product | null = null): void {
      const now = playing()
      if (!now) return
      if (!mine(now, { type: 'build', kind, first: { x: 0, y: 0 }, dir: 0 })) return
      const locked = whyLocked(now.me.picks, kind)
      if (locked) return say(locked, true)
      if (mode?.aim === 'place' && mode.placing.kind === kind && mode.placing.set === set) {
        mode = null
        return
      }
      const { item, name } = buildingOf(kind)
      if (item && !now.view.you.inventory[item]) {
        menu = 'items'
        mode = null
        return say(`You carry no ${name}s. Make some here, beside your Core or a Mini-Core`, true)
      }
      mode = { aim: 'place', placing: startPlacing(kind, set) }
      menu = null // out of the way of the map it goes on
    },
    /** Clicked in the inventory: what can stand on the map is set down, and the rest goes in a building. */
    takeInHand(item: Item): void {
      if (!playing()) return
      const kind = placedBy(item)
      if (kind) return controls.startPlace(kind)
      mode = { aim: 'put', item }
      menu = null
    },
    /** Let go over the map: onto a building, or onto the ground if it can stand there. */
    dropAt(item: Item, count: number, pointer: Point): void {
      const now = playing()
      if (!now) return
      const kind = placedBy(item)
      if (!kind) {
        const into = standingUnder(now, pointer)
        if (putInto(now, into, item, count)) show(meant(now, 'act', place(pointer), aimedAt(into!, now.map.tile), hands(now, place(pointer))))
        return
      }
      const placing = startPlacing(kind)
      extendDrag(now, placing, place(pointer))
      layLine(now, placing)
    },
    make(kind: BuildingKind, count: number): void {
      if (playing()) send({ type: 'make', kind, count })
    },
    startRally(): void {
      const now = playing()
      if (now && mine(now, { type: 'rally', to: { x: 0, y: 0 } })) mode = { aim: 'rally' }
    },
    startRemove(): void {
      const now = playing()
      if (now && mine(now, { type: 'remove', target: 0 as EntityId })) mode = { aim: 'remove' }
    },
    train(kind: BodyKind, several: boolean): void {
      const now = playing()
      if (!now || !mine(now, { type: 'train', kind })) return
      const offer = offersFor(now).find((it) => it.menu === 'army' && it.kind === kind)
      const why = offer?.locked ?? offer?.short
      if (why) return say(why, true)
      const place = now.buildings.find((it) =>
        selection.has(it.id) && it.built && buildingOf(it.kind).trains && trainsAt(now.me, it))
      for (let i = 0; i < (several ? SEVERAL : 1); i++) send(place ? { type: 'train', kind, at: place.id } : { type: 'train', kind })
    },
    /** The next one for this kind, from anywhere. */
    upgrade(kind: UnitKind): void {
      const now = playing()
      if (!now) return
      const why = whyNotUpgrade(upgraderFrom(now), kind)
      if (why) say(why, true)
      else send({ type: 'upgrade', kind })
    },
    /** For what the next upgrade of a kind is short of. */
    askUpgrade(kind: UnitKind): void {
      const now = playing()
      if (!now) return
      const upgrader = upgraderFrom(now)
      const next = nextUpgrade(upgrader.upgrades, kind)
      const locked = whyUntrainable(upgrader.picks, kind, null)
      if (!next || locked) return say(locked ?? 'They have every upgrade', true)
      controls.askForAll(upgradePrice(next), { type: 'upgrade', kind, which: boughtOf(upgrader.upgrades, kind) })
    },
    /** Shift and a kind's number, while the list is open. False if it means something else. */
    upgradeDigit(digit: number): boolean {
      const now = playing()
      const kind = now && menu === 'army' && !treeOpen && !shopOpen ? kindAt(roleOf(now.view), digit) : null
      if (!kind || !isUnitKind(kind)) return false
      controls.upgrade(kind)
      return true
    },
    /** R: turns what's being placed, and otherwise it's the ultimate. */
    pressR(pointer: Point | null): void {
      const now = playing()
      if (!now) return
      if (mode?.aim === 'place') turnPlacing(now, mode.placing, pointer && place(pointer))
      else controls.castAt('r', pointer)
    },
    /** A letter of a menu. False if it isn't one. */
    letter(key: string, several: boolean): boolean {
      const now = playing()
      if (!now) return false
      const offers = offersFor(now).filter((offer) => offer.key === key)
      const inMenu = menu ? offers.find((offer) => offer.menu === menu && !offer.locked) : undefined
      const opens = MENU_KEYS[key]
      if (!inMenu && opens === 'army' && now.me.role === 'engineer') {
        controls.train('builder', several)
        return true
      }
      // a Hero builds nothing, so B is for going home
      if (!inMenu && opens === 'build' && now.me.role === 'hero') {
        controls.recall()
        return true
      }
      if (!inMenu && opens) {
        controls.toggleMenu(opens)
        return true
      }
      if (!inMenu && key === WALL_KEY) {
        controls.startPlace('wall')
        return true
      }
      const offer = inMenu ?? offers.find((it) => !it.only)
      if (!offer) return false
      if (offer.menu === 'army') controls.train(offer.kind, several)
      else controls.startPlace(offer.kind)
      return true
    },
    rightClick(pointer: Point): void {
      const now = playing()
      if (!now) return
      if (mode) {
        mode = null
        removed = null
        return
      }
      const click = rightClickAt(now, pointer)
      if (!click) return
      const { meaning, orders } = click
      for (const order of orders) send(order)
      show(meaning)
      nothingToMend(now, pointer)
      if (meaning.kind !== 'move' || meaning.cant) return
      beginLine(now, 'move', pointer, meaning.clicked)
      // several draw a line with the button held, and one is steered
      if (meaning.goes.length === 1) steering = { goes: [...meaning.goes], since: performance.now(), sent: performance.now(), to: null }
    },
    minimapRightClick(to: Point): void {
      const now = playing()
      if (!now) return
      if (mode) {
        mode = null
        return
      }
      if (nobody(now)) return
      const core = now.buildings.find((it) => it.kind === 'core' && it.team !== now.view.you.team)
      const onCore = core !== undefined && Math.max(Math.abs(to.x - core.x), Math.abs(to.y - core.y)) <= buildingOf(core.kind).size * now.map.tile
      if (onCore) send({ type: 'attack', target: core.id, ...units(now) })
      else send({ type: 'move', to, ...units(now) })
      show(meant(now, onCore ? 'attack' : 'move', to, onCore ? aimedAt(core, now.map.tile) : null))
    },
    /** True if the click was for aiming, and so isn't for looking round the map. */
    minimapClick(to: Point): boolean {
      const now = playing()
      if (!now) return false
      if (!mode && recallTo(now, to, now.map.width * now.map.tile * MINIMAP_NEAR)) return true
      if (mode?.aim === 'attackMove') {
        attackMove(now, to)
        return true
      }
      if (mode?.aim !== 'rally') return false
      send({ type: 'rally', to })
      mode = null
      return true
    },
    /** True if the press was used up by aiming or placing, and so doesn't start a selection. */
    press(pointer: Point, several: boolean): boolean {
      const now = playing()
      if (!now) return false
      const to = place(pointer)
      if (!mode) return recallTo(now, to, FLAGS.reach)
      switch (mode.aim) {
        case 'cast':
          cast(mode.by, to)
          break
        case 'rally':
          send({ type: 'rally', to })
          show(told(to))
          if (!several) mode = null
          break
        case 'remove':
          removed = new Set()
          removeUnder(now, pointer)
          break
        case 'place': {
          const { placing } = mode
          if (!buildingOf(placing.kind).line) putDown(now, placing, to, several)
          else {
            placing.path = null
            extendDrag(now, placing, to)
          }
          break
        }
        case 'put': {
          const into = standingUnder(now, pointer)
          if (putInto(now, into, mode.item, TUNING.inventory.holds)) {
            show(meant(now, 'act', to, aimedAt(into!, now.map.tile), hands(now, to)))
            if (!several) mode = null
          }
          break
        }
        case 'attackMove': {
          const target = under(now, pointer)
          if (!target?.enemy) {
            attackMove(now, to)
            beginLine(now, 'attackMove', pointer, to)
          } else {
            send({ type: 'attack', target: target.id, ...units(now) })
            show(meant(now, 'attack', to, aimedAt(target, now.map.tile)))
            mode = null
          }
        }
      }
      return true
    },
    drag(pointer: Point): void {
      const now = playing()
      if (!now) return
      drawing.drag(pointer, place(pointer), performance.now())
      if (mode?.aim === 'remove') removeUnder(now, pointer)
      else if (mode?.aim === 'place' && mode.placing.path) extendDrag(now, mode.placing, place(pointer))
    },
    release(): void {
      removed = null
      const now = playing()
      if (steering?.to && now) {
        const { goes, to } = steering
        send({ type: 'move', to, units: goes })
        // it's been shown already, so it only fades
        mark = { ...meant(now, 'move', to, null, goes), since: performance.now() - STEER_AFTER_MS, held: false, after: true }
      }
      steering = null
      const line = drawing.line()
      drawing.cancel()
      if (now && line) {
        const going = selection.units(now.view)
        if (marchers(now, going, line.type).length) send(orderFor(line, going))
      }
      if (now && mode?.aim === 'place' && mode.placing.path) layLine(now, mode.placing)
    },
    /** The window lost the mouse half way. */
    dropLine(): void {
      drawing.cancel()
      steering = null
    },
    /** Each frame that the right button is down: sends the one Unit it moves after the pointer, no more often than asked. */
    steer(pointer: Point, { every, shown }: Hold): void {
      const now = playing()
      const at = performance.now()
      if (!now || !steering || at - steering.since < STEER_AFTER_MS) return
      const goes = steering.goes.filter((id) => now.byId.has(id))
      if (goes.length === 0) return
      const to = place(pointer)
      steering.to = to
      const due = every !== 'release' && at - steering.sent >= every
      if (due) {
        steering.sent = at
        send({ type: 'move', to, units: goes })
      }
      if (due || shown === 'follows') mark = { ...meant(now, 'move', to, null, goes), since: at, held: true, after: false }
    },
    /** What a right-click here would mean. Null while something's being aimed, and with nothing to ask. */
    meaning(pointer: Point): Meaning | null {
      const now = playing()
      return now && !mode ? (rightClickAt(now, pointer)?.meaning ?? null) : null
    },
    selectAt(pointer: Point, add: boolean): void {
      const now = playing()
      if (!now) return
      const thing = under(now, pointer)
      if (!thing) {
        if (!add) selection.setSpot(spotAt(now, place(pointer)))
        return
      }
      const mine = thing.wreck ? thing.team === now.view.you.team : thing.owner === now.view.you.player
      const clicked = performance.now()
      if (thing.wreck && mine && lastClick.kind === `wreck ${thing.kind}` && clicked - lastClick.at < DOUBLE_CLICK_MS) {
        selection.wrecksLike(now.view, thing.kind, camera)
        follow(now)
        return
      }
      if (mine && lastClick.kind === thing.kind && clicked - lastClick.at < DOUBLE_CLICK_MS) selection.sameKind(now.view, thing.kind, camera)
      else if (add && mine) selection.toggle(thing.id)
      else selection.set([thing.id])
      lastClick = { kind: thing.wreck ? `wreck ${thing.kind}` : thing.kind, at: clicked }
      follow(now)
      if (add || thing.kind !== 'core' || thing.team !== now.view.you.team) return
      const opens = coreOpens(roleOf(now.view))
      if (opens === 'shop') controls.toggleShop(true)
      else if (opens === 'army') menu = 'army'
    },
    selectBox(from: Point, to: Point, add: boolean): void {
      const now = playing()
      if (!now) return
      selection.box(now.view, camera, from, to, add)
      follow(now)
    },
    selectChampion(): void {
      const now = playing()
      if (!now) return
      selection.champion(now.view)
      controls.showPanel('hero')
    },
    /** 1: your Champion, or what you have for one. */
    selectFirst(): void {
      const role = known()?.me.role ?? null
      if (role === 'army') controls.selectArmy()
      else if (role === 'engineer') controls.selectBuilders()
      else controls.selectChampion()
    },
    selectArmy(): void {
      const now = playing()
      if (!now) return
      selection.army(now.view)
      controls.showPanel('army')
    },
    selectBuilders(): void {
      const now = playing()
      if (!now) return
      selection.builders(now.view)
      controls.showPanel('engineer')
    },
    /** One kind of your army, wherever they are. */
    selectKind(kind: BodyKind): void {
      const now = playing()
      if (now) selection.kind(now.view, kind)
    },
    /** From the panel: one place that trains, with the list of what it can. The same again closes it. */
    openPlace(id: EntityId): void {
      if (!playing()) return
      const close = menu === 'army' && selection.has(id)
      selection.set([id])
      controls.showPanel('army')
      menu = close ? null : 'army'
    },
    /** A number with the army's panel up: a saved group, or else one kind of Unit. False if it means something else. */
    armyDigit(digit: number): boolean {
      const now = playing()
      if (!now || controls.panel() !== 'army' || treeOpen || shopOpen) return false
      const role = roleOf(now.view)
      const kind = kindAt(role, digit)
      if (selection.pickGroup(now.view, digit)) follow(now)
      else if (digit === armyNumber(role)) controls.selectArmy()
      else if (!kind) return false
      else if (now.view.entities.some((it) => it.owner === now.view.you.player && it.kind === kind)) selection.kind(now.view, kind)
      else say(`You have no ${bodyOf(kind).name}s`, true)
      return true
    },
    savedGroup(number: number, save: boolean): void {
      const now = playing()
      if (!now) return
      if (save) {
        if (selection.saveGroup(now.view, number)) say(`Saved as group ${number}`)
        else if (selection.dropGroup(number)) say(`Group ${number} is gone`)
        return
      }
      selection.pickGroup(now.view, number)
      follow(now)
    },
    startAttackMove(): void {
      const now = playing()
      if (!now) return
      const fighters = selection.units(now.view).filter((id) => bodyRole(now.byId.get(id)!.kind) !== 'builder')
      if (fighters.length === 0) selection.army(now.view)
      // without an army it's your Champion's, picked or not, as moving is
      if (selection.units(now.view).length === 0 && now.champion) selection.set([now.champion.id])
      if (selection.units(now.view).length) mode = { aim: 'attackMove' }
      else say('You have no Units', true)
    },
    stop(): void {
      const now = playing()
      if (now && !nobody(now)) send({ type: 'stop', ...units(now) })
      mode = null
    },
    hold(): void {
      const now = playing()
      if (now && !nobody(now)) send({ type: 'hold', ...units(now) })
      mode = null
    },
    /** Your Champion, home. */
    recall(): void {
      const now = playing()
      if (!now || !mine(now, { type: 'recall' })) return
      mode = null
      const wait = now.view.you.recallReady - now.view.tick
      if (!now.champion) say('Your Champion is down', true)
      else if (wait > 0) say(`Recall is ready in ${Math.ceil(wait / TICKS_PER_SECOND)}s`, true)
      else send({ type: 'recall' })
    },
    /** H. False with none of your Army Units selected or a menu open, when it means something else. */
    holdKey(): boolean {
      const now = playing()
      if (!now || menu || soldiersIn(now.view, selection.has).length === 0) return false
      controls.hold()
      return true
    },
    /** For the army Units picked, or all of them. Choosing one brings them Together too. */
    form(formation: FormationKind): void {
      const now = playing()
      if (!now) return
      const all = formersIn(now.view, selection.has)
      const units = all.map((it) => it.id)
      if (!units.length || all.every((it) => it.formation === formation && it.together)) return
      send({ type: 'formation', formation, together: true, units })
      formed = { sign: formation, units, since: performance.now() }
    },
    /** Free only if they're all Together, so that a mixed group comes Together first. */
    toggleTogether(): void {
      const now = playing()
      if (!now) return
      const all = formersIn(now.view, selection.has)
      const units = all.map((it) => it.id)
      if (!units.length) return
      const together = !all.every((it) => it.together)
      send({ type: 'formation', together, units })
      formed = { sign: together ? 'together' : 'free', units, since: performance.now() }
    },
    /** Z, X, C and F. False when they mean something else: with no army Units picked, or for whoever is building. */
    formationKey(key: string): boolean {
      const now = playing()
      const to = now && formsWith(now.view, selection.has, key)
      if (!to || menu === 'build' || menu === 'factory' || mode?.aim === 'place' || mode?.aim === 'remove') return false
      if (menu === 'army' && offersFor(now).some((offer) => offer.menu === menu && offer.key === key && !offer.locked)) return false
      if (to === 'together') controls.toggleTogether()
      else controls.form(to)
      return true
    },
    /** From a key: at the pointer, at once. */
    castAt(by: Slot | GearButton, pointer: Point | null): void {
      const now = playing()
      if (!now || notReady(now, by)) return
      const ability = abilityOf(now.view, by)
      // with the pointer off the map, ask where
      if (ability && ABILITIES[ability].aimed && !pointer) mode = { aim: 'cast', by }
      else cast(by, pointer ? place(pointer) : { x: 0, y: 0 })
    },
    /** From its button: those that go somewhere ask where first. */
    castButton(by: Slot | GearButton): void {
      const now = playing()
      if (!now || notReady(now, by)) return
      const ability = abilityOf(now.view, by)
      if (ability && ABILITIES[ability].aimed) mode = { aim: 'cast', by }
      else cast(by, { x: 0, y: 0 })
    },
    /** Shift and a letter. False without Gear that uses it, so that the letter means what it always does. */
    gearLetter(key: string, pointer: Point | null): boolean {
      const now = playing()
      const button = (Object.keys(GEAR_KEYS) as GearButton[]).find((it) => GEAR_KEYS[it] === key)
      if (!now || !button || !abilityOf(now.view, button)) return false
      controls.castAt(button, pointer)
      return true
    },
  }
  return controls
}

export type Controls = ReturnType<typeof createControls>

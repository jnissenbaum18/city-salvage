// The Army's: a square for each kind of Unit you have, the orders, every place that trains, and the list of what can be trained.

import type { EntityId } from '../sim/basics.ts'
import { GOODS } from '../sim/content/items.ts'
import { bodyOf, type BodyKind } from '../sim/content/kinds.ts'
import type { Known } from '../sim/shared/known.ts'
import { boughtOf } from '../sim/shared/upgrades.ts'
import type { Seen, View } from '../sim/view.ts'
import { createArmyAbilities } from './army-abilities.ts'
import { offersFor, TRAIN_KEYS } from './commands.ts'
import type { Controls } from './controls.ts'
import { createPanel, el, type Child } from './dom.ts'
import { FORMATION_KEYS, formationState, formationTiles } from './formations.ts'
import { bodyRole, ownerLook } from './look.ts'
import { armyNumber, numberOf, roleOf } from './panels.ts'
import { costRow, itemIcon, keyOf, meter, picture, sign, tile } from './pieces.ts'
import { askButton, askState } from './requests.ts'
import type { Selection } from './selection.ts'
import { isSimple } from './stamps.ts'
import { soldiersIn } from './stance.ts'
import { bodyPicture, type Sign } from './talent-icons.ts'
import { doing, problem, tipped } from './tips.ts'
import { nextOut, placesToTrain, type TrainingEntry } from './training.ts'
import { upgradeMark, upgradeOffers, upgradeState, upgradeTile } from './upgrades.ts'

/** One kind of your army: how many, how many of them are picked, and how much of their health is left, 0 to 1. */
export type Troop = { kind: BodyKind; count: number; picked: number; health: number }

export function troopsOf(view: View, has: (id: EntityId) => boolean): Troop[] {
  const army = view.entities.filter((it) => it.owner === view.you.player && bodyRole(it.kind) === 'army')
  return TRAIN_KEYS.flatMap(({ kind }) => {
    const those = army.filter((it) => it.kind === kind)
    const sum = (of: (it: Seen) => number): number => those.reduce((all, it) => all + of(it), 0)
    return those.length ? [{ kind, count: those.length, picked: those.filter((it) => has(it.id)).length, health: sum((it) => it.health) / sum((it) => it.maxHealth) }] : []
  })
}

type Uses = { deck: HTMLElement; places: HTMLElement; list: HTMLElement; controls: Controls; selection: Selection; changed(): void }

export function createArmyPanel({ deck, places, list, controls, selection, changed }: Uses) {
  const showDeck = createPanel(deck)
  const showPlaces = createPanel(places)
  const showList = createPanel(list)
  const abilities = createArmyAbilities(controls, selection, changed)
  let tiles: HTMLElement[] = []
  const then = (act: (event: MouseEvent) => void) => (event: MouseEvent): void => {
    act(event)
    changed()
  }
  const counted = (count: number, kind: BodyKind): string => `${count} ${bodyOf(kind).name}${count > 1 ? 's' : ''}`

  function troops(known: Known): void {
    const { view, me } = known
    const look = ownerLook(view, view.you.team, me.id)
    const all = troopsOf(view, selection.has)
    const total = all.reduce((sum, { count }) => sum + count, 0)
    const picked = all.reduce((sum, troop) => sum + troop.picked, 0)
    const aim = controls.mode()?.aim
    // while the list is open, some letters train instead
    const menu = controls.menu()
    const taken = [...(menu ? ['h'] : []), ...(menu === 'army' ? offersFor(known).filter((offer) => offer.menu === menu && !offer.locked).map((offer) => offer.key) : [])]
    const soldiers = soldiersIn(view, selection.has)
    const holding = soldiers.length > 0 && soldiers.every((it) => it.holding)
    const forms = formationState(view, selection.has)
    const role = roleOf(view)
    const groups = selection.groups(view).map(({ group, ids }) => ({ group, count: ids.length, picked: ids.filter(selection.has).length }))
    const free = (number: number): boolean => !groups.some(({ group }) => group === number)
    if (role === 'army') abilities.update(known, menu === 'army' ? taken : [])
    showDeck([role, soldiers.length > 0, groups, holding, forms, all.map((troop) => ({ ...troop, health: Math.round(troop.health * 50) })), aim, taken, look, view.you.upgrades, isSimple()], () => {
      const howMany = (some: number, of: number): HTMLElement => el('b', 'count', some > 0 && some < of ? `${some}/${of}` : String(of))
      const order = (name: string, icon: Sign, key: string, about: string, on: boolean, act: () => void, off = false): HTMLElement =>
        tipped(tile(`order ${on ? 'on' : ''} ${off ? 'none' : ''}`, off ? null : then(act), sign(icon), !taken.includes(key) && keyOf(key)), name, () => [el('span', '', about), off && problem('Pick some Units first')])
      return [
        role === 'army' && abilities.row,
        el('div', 'troops',
          tipped(tile(`troop ${total ? '' : 'none'} ${total && picked === total ? 'on' : ''}`, then(() => controls.selectArmy()), sign('crowd'), keyOf(String(armyNumber(role))), howMany(picked, total)), 'Your army', () => [
            el('span', '', total ? `${total} Unit${total > 1 ? 's' : ''}` : 'None yet: train some (V)'), total > 0 && doing('Click to pick them all'),
          ]),
          ...all.map(({ kind, count, picked: some, health }) => tipped(
            tile(`troop ${some ? 'on' : ''}`, then(() => controls.selectKind(kind)), picture(bodyPicture(kind, look)), free(numberOf(role, kind)) && keyOf(String(numberOf(role, kind))), howMany(some, count), upgradeMark(boughtOf(view.you.upgrades, kind)), meter(health, health < 0.35 ? 'low' : '')),
            counted(count, kind), () => [
              el('span', '', `${Math.round(health * 100)}% health${some && some < count ? `, ${some} picked` : ''}`), el('span', '', bodyOf(kind).about ?? ''), doing('Click to pick them'),
            ])),
          ...groups.map(({ group, count, picked: some }) => tipped(
            tile(`troop ${some === count ? 'on' : ''}`, then(() => controls.savedGroup(group, false)), sign('crowd'), keyOf(String(group)), howMany(some, count)),
            `Group ${group}`, () => [el('span', '', `${count} saved`), doing(`Ctrl+${group} saves whoever is picked. With nobody picked, it clears the group`)]))),
        el('div', 'orders',
          order('Attack', 'aim', 'a', 'Go there, and fight on the way', aim === 'attackMove', () => controls.startAttackMove()),
          order('Rally', 'flag', 'y', 'Where new Units go. With a Mini-Core picked, right-click sets its own', aim === 'rally', () => controls.startRally()),
          order('Stop', 'stop', 's', 'Stop where they are', false, () => controls.stop()),
          order('Hold', 'shield', 'h', 'Keep their place, and fight only what comes in reach. Any other order ends it', holding, () => controls.hold(), soldiers.length === 0),
          ...formationTiles(forms, controls, soldiers.length ? taken : Object.keys(FORMATION_KEYS), then)),
      ]
    })
  }

  function training(known: Known): void {
    const { view, me } = known
    const sites = placesToTrain(view)
    const now = sites.map((site) => nextOut(site, me.id))
    // what moves by itself isn't a reason to build them again
    const fixed = sites.map(({ entries, ...site }, i) => [site, now[i] && [now[i].entry.kind, now[i].more, now[i].entry.left === null], selection.has(site.at)])
    showPlaces([fixed, controls.menu() === 'army', isSimple()], () => {
      tiles = sites.map((site, i) => {
        const next = now[i]
        const act = then(() => controls.openPlace(site.at))
        const on = selection.has(site.at) && controls.menu() === 'army' ? 'on' : ''
        return next
          ? tile(`place ${on}`, act, picture(bodyPicture(next.entry.kind, ownerLook(view, view.you.team, me.id))), el('i', 'rising'), next.more > 0 && el('b', 'count', `+${next.more}`))
          : tile(`place idle ${on}`, act, sign('plus'))
      })
      return tiles
    })
    sites.forEach((site, i) => {
      tiles[i]!.style.setProperty('--done', String(now[i]?.entry.done ?? 0))
      const line = ({ kind, by, training: some, left, waiting }: TrainingEntry): HTMLElement => {
        const who = by === me.id ? '' : `${view.players.find((player) => player.id === by)?.name}: `
        const all = some.length + waiting
        return el('span', 'line', picture(bodyPicture(kind, ownerLook(view, view.you.team, by))), `${who}${counted(all, kind)}${left === null ? ', waiting' : `, ${left}s`}`)
      }
      tipped(tiles[i]!, now[i] ? site.name : `${site.name}: nothing training`, () => [
        ...site.entries.map(line),
        doing(now[i] ? 'Click to train more, or cancel' : 'Click to train (V)'),
      ])
    })
  }

  function offers(known: Known): void {
    const { view, me } = known
    list.hidden = controls.menu() !== 'army'
    if (list.hidden) return
    const look = ownerLook(view, view.you.team, me.id)
    const units = offersFor(known).filter((offer) => offer.menu === 'army')
    const upgrades = upgradeOffers(known)
    const role = roleOf(view)
    showList([units, units.map(({ kind, price }) => askState(known, price, { type: 'train', kind: kind as BodyKind })), upgrades.map((it) => upgradeState(it, known)), look, isSimple()], () => units.map((offer) => {
      const { kind, price, locked, short } = offer
      const ask = (): void => controls.askForAll(price, { type: 'train', kind })
      const has = { gold: view.you.gold, goods: view.base }
      const lacks = locked ? undefined : GOODS.find((good) => view.base[good] < price[good])
      const made = tile(locked ? 'locked' : short ? 'lacks' : '', then((event) => (event.altKey && !locked ? ask() : controls.train(kind, event.shiftKey))), picture(bodyPicture(kind, look)), keyOf(offer.key), lacks && itemIcon(lacks), upgradeMark(boughtOf(view.you.upgrades, kind)))
      made.dataset['kind'] = kind
      tipped(made, bodyOf(kind).name, (): Child[] => [
        problem(locked ?? short), costRow(price, has), el('span', '', bodyOf(kind).about ?? ''),
        el('span', 'plain', `${bodyOf(kind).time}s to train. Room for ${bodyOf(kind).population}`), !locked && !short && doing('Shift: five'),
      ])
      const upgrade = upgrades.find((it) => it.kind === kind)
      const [beside, under] = upgrade ? upgradeTile(upgrade, known, look, String(numberOf(role, kind)), then((event) => (event.altKey ? controls.askUpgrade(upgrade.kind) : controls.upgrade(upgrade.kind))), controls) : [null, null]
      return el('div', 'ware pair', el('span', 'askable', made, !locked && askButton(known, price, { type: 'train', kind }, { ask, cancel: controls.unask })), beside ?? el('span'), el('span', `gold ${short || locked ? 'short' : ''}`, String(price.gold)), under ?? el('span'))
    }))
  }

  return {
    update(known: Known): void {
      troops(known)
      training(known)
      offers(known)
    },
    aiming: abilities.aiming,
  }
}

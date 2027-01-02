// What's picked, at the bottom right: how strong it is and what beats it, what it pays, a building's recipe, fire and queue,
// Wreckage to repair, an enemy building as last seen, or the patch of ground that was clicked.
// Your Champion, army and Builders have places of their own, so they're only here one at a time.

import { TICKS_PER_SECOND, type PlayerId } from '../sim/basics.ts'
import { CAMPS, GATE_GUARDS } from '../sim/content/camps.ts'
import { HERO } from '../sim/content/heroes.ts'
import { isGood, ITEM_NAMES } from '../sim/content/items.ts'
import { buildingOf, kindOf, type BuildingKind, type Kind, collectedFrom, recipeOf, type Product } from '../sim/content/kinds.ts'
import type { Order } from '../sim/orders.ts'
import type { Known } from '../sim/shared/known.ts'
import { whyNotAsk } from '../sim/shared/requests.ts'
import { inWordsOf, mayDo } from '../sim/shared/roles.ts'
import { whyNotMake } from '../sim/shared/talents.ts'
import { addPrice, priced, priceOf, repairPrice, type Price } from '../sim/shared/prices.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { Seen, View } from '../sim/view.ts'
import type { Bags } from './bags.ts'
import { queueOf, usedBy, paceText, productName, setupOf } from './commands.ts'
import type { Controls } from './controls.ts'
import { bossName } from './boss-marks.ts'
import { boostRow, matchupRow, numberRow, payFor, payForCamp, pictureOf } from './detail-rows.ts'
import { MINION } from '../sim/content/lord.ts'
import { BARRIER_SAYS, GROUND_NAMES, LAIR_SAYS, guardsSay, guardsWorth, isCamp, mayRemove, removes, whyItStays, type Spot, whyNotSetHere } from './details.ts'
import { button, createPanel, el, find, type Child } from './dom.ts'
import { bodyRole, ownerLook, sideLook } from './look.ts'
import { isBarrier } from '../sim/shared/land.ts'
import { capital, costRow, itemIcon, meter, picture, sign, tile, productIcon, recipeRow } from './pieces.ts'
import { carriedRow } from './gear-pictures.ts'
import { flagPicture, flagSays } from './flag-marks.ts'
import { areaCentre } from '../sim/map/shape.ts'
import { campTimes } from '../sim/shared/camps.ts'
import type { Selection } from './selection.ts'
import { isSimple } from './stamps.ts'
import { whatsWrong } from './stopped.ts'
import { buildingPicture } from './talent-icons.ts'
import { doing, problem, tipped } from './tips.ts'

const BARRIER_SIGN = { rocks: 'rubble', mountain: 'peaks', river: 'stream' } as const

type Uses = { controls: Controls; selection: Selection; bags: Bags; send(order: Order): void }


export function createPicked({ controls, selection, bags, send }: Uses) {
  const box = find('picked')
  const show = createPanel(box)

  function wreckage({ view, me }: Known, wrecks: Known['view']['wrecks']): Child[] {
    const ours = wrecks.filter((wreck) => wreck.team === view.you.team)
    const first = wrecks[0]!
    const face = tile('face wreck', null, picture(buildingPicture(first.kind, sideLook(first.team), first.set ?? undefined)), wrecks.length > 1 && el('b', 'count', String(wrecks.length)))
    const name = wrecks.length === 1 ? `Wreckage: ${buildingOf(first.kind).name}` : `${wrecks.length} pieces of Wreckage`
    tipped(face, name, () => [ours.length > 0 && el('span', '', mayDo(me.role, 'repair') ? 'Repair it, or clear it away' : 'Your Engineer can repair it, or clear it away')])
    if (!ours.length) return [face]
    const total = priced({ gold: 0 })
    for (const { kind } of ours) addPrice(total, repairPrice(me.picks, kind))
    const has = { gold: view.you.gold, goods: view.base }
    if (!mayDo(me.role, 'repair')) return [face]
    const repair = tile('repair', () => send({ type: 'repair', targets: ours.map((wreck) => wreck.id) }), sign('wrench'), costRow(total, has))
    const clear = removes(view) && tipped(tile('remove', () => ours.forEach((wreck) => send({ type: 'clearWreck', target: wreck.id })), sign('bin')), 'Clear away', () => [
      el('span', '', 'Wreckage gives nothing back'), doing('X clears several'),
    ])
    return [el('div', 'row', face, tipped(repair, 'Repair', () => [costRow(total, has), el('span', '', inWordsOf(me.role, 'Or right-click it with your Champion'))]), clear)]
  }

  /** What it trains and what waits. Click one of yours to cancel it, the last first. */
  function queue(at: Seen, { view }: Known): HTMLElement | null {
    const jobs = at.inside?.jobs ?? []
    if (!jobs.length) return null
    const { training, waiting } = queueOf(jobs)
    const job = (kind: Seen['kind'], by: PlayerId, id: number, note: string, text: string): HTMLElement => {
      const mine = by === view.you.player
      const made = tile(mine ? 'job' : 'job theirs', mine ? () => send({ type: 'untrain', from: at.id, job: id }) : null, pictureOf(kind, ownerLook(view, view.you.team, by)), el('b', 'count', note))
      return tipped(made, `${mine ? '' : `${view.players.find((player) => player.id === by)?.name}: `}${kindOf(kind).name}`, () => [
        el('span', '', text), mine && doing('Click to cancel, and get back what it cost'),
      ])
    }
    return el('div', 'jobs',
      ...training.map(({ kind, by, id, left }) => job(kind, by, id, `${left}s`, `${left}s left`)),
      ...waiting.map(({ kind, by, ids }) => {
        const made = job(kind, by, ids.at(-1)!, ids.length > 1 ? `×${ids.length}` : '…', `${ids.length} waiting`)
        made.classList.add('waiting')
        return made
      }))
  }

  /** What removing it gives back, and red with why while it can't go. */
  function removeButton(known: Known, entity: Seen): HTMLElement | null {
    if (!mayRemove(known.view, entity) || !removes(known.view)) return null
    const why = whyItStays(known, entity)
    const { back } = entity.inside ?? {}
    const { item, name } = buildingOf(entity.kind as Parameters<typeof buildingOf>[0])
    const price: Price | null = back ? priced(back) : null
    const whole = item !== undefined && ((entity.built ?? 1) < 1 || entity.health >= entity.maxHealth * TUNING.building.repairBelow)
    const locked = entity.inside?.lockedUntil ? Math.max(0, Math.ceil((entity.inside.lockedUntil - known.view.tick) / TICKS_PER_SECOND)) : 0
    // the server says why not, if it's clicked all the same
    const made = tile(`remove ${why ? 'lacks' : ''}`, () => send({ type: 'remove', target: entity.id }), sign('bin'),
      locked ? el('b', '', `${locked}s`) : price ? costRow(price, null) : whole ? el('span', 'cost', itemIcon(item)) : null)
    return tipped(made, `Remove the ${name}`, () => [
      problem(why),
      price ? el('span', 'gives', 'Gives back', costRow(price, null)) : whole ? el('span', '', `The ${name} goes back in your Backpack`) : el('span', '', 'Gives nothing back'),
      doing('X removes several'),
    ])
  }

  /** With Roles: some more of what a teammate's machine makes, from whoever runs it. */
  function askMore({ view, me }: Known, it: Seen): HTMLElement | null {
    const { kind, team, built = 1 } = it
    const item = kindOf(kind).shape === 'building' && team === view.you.team && built >= 1 ? recipeOf(setupOf(it))?.item : undefined
    if (me.role === null || !item || !isGood(item) || whyNotAsk(view.players, me, item)) return null
    const { goods } = TUNING.requests.some
    return tipped(button('request', () => controls.askFor(item, goods, null), sign('shout')), `Ask your Team for ${goods} ${ITEM_NAMES[item]}`)
  }

  /** An enemy building out of sight: what it is, and nothing of how it's doing. */
  function recalled(known: Known, { kind, team, built }: View['remembered'][number]): Child[] {
    const stats = buildingOf(kind)
    const face = tipped(tile('face recalled', null, pictureOf(kind, sideLook(team)), sign('eye')), `Enemy ${stats.name}`, () => [
      el('span', '', "As your Team last saw it. It's out of sight now"), !built && el('span', '', 'It was still going up'), el('span', '', stats.about ?? ''),
    ])
    return [el('div', 'row', face, payFor(known.view, kind)), matchupRow(known, kind, team)]
  }

  /** Part of the map: what it's for. */
  function ground(known: Known, { tile: at, is }: Spot): Child[] {
    const { view, me, map } = known
    const flag = view.flags?.find(({ tile: on }) => on === at)
    if (flag) return [el('div', 'row', tipped(tile('face', null, flagPicture(flag, flag.owner === view.you.team)), 'Camp', () => flagSays(flag, known)))]
    const look = ownerLook(view, view.you.team, me.id)
    if (isCamp(is) || is === 'thorns') {
      const members = isCamp(is) ? CAMPS[is] : GATE_GUARDS
      const kinds = [...new Set(members)]
      const face = tipped(tile('face', null, isCamp(is) ? pictureOf(kinds[0]!, sideLook(null)) : sign('thorn')), isCamp(is) ? 'Camp' : GROUND_NAMES.thorns, () => [
        el('span', '', guardsSay(members)),
        el('span', '', isCamp(is) ? (view.flags ? 'Clear it for good: your Team sees round its flag' : `They come back ${TUNING.monsters.campBack}s after it's cleared, if nobody is near`) : BARRIER_SAYS.thorns),
      ])
      return [el('div', 'row', face, el('div', 'jobs', ...kinds.map((kind) => tipped(
        tile('job', null, pictureOf(kind, sideLook(null)), el('b', 'count', String(members.filter((it) => it === kind).length))), kindOf(kind).name))), payForCamp(guardsWorth(members, view.flags ? campTimes(map, areaCentre(map, { x: at % map.width, y: Math.floor(at / map.width), w: 1, h: 1 })).xp : 1)))]
    }
    if (is === 'lair') return [el('div', 'row', tipped(tile('face', null, pictureOf(MINION, sideLook(null))), GROUND_NAMES.lair, () => LAIR_SAYS.map((line) => el('span', '', line))))]
    if (isBarrier(is)) return [el('div', 'row', tipped(tile('face', null, sign(BARRIER_SIGN[is])), GROUND_NAMES[is], () => [el('span', '', BARRIER_SAYS[is])]))]
    const kind = 'collector'
    const gets = collectedFrom(is)
    const item = gets === 'gold' ? null : gets
    const { name, about } = buildingOf(kind)
    const contested = view.land.find((it) => it.tile === at)?.contested === true
    const face = tipped(tile('face', null, productIcon(gets)), GROUND_NAMES[is], () => [
      el('span', '', 'It never runs out'),
      contested && el('span', '', 'Either Team can build beside it, with no base there'),
      item && el('span', '', `For: ${usedBy(item).join(', ')}`),
    ])
    const user = tile('', removes(view) ? () => controls.startPlace(kind, gets) : null, picture(buildingPicture(kind, look, gets)))
    tipped(user, name, () => [costRow(priceOf(me.picks, kind), { gold: view.you.gold, goods: view.base }), el('span', '', inWordsOf(me.role, about ?? '')), problem(whyNotMake(me.picks, gets)), removes(view) && doing('Click to place one')])
    const made = tipped(tile('small-item', null, productIcon(gets)), capital(productName(gets)), () => [el('span', '', paceText(gets))])
    return [el('div', 'row uses', face, sign('reach'), user, sign('reach'), made, tipped(el('span', 'endless', '∞'), 'It never runs out'))]
  }

  /** What it can make or collect, one at a time, for its owner to pick. Anyone else sees the one it's on. */
  function picker(known: Known, entity: Seen): Child {
    const { view, me } = known
    const { sets } = buildingOf(entity.kind as BuildingKind)
    if (!sets || entity.team !== view.you.team) return null
    const now = entity.set ?? null
    const about = (made: Product): Child[] => {
      const next = made === 'gold' ? [] : usedBy(made)
      return [recipeRow(made), el('span', 'plain', paceText(made)), next.length > 0 && el('span', '', `For: ${next.join(', ')}`)]
    }
    if (entity.owner !== view.you.player || !mayDo(me.role, 'set'))
      return now && el('div', 'picker', tipped(tile('on', null, productIcon(now)), capital(productName(now)), () => about(now)))
    return el('div', 'picker', ...sets.map((made) => {
      const on = made === now
      const locked = whyNotMake(me.picks, made)
      const why = on ? null : locked ?? whyNotSetHere(known, entity, made)
      // the server says why not, if it's clicked all the same
      const button = tile(on ? 'on' : locked ? 'locked' : why ? 'lacks' : '', on ? null : () => send({ type: 'set', target: entity.id, make: made }), productIcon(made))
      button.dataset['set'] = made
      return tipped(button, capital(productName(made)), () => [problem(why), ...about(made), !on && !why && doing(entity.kind === 'collector' ? 'Click to collect this' : 'Click to make this')])
    }))
  }

  function one(known: Known, entity: Seen): Child[] {
    const { view } = known
    const stats = kindOf(entity.kind)
    const owner = view.players.find((player) => player.id === entity.owner)
    const enemy = entity.team !== null && entity.team !== view.you.team
    const mine = entity.owner === view.you.player
    const going = entity.built !== undefined && entity.built < 1
    const wrong = stats.shape === 'building' && entity.team === view.you.team && !going ? whatsWrong(entity) : null
    const share = entity.health / entity.maxHealth
    const { hero } = owner ?? {}
    const helps = mayDo(known.me.role, 'work')
    const face = tipped(tile('face', null, pictureOf(entity.kind, ownerLook(view, entity.team, entity.owner))), `${mine || !owner ? (enemy ? 'Enemy ' : '') : `${owner.name}'s `}${entity.kind === 'bigMonster' ? bossName(view, 'bigMonster') : stats.name}`, () => [
      owner && hero === entity.kind && el('span', '', `Level ${owner.level}. ${HERO[hero].about}`),
      going && el('span', '', `${Math.round(entity.built! * 100)}% built${helps ? inWordsOf(known.me.role, '. Right-click it with your Champion to help') : ''}`),
      el('span', '', inWordsOf(known.me.role, stats.about ?? '')),
      helps && !going && !enemy && stats.shape === 'building' && share < 0.97 && doing(`Right-click it with ${known.me.role === null ? 'a Builder or your Champion' : 'one of your Builders'} to repair it`),
    ])
    const bar = going ? meter(entity.built!, 'going') : meter(share, enemy ? 'enemy' : share < 0.35 ? 'low' : '')
    return [
      el('div', 'row', el('div', 'who-is', face, bar), numberRow(known, entity), entity.team !== view.you.team && payFor(view, entity.kind, entity.times?.xp),
        wrong && tipped(tile('alert small', null, sign('bang')), wrong.why, () => [el('span', '', 'It has stopped until then')]), removeButton(known, entity), askMore(known, entity)),
      stats.shape === 'building' ? picker(known, entity) : null,
      going ? null : bags.contents(entity, known, wrong),
      // what only stands there has it in its health's tooltip
      stats.shape === 'body' || stats.attack ? boostRow(known, entity) : null,
      entity.team === null ? null : matchupRow(known, entity.kind, entity.team),
      carriedRow(entity),
      queue(entity, known),
    ]
  }

  return (known: Known): void => {
    const { view } = known
    const wrecks = view.wrecks.filter((wreck) => selection.has(wreck.id))
    const chosen = view.entities.filter((entity) => selection.has(entity.id))
    const past = view.remembered.find((it) => selection.has(it.id))
    const picked = selection.spot()
    const spot = picked && !known.standingOn(picked.tile) ? picked : null
    // several Units light up where they're counted
    const elsewhere = (it: Seen): boolean => it.owner === view.you.player && ['champion', 'army', 'builder'].includes(bodyRole(it.kind) ?? '')
    const only = chosen.length === 1 ? chosen[0]! : null
    box.hidden = wrecks.length === 0 && !past && !spot && (only ? only.id === view.you.champion : chosen.every(elsewhere))
    if (box.hidden) return
    const second = chosen.some((entity) => entity.inside?.lockedUntil || entity.team === null) ? Math.floor(view.tick / TICKS_PER_SECOND) : 0
    const { trophies, buffUntil } = view.base
    const look = chosen.map(({ x: _x, y: _y, facing: _facing, crossing, carrying, ...it }) => [it, crossing?.length, carrying?.item])
    const has = wrecks.length || spot || (only && controls.opened()) ? [view.base, view.you.gold] : [view.teamLevels, trophies, buffUntil > view.tick]
    show([wrecks, look, past, spot, spot && view.flags?.find(({ tile: on }) => on === spot.tile), view.players.map(({ level, picks }) => [level, picks]), view.you.inventory, second, bags.dragging(), has, isSimple()], () => {
      if (wrecks.length) return wreckage(known, wrecks)
      if (only) return one(known, only)
      if (past) return recalled(known, past)
      if (spot) return ground(known, spot)
      const kinds = new Map<Kind, Seen[]>()
      for (const it of chosen) kinds.set(it.kind, [...(kinds.get(it.kind) ?? []), it])
      return [el('div', 'jobs', ...[...kinds].map(([kind, those]) =>
        tipped(tile('job', null, pictureOf(kind, ownerLook(view, those[0]!.team, those[0]!.owner)), el('b', 'count', String(those.length))), `${those.length} ${kindOf(kind).name}${those.length > 1 ? 's' : ''}`)))]
    })
  }
}

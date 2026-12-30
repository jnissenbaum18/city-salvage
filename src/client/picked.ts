// What's picked, at the bottom right: a building's recipe, fire, queue and why it stopped, Wreckage to repair, or whoever you clicked.
// Your Champion, army and Builders have places of their own, so they're only here one at a time.

import { TICKS_PER_SECOND, type PlayerId } from '../sim/basics.ts'
import { bodyOf, buildingOf, kindOf, type BuildingKind, type Kind } from '../sim/content/kinds.ts'
import type { Order } from '../sim/orders.ts'
import type { Known } from '../sim/shared/known.ts'
import { addPrice, priced, repairPrice } from '../sim/shared/prices.ts'
import type { Seen } from '../sim/view.ts'
import type { Bags } from './bags.ts'
import { queueOf } from './commands.ts'
import type { Controls } from './controls.ts'
import { createPanel, el, find, type Child } from './dom.ts'
import { bodyRole, ownerLook, sideLook, type Look } from './look.ts'
import { costRow, meter, picture, sign, tile } from './pieces.ts'
import { carriedRow } from './relic-pictures.ts'
import type { Selection } from './selection.ts'
import { isSimple } from './stamps.ts'
import { whatsWrong } from './stopped.ts'
import { bodyPicture, buildingPicture } from './talent-icons.ts'
import { doing, tipped } from './tips.ts'

type Uses = { controls: Controls; selection: Selection; bags: Bags; send(order: Order): void }

const pictureOf = (kind: Kind, look: Look): HTMLImageElement => picture(bodyRole(kind) === null ? buildingPicture(kind as BuildingKind, look) : bodyPicture(kind as Parameters<typeof bodyOf>[0], look))

export function createPicked({ controls, selection, bags, send }: Uses) {
  const box = find('picked')
  const show = createPanel(box)

  function wreckage({ view, me }: Known, wrecks: Known['view']['wrecks']): Child[] {
    const ours = wrecks.filter((wreck) => wreck.team === view.you.team)
    const first = wrecks[0]!
    const face = tile('face wreck', null, picture(buildingPicture(first.kind, sideLook(first.team))), wrecks.length > 1 && el('b', 'count', String(wrecks.length)))
    const name = wrecks.length === 1 ? `Wreckage: ${buildingOf(first.kind).name}` : `${wrecks.length} pieces of Wreckage`
    tipped(face, name, () => [ours.length > 0 && el('span', '', 'Repair it, or clear it with X')])
    if (!ours.length) return [face]
    const total = priced({ gold: 0 })
    for (const { kind } of ours) addPrice(total, repairPrice(me.picks, kind))
    const has = { gold: view.you.gold, goods: view.base }
    const repair = tile('repair', () => send({ type: 'repair', targets: ours.map((wreck) => wreck.id) }), sign('wrench'), costRow(total, has))
    return [el('div', 'row', face, tipped(repair, 'Repair', () => [costRow(total, has), el('span', '', 'Or right-click it with your Champion')]))]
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

  function one(known: Known, entity: Seen): Child[] {
    const { view } = known
    const stats = kindOf(entity.kind)
    const owner = view.players.find((player) => player.id === entity.owner)
    const enemy = entity.team !== null && entity.team !== view.you.team
    const mine = entity.owner === view.you.player
    const going = entity.built !== undefined && entity.built < 1
    const until = entity.inside?.lockedUntil
    const locked = until ? Math.max(0, Math.ceil((until - view.tick) / TICKS_PER_SECOND)) : 0
    const wrong = stats.shape === 'building' && entity.team === view.you.team && !going ? whatsWrong(entity) : null
    const share = entity.health / entity.maxHealth
    const face = tipped(tile('face', null, pictureOf(entity.kind, ownerLook(view, entity.team, entity.owner))), `${mine || !owner ? (enemy ? 'Enemy ' : '') : `${owner.name}'s `}${stats.name}`, () => [
      el('span', '', entity.team === null ? `${entity.health}% health` : `${entity.health} of ${entity.maxHealth} health`),
      going && el('span', '', `${Math.round(entity.built! * 100)}% built. Right-click it with your Champion to help`),
      el('span', '', stats.about ?? ''),
      !going && !enemy && stats.shape === 'building' && share < 0.97 && doing('Right-click it with your Champion to repair it'),
    ])
    const bar = going ? meter(entity.built!, 'going') : meter(share, enemy ? 'enemy' : share < 0.35 ? 'low' : '')
    return [
      el('div', 'row', el('div', 'who-is', face, bar), going ? null : bags.contents(entity, known, wrong),
        wrong && tipped(tile('alert small', null, sign('bang')), wrong.why, () => [el('span', '', 'It has stopped until then')]),
        locked > 0 && mine && tipped(tile('alert small', null, sign('lock'), el('b', 'count', String(locked))), 'Under attack', () => [el('span', '', `It can't be removed for ${locked}s`)])),
      carriedRow(entity),
      queue(entity, known),
    ]
  }

  return (known: Known): void => {
    const { view, me } = known
    const wrecks = view.wrecks.filter((wreck) => selection.has(wreck.id))
    const chosen = view.entities.filter((entity) => selection.has(entity.id))
    // several Units light up where they're counted
    const elsewhere = (it: Seen): boolean => it.owner === view.you.player && ['champion', 'army', 'builder'].includes(bodyRole(it.kind) ?? '')
    const only = chosen.length === 1 ? chosen[0]! : null
    box.hidden = wrecks.length === 0 && (only ? only.id === view.you.champion : chosen.every(elsewhere))
    if (box.hidden) return
    const second = chosen.some((entity) => entity.inside?.lockedUntil) ? Math.floor(view.tick / TICKS_PER_SECOND) : 0
    const look = chosen.map((it) => [it.id, it.health, it.maxHealth, it.built, it.inside, it.gear, it.relics])
    const has = wrecks.length || (only && controls.opened()) ? [view.base, wrecks.length && view.you.gold] : null
    show([wrecks, look, me.picks, second, bags.dragging(), has, isSimple()], () => {
      if (wrecks.length) return wreckage(known, wrecks)
      if (only) return one(known, only)
      const kinds = new Map<Kind, Seen[]>()
      for (const it of chosen) kinds.set(it.kind, [...(kinds.get(it.kind) ?? []), it])
      return [el('div', 'jobs', ...[...kinds].map(([kind, those]) =>
        tipped(tile('job', null, pictureOf(kind, ownerLook(view, those[0]!.team, those[0]!.owner)), el('b', 'count', String(those.length))), `${those.length} ${kindOf(kind).name}${those.length > 1 ? 's' : ''}`)))]
    })
  }
}

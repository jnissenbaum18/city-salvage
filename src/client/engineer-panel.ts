// The Engineer's: a bar of buildings with prices, one part of it at a time.

import { GOODS } from '../sim/content/items.ts'
import { bodyOf, buildingOf, type BuildingKind } from '../sim/content/kinds.ts'
import { inWordsOf } from '../sim/shared/roles.ts'
import type { Known } from '../sim/shared/known.ts'
import { GROUP_IDS, GROUPS, offersFor, paceText, usedBy } from './commands.ts'
import type { Controls } from './controls.ts'
import { createPanel, el } from './dom.ts'
import { bagTile } from './hero-panel.ts'
import { ownerLook } from './look.ts'
import { costRow, itemIcon, keyOf, picture, recipeRow, sign, tile } from './pieces.ts'
import { askButton, askState } from './requests.ts'
import { isSimple } from './stamps.ts'
import { bodyPicture, buildingPicture } from './talent-icons.ts'
import { doing, problem, tipped } from './tips.ts'

export function createEngineerPanel(box: HTMLElement, controls: Controls, changed: () => void) {
  const groups = el('div', 'groups plate')
  const bar = el('div', 'wares')
  box.replaceChildren(groups, bar)
  const showGroups = createPanel(groups)
  const showBar = createPanel(bar)

  return (known: Known): void => {
    const { view, me } = known
    const look = ownerLook(view, view.you.team, me.id)
    const group = controls.group()
    const menu = controls.menu()
    const removing = controls.mode()?.aim === 'remove'

    const all = offersFor(known)
    // with Roles there's no Army panel to train them from
    const builder = me.role === null ? undefined : all.find((offer) => offer.kind === 'builder')
    const training = builder && view.entities.flatMap((it) => it.inside?.jobs ?? []).filter((job) => job.by === me.id && job.kind === 'builder').length

    showGroups([group, menu, view.you.inventory, removing, look, builder, training, isSimple()], () => [
      ...GROUP_IDS.map((id) => {
        const { name, kinds, menu: its } = GROUPS[id]
        const made = tile(id === group ? 'on' : '', () => {
          controls.showGroup(id)
          changed()
        }, picture(buildingPicture(kinds.find((kind) => all.some((offer) => offer.kind === kind)) ?? kinds[0], look)))
        made.dataset['group'] = id
        return tipped(made, name, () => [el('span', '', its === 'build' ? 'With B open' : 'With D open')])
      }),
      el('span', 'gap'),
      builder && tipped(tile(builder.locked ? 'locked' : builder.short ? 'lacks' : '', (event) => {
        controls.train('builder', event.shiftKey)
        changed()
      }, picture(bodyPicture('builder', look)), (menu === null || menu === 'items') && keyOf('v'), training ? el('b', 'count', `+${training}`) : null), 'Train a Builder', () => [
        problem(builder.locked ?? builder.short), costRow(builder.price, { gold: view.you.gold, goods: view.base }), el('span', '', bodyOf('builder').about ?? ''), doing('Pick your Core to cancel one'),
      ]),
      bagTile(known, controls, changed),
      tipped(tile(removing ? 'on' : '', () => {
        controls.startRemove()
        changed()
      }, sign('bin'), keyOf('x')), 'Remove', () => [
        el('span', '', 'Click or drag over your buildings, or Wreckage. You get back up to half the price, and what was inside has to fit in your Backpack'),
      ]),
    ])

    const kinds: readonly string[] = GROUPS[group].kinds
    const offers = kinds.flatMap((kind) => all.find((offer) => offer.kind === kind) ?? [])
    showBar([offers, offers.map(({ kind, price }) => askState(known, price, { type: 'build', kind: kind as BuildingKind })), menu, look, isSimple()], () => offers.map((offer) => {
      if (offer.menu === 'army') return null
      const { kind, price, locked, short, key, only } = offer
      const { name, about, makes } = buildingOf(kind)
      const lacks = locked ? undefined : GOODS.find((good) => view.base[good] < price[good])
      // a letter that means something else until its menu is open isn't shown before then
      const works = menu === offer.menu || (!only && (menu === null || menu === 'items'))
      const ask = (): void => controls.askForAll(price, { type: 'build', kind })
      const made = tile(locked ? 'locked' : short ? 'lacks' : '', (event) => {
        if (event.altKey && !locked) ask()
        else controls.startPlace(kind)
        changed()
      }, picture(buildingPicture(kind, look)), works && keyOf(key), lacks && itemIcon(lacks))
      made.dataset['kind'] = kind
      const next = makes ? usedBy(makes.item) : []
      tipped(made, name, () => [
        problem(locked ?? short), !locked && !works && doing(`${offer.menu === 'build' ? 'B' : 'D'}, then ${key.toUpperCase()}`), costRow(price, { gold: view.you.gold, goods: view.base }), recipeRow(kind),
        makes ? el('span', 'plain', paceText(kind)) : null, el('span', '', inWordsOf(me.role, about ?? '')), next.length > 0 && el('span', '', `For: ${next.join(', ')}`),
      ])
      return el('span', 'ware', made, !locked && askButton(known, price, { type: 'build', kind }, { ask, cancel: controls.unask }), el('span', `gold ${short || locked ? 'short' : ''}`, String(price.gold)))
    }))
  }
}

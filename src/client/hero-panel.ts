// The Hero's bottom panel: your Champion, its abilities and their waits, its Gear and the next to buy, what it carries, and the Shop.

import { TICKS_PER_SECOND } from '../sim/basics.ts'
import { ABILITIES, SLOTS, type Slot } from '../sim/content/abilities.ts'
import { countOf, ITEMS, ITEM_NAMES } from '../sim/content/items.ts'
import { kindOf } from '../sim/content/kinds.ts'
import { GEAR, SHOP, type GearButton, type GearWait } from '../sim/content/gear.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { Known } from '../sim/shared/known.ts'
import type { Order } from '../sim/orders.ts'
import { abilityOn, effectOf, holderOf, waitOf } from '../sim/shared/gear.ts'
import { mayDo } from '../sim/shared/roles.ts'
import { dealFor } from '../sim/shared/shop.ts'
import { hasPictures } from './hero-pictures.ts'
import { abilityPicture } from './ability-pictures.ts'
import type { Controls } from './controls.ts'
import { boostRow, matchupLines, numberRow } from './detail-rows.ts'
import { createPanel, el, type Child } from './dom.ts'
import { homesState, homeTiles } from './homes.ts'
import { ownerLook } from './look.ts'
import { gearKey, gearLines, gearPicture, secondsLeft, waitIn } from './gear-pictures.ts'
import type { Goal } from './goal.ts'
import { costRow, keyOf, meter, picture, sign, tile } from './pieces.ts'
import { carriedTile } from './relic-marks.ts'
import { canShop } from './shop.ts'
import { isSimple } from './stamps.ts'
import { bodyPicture } from './talent-icons.ts'
import { doing, problem, tipped } from './tips.ts'

const { recall } = TUNING.champion

const rounded = (seconds: number): number => Math.round(seconds * 10) / 10

/** Your Backpack. The Engineer's panel has it too. */
export function bagTile({ view }: Known, controls: Controls, changed: () => void): HTMLElement {
  const { inventory } = view.you
  const carried = countOf(inventory)
  const full = carried >= TUNING.inventory.holds
  const made = tile(`${full ? 'lacks ' : ''}${controls.menu() === 'items' ? 'on' : ''}`, () => {
    controls.toggleMenu('items')
    changed()
  }, sign('bag'), keyOf('i'), carried > 0 && el('b', 'count', String(carried)))
  return tipped(made, 'Backpack', () => [
    el('span', '', ITEMS.filter((item) => inventory[item]).map((item) => `${inventory[item]} ${ITEM_NAMES[item]}`).join(', ') || 'Empty. Walls are made here too'),
    el('span', '', `${carried} of ${TUNING.inventory.holds}`),
    full && problem('Full: put some in your Core or a machine'),
  ])
}

type Uses = { box: HTMLElement; purse: HTMLElement; controls: Controls; goal: Goal; send(order: Order): void; changed(): void }

export function createHeroPanel({ box, purse, controls, goal, send, changed }: Uses) {
  const portrait = el('div', 'part')
  const abilities = el('div', 'abilities')
  const healthBar = meter(0)
  const healthText = el('b')
  const health = el('div', 'health', healthBar, healthText)
  const holds = el('div', 'holds')
  const toGoal = el('div', 'holds aim')
  const homes = el('div', 'homes')
  box.replaceChildren(homes, portrait, el('div', 'fight', abilities, health), holds, toGoal)
  const showHomes = createPanel(homes)
  const showPortrait = createPanel(portrait)
  const showAbilities = createPanel(abilities)
  const showHolds = createPanel(holds)
  const showAim = createPanel(toGoal)
  const showPurse = createPanel(purse)
  /** For tooltips, which can outlast the View they were made with. */
  let latest: Known | null = null
  /** What moves by itself: the waits, so that nothing's built again for them. */
  let waits: { of: Slot | GearWait | 'recall'; tile: HTMLElement; veil: HTMLElement; text: HTMLElement }[] = []

  function cooling(of: Slot | GearWait | 'recall', made: HTMLElement): HTMLElement {
    const veil = el('i', 'veil')
    const text = el('b', 'wait')
    made.append(veil, text)
    waits = [...waits.filter((it) => it.of !== of), { of, tile: made, veil, text }]
    return made
  }

  return {
    update(known: Known): void {
      latest = known
      const { view, me, champion } = known
      const { you, tick } = view
      const look = ownerLook(view, you.team, me.id)
      const back = me.respawnAt === null ? null : Math.max(0, Math.ceil((me.respawnAt - tick) / TICKS_PER_SECOND))
      const xp = you.nextLevel === null ? 1 : you.xp / you.nextLevel
      const { name } = kindOf(me.hero)

      showPortrait([me.hero, me.level, you.xp, back, controls.treeOpen(), look, isSimple(), hasPictures(me.hero)], () => {
        const level = el('b', 'level', el('i', '', String(me.level)))
        level.style.setProperty('--share', String(xp))
        const made = tile(`portrait ${back === null ? '' : 'down'}`, () => {
          controls.toggleTree()
          changed()
        }, picture(bodyPicture(me.hero, look)), level, back !== null && el('b', 'wait', String(back)))
        return [tipped(made, `${name}, level ${me.level}`, () => [
          back !== null && problem(`Back in ${back}s`),
          ...(latest?.champion ? [numberRow(latest, latest.champion), boostRow(latest, latest.champion)] : []),
          ...matchupLines(me.hero),
          el('span', '', you.nextLevel === null ? 'The highest level' : `${you.xp} of ${you.nextLevel} XP to level ${me.level + 1}`),
          doing('Talents (Tab)'),
        ])]
      })

      showHomes([homesState(known), look, isSimple()], () => homeTiles(known, send))

      showAbilities([you.abilities, me.picks, look, isSimple(), me.role], () => [...SLOTS.map((slot) => {
        const ability = you.abilities[slot]
        const made = tile(`ability ${slot} ${ability ? '' : 'none'}`, () => {
          controls.castButton(slot)
          changed()
        }, ability ? abilityPicture(ability, look) : sign('lock'), keyOf(slot))
        made.id = `ability-${slot}`
        return cooling(slot, made)
      }), me.role !== null && cooling('recall', tipped(tile('ability recall', () => {
        controls.recall()
        changed()
      }, sign('home'), keyOf('b')), 'Recall', () => [
        el('span', '', `Stand still for ${recall.lasts}s and you're back at your Core. Being hurt, or doing anything else, stops it`),
        known.view.flags !== null && el('span', '', 'Or at a crossing your Team has: click its flag on either map meanwhile'),
        el('span', 'plain', `${recall.wait}s between uses`),
        !latest?.champion && problem('Your Champion is down'),
        (latest?.view.you.relics ?? 0) > 0 && problem('Not with the strong Relic: carry it home'),
      ]))])
      for (const slot of SLOTS) {
        const ability = you.abilities[slot]
        const made = waits.find(({ of }) => of === slot)!.tile
        if (!ability) tipped(made, slot.toUpperCase(), () => [problem('A Hero talent gives it (Tab)')])
        else tipped(made, ABILITIES[ability].name, () => [
          el('span', '', ABILITIES[ability].about),
          el('span', 'plain', `${rounded(waitOf(ability, me.picks, you.gear))}s between uses`),
          !champion && problem('Your Champion is down'),
        ])
      }

      const share = champion ? champion.health / champion.maxHealth : 0
      const left = champion ? String(champion.health) : ''
      if (healthText.textContent !== left) healthText.textContent = left
      healthBar.classList.toggle('low', share < 0.35)
      ;(healthBar.firstChild as HTMLElement).style.width = `${share * 100}%`
      tipped(health, 'Health', () => [
        el('span', '', champion ? `${champion.health} of ${champion.maxHealth}` : `Back in ${back ?? 0}s`),
        el('span', '', 'It heals quickly beside your Core'),
      ])

      showHolds([you.gear, you.relics, me.picks], () => {
        waits = waits.filter(({ of }) => of === 'recall' || (SLOTS as readonly string[]).includes(of))
        const open = (): void => {
          controls.toggleShop()
          changed()
        }
        return Array.from({ length: SHOP.holds }, (_, i): Child => {
          if (i >= SHOP.holds - you.relics) return carriedTile((picture) => {
            const made = tile('relic', open)
            made.append(picture)
            return made
          })
          const id = you.gear[i]?.gear
          if (!id) return tipped(tile('none', open), 'Room for Gear', () => [doing('Sold in the Shop (0)')])
          const { name: called, button } = GEAR[id]
          // of two with the same button, the better one has it
          const press = button && holderOf(you.gear, button.of) === id ? button : null
          const made = tile('', press ? () => {
            controls.castButton(press.of)
            changed()
          } : open, press && keyOf(gearKey(press.of)))
          made.prepend(gearPicture(id))
          made.dataset['gear'] = id
          const wait = press ? press.of : waitIn(id)
          if (wait === 'guard' || press) cooling(wait!, made)
          return tipped(made, called, () => [
            ...gearLines(id),
            press && el('span', 'plain', `${Math.round(waitOf(press.ability, me.picks, you.gear))}s between uses`),
          ])
        })
      })

      const aim = goal.aim(known)
      showAim([aim && [aim.goal, aim.pinned, aim.next, aim.why, aim.done]], () => {
        if (!aim) return []
        const { goal: to, next, why, pinned, done } = aim
        const step = tile(`step ${why ? '' : 'next'}`, ({ detail }) => {
          if (detail > 1) return // a double click isn't for two of them
          if (why) controls.toggleShop(true)
          else send({ type: 'buyGear', gear: next })
          changed()
        }, !why && el('i', 'more', '+'))
        step.prepend(gearPicture(next))
        const end = tile('goal', () => {
          controls.toggleShop()
          changed()
        }, meter(done))
        end.prepend(gearPicture(to))
        return [
          tipped(step, `Next: ${GEAR[next].name}`, () => [
            ...gearLines(next),
            costRow(dealFor(you.gear, next, view.base.relics > 0).price, { gold: you.gold, goods: view.base }),
            problem(why),
            doing(why ? 'Click for the Shop' : 'Click to buy it now'),
          ]),
          tipped(end, `${pinned ? 'Your goal' : 'Suggested for your hero'}: ${GEAR[to].name}`, () => [...gearLines(to), doing('Pick another in the Shop (0)')]),
        ]
      })

      for (const { of, tile: made, veil, text } of waits) {
        const slot = (SLOTS as readonly string[]).includes(of) ? (of as Slot) : null
        const ability = slot ? you.abilities[slot] : of === 'jump' ? abilityOn(you.gear, of) : null
        const byItself = of === 'guard' ? effectOf(you.gear, of)?.every : undefined
        const left = of === 'recall' ? secondsLeft(you.recallReady, tick) : ability || byItself ? secondsLeft(slot ? you.ready[slot] : you.gearReady[of as GearWait], tick) : 0
        const all = of === 'recall' ? recall.wait : ability ? waitOf(ability, me.picks, you.gear) : (byItself ?? 1)
        const words = left ? String(left) : ''
        if (text.textContent !== words) {
          text.textContent = words
          veil.style.setProperty('--left', String(Math.min(1, left / all)))
        }
        made.classList.toggle('waits', left > 0 || !champion)
        if (of === 'recall') made.classList.toggle('on', champion?.recalling != null)
      }

      const buys = canShop(known)
      showPurse([you.gold, buys, controls.shopOpen(), you.inventory, controls.menu() === 'items'], () => {
        const shop = tile(`shop ${buys ? 'can' : ''} ${controls.shopOpen() ? 'on' : ''}`, () => {
          controls.toggleShop()
          changed()
        }, keyOf('0'), el('i', 'coin'), el('b', '', String(you.gold)))
        return [
          mayDo(me.role, 'trade') && bagTile(known, controls, changed),
          tipped(shop, 'Shop', () => [el('span', '', 'Gear for your Champion. Buy beside your Core'), buys && doing('You can buy something now')]),
        ]
      })
    },
    /** Every frame: which one is being aimed. */
    aiming(by: Slot | GearButton | null): void {
      for (const { of, tile: made } of waits) if (of !== 'recall') made.classList.toggle('on', of === by)
    },
  }
}

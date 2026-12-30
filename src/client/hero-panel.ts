// The Hero's bottom panel: your Champion, its abilities and their waits, its Gear and Relics, what it carries, and the Shop.

import { TICKS_PER_SECOND } from '../sim/basics.ts'
import { ABILITIES, SLOTS, type Slot } from '../sim/content/abilities.ts'
import { countOf, ITEMS, ITEM_NAMES } from '../sim/content/items.ts'
import { kindOf } from '../sim/content/kinds.ts'
import { RELICS, type RelicId } from '../sim/content/relics.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { Known } from '../sim/shared/known.ts'
import { GEAR } from '../sim/shared/prices.ts'
import { waitOf } from '../sim/shared/relics.ts'
import { abilityPicture } from './ability-pictures.ts'
import type { Controls } from './controls.ts'
import { createPanel, el, type Child } from './dom.ts'
import { ownerLook } from './look.ts'
import { keyOf, meter, picture, sign, tile } from './pieces.ts'
import { gearName, gearPicture, relicAbout, relicKey, relicPicture, secondsLeft } from './relic-pictures.ts'
import { canShop } from './shop.ts'
import { isSimple } from './stamps.ts'
import { bodyPicture } from './talent-icons.ts'
import { doing, problem, tipped } from './tips.ts'

const rounded = (seconds: number): number => Math.round(seconds * 10) / 10

/** What you carry. The Engineer's panel has it too. */
export function bagTile({ view }: Known, controls: Controls, changed: () => void): HTMLElement {
  const { inventory } = view.you
  const carried = countOf(inventory)
  const full = carried >= TUNING.inventory.holds
  const made = tile(`${full ? 'lacks ' : ''}${controls.menu() === 'items' ? 'on' : ''}`, () => {
    controls.toggleMenu('items')
    changed()
  }, sign('bag'), keyOf('i'), carried > 0 && el('b', 'count', String(carried)))
  return tipped(made, 'What you carry, and Walls', () => [
    el('span', '', ITEMS.filter((item) => inventory[item]).map((item) => `${inventory[item]} ${ITEM_NAMES[item]}`).join(', ') || 'Nothing yet'),
    el('span', '', `${carried} of ${TUNING.inventory.holds}`),
    full && problem('Full: put some in your Core or a machine'),
  ])
}

export function createHeroPanel(box: HTMLElement, purse: HTMLElement, controls: Controls, changed: () => void) {
  const portrait = el('div', 'part')
  const abilities = el('div', 'abilities')
  const healthBar = meter(0)
  const healthText = el('b')
  const health = el('div', 'health', healthBar, healthText)
  const holds = el('div', 'holds')
  box.replaceChildren(portrait, el('div', 'fight', abilities, health), holds)
  const showPortrait = createPanel(portrait)
  const showAbilities = createPanel(abilities)
  const showHolds = createPanel(holds)
  const showPurse = createPanel(purse)
  /** What moves by itself: the waits, so that nothing's built again for them. */
  let waits: { of: Slot | RelicId; tile: HTMLElement; veil: HTMLElement; text: HTMLElement }[] = []

  function cooling(of: Slot | RelicId, made: HTMLElement): HTMLElement {
    const veil = el('i', 'veil')
    const text = el('b', 'wait')
    made.append(veil, text)
    waits = [...waits.filter((it) => it.of !== of), { of, tile: made, veil, text }]
    return made
  }

  return {
    update(known: Known): void {
      const { view, me, champion } = known
      const { you, tick } = view
      const look = ownerLook(view, you.team, me.id)
      const back = me.respawnAt === null ? null : Math.max(0, Math.ceil((me.respawnAt - tick) / TICKS_PER_SECOND))
      const xp = you.nextLevel === null ? 1 : you.xp / you.nextLevel
      const { name } = kindOf(me.hero)

      showPortrait([me.hero, me.level, you.xp, back, controls.treeOpen(), look, isSimple()], () => {
        const level = el('b', 'level', el('i', '', String(me.level)))
        level.style.setProperty('--share', String(xp))
        const made = tile(`portrait ${back === null ? '' : 'down'}`, () => {
          controls.toggleTree()
          changed()
        }, picture(bodyPicture(me.hero, look)), level, back !== null && el('b', 'wait', String(back)))
        return [tipped(made, `${name}, level ${me.level}`, () => [
          back !== null && problem(`Back in ${back}s`),
          el('span', '', you.nextLevel === null ? 'The highest level' : `${you.xp} of ${you.nextLevel} XP to level ${me.level + 1}`),
          doing('Talents (Tab)'),
        ])]
      })

      showAbilities([you.abilities, me.picks, look, isSimple()], () => SLOTS.map((slot) => {
        const ability = you.abilities[slot]
        const made = tile(`ability ${slot} ${ability ? '' : 'none'}`, () => {
          controls.castButton(slot)
          changed()
        }, ability ? abilityPicture(ability, look) : sign('lock'), keyOf(slot))
        made.id = `ability-${slot}`
        return cooling(slot, made)
      }))
      for (const slot of SLOTS) {
        const ability = you.abilities[slot]
        const made = waits.find(({ of }) => of === slot)!.tile
        if (!ability) tipped(made, slot.toUpperCase(), () => [problem('A Hero talent gives it (Tab)')])
        else tipped(made, ABILITIES[ability].name, () => [
          el('span', '', ABILITIES[ability].about),
          el('span', 'plain', `${rounded(waitOf(ability, me.picks, you.relics))}s between uses`),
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
        waits = waits.filter(({ of }) => (SLOTS as readonly string[]).includes(of))
        const open = (): void => {
          controls.toggleShop()
          changed()
        }
        const gear = GEAR.map((kind) => {
          const level = you.gear[kind]
          return tipped(tile(level ? '' : 'none', open, gearPicture(kind), level > 0 && el('b', 'count', String(level))), `${gearName(kind)}${level ? ` ${level}` : ''}`, () => [
            el('span', '', `+${Math.round(level * TUNING.gear.eachLevel * 100)}% ${kind === 'weapon' ? 'damage' : 'health'}`),
            doing('Better ones are in the Shop (0)'),
          ])
        })
        const relics = Array.from({ length: TUNING.shop.holds }, (_, i): Child => {
          const relic = you.relics[i]?.relic
          if (!relic) return tipped(tile('none', open), 'Room for a Relic', () => [doing('Sold in the Shop (0)')])
          const { name: called, ability } = RELICS[relic]
          const picturing = relicPicture(relic)
          if (!ability) {
            const made = tile('', null)
            made.append(picturing)
            return tipped(made, called, () => [el('span', '', relicAbout(relic))])
          }
          const made = tile('', () => {
            controls.castButton(relic)
            changed()
          }, keyOf(relicKey(relic)!))
          made.prepend(picturing)
          made.dataset['relic'] = relic
          return tipped(cooling(relic, made), called, () => [
            el('span', '', relicAbout(relic)),
            el('span', 'plain', `${Math.round(waitOf(ability, me.picks, you.relics))}s between uses`),
          ])
        })
        // the sword over the armor, then the Relics in two rows
        return [gear[0]!, ...relics.slice(0, 3), gear[1]!, ...relics.slice(3)]
      })

      for (const { of, tile: made, veil, text } of waits) {
        const slot = (SLOTS as readonly string[]).includes(of) ? (of as Slot) : null
        const ability = slot ? you.abilities[slot] : RELICS[of as RelicId].ability
        const left = ability ? secondsLeft(slot ? you.ready[slot] : you.relicReady[of as RelicId], tick) : 0
        const all = ability ? waitOf(ability, me.picks, you.relics) : 1
        const words = left ? String(left) : ''
        if (text.textContent !== words) {
          text.textContent = words
          veil.style.setProperty('--left', String(Math.min(1, left / all)))
        }
        made.classList.toggle('waits', left > 0 || !champion)
      }

      const buys = canShop(known)
      showPurse([you.gold, buys, controls.shopOpen(), you.inventory, controls.menu() === 'items'], () => {
        const shop = tile(`shop ${buys ? 'can' : ''} ${controls.shopOpen() ? 'on' : ''}`, () => {
          controls.toggleShop()
          changed()
        }, keyOf('0'), el('i', 'coin'), el('b', '', String(you.gold)))
        return [
          bagTile(known, controls, changed),
          tipped(shop, 'Shop', () => [el('span', '', 'Sword, armor and Relics. Buy beside your Core'), buys && doing('You can buy something now')]),
        ]
      })
    },
    /** Every frame: which one is being aimed. */
    aiming(by: Slot | RelicId | null): void {
      for (const { of, tile: made } of waits) made.classList.toggle('on', of === by)
    },
  }
}

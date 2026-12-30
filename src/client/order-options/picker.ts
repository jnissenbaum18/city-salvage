// "Right-click" in the Menu: which of the five answers it.

import { button, el } from '../dom.ts'
import type { SettingsStore } from '../settings.ts'
import { doing, tipped } from '../tips.ts'
import { ORDER_STYLES } from './index.ts'

/** `before` is what comes after it in the Menu. */
export function createOrderPicker(before: HTMLElement, settings: SettingsStore): void {
  const buttons = ORDER_STYLES.map(({ name, about }, i) => {
    const made = button('', () => {
      settings.set({ orders: i + 1 })
      made.blur() // or the game's keys would go to it
    }, name)
    tipped(made, name, () => [doing(about)])
    return made
  })
  const row = el('div', '', 'Right-click', ...buttons)
  row.id = 'order-picker'
  before.before(row)
  settings.watch(({ orders }) => buttons.forEach((it, i) => it.setAttribute('aria-pressed', String(i + 1 === orders))))
}

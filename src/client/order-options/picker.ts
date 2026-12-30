// "Right-click: 0 1 2 3 4 5" in the Menu, for choosing one of these. It goes when one is chosen.

import { button, el } from '../dom.ts'
import type { SettingsStore } from '../settings.ts'
import { tipped } from '../tips.ts'
import { ORDER_STYLES } from './index.ts'

export function createOrderPicker(menu: HTMLElement, settings: SettingsStore): void {
  const buttons = ORDER_STYLES.map(({ name }, i) => {
    const made = button('', () => {
      settings.set({ orders: i })
      made.blur() // or the game's keys would go to it
    }, String(i))
    tipped(made, name)
    return made
  })
  const row = el('div', '', 'Right-click', ...buttons)
  row.id = 'order-picker'
  menu.insertBefore(row, menu.lastElementChild)
  settings.watch(({ orders }) => buttons.forEach((it, i) => it.setAttribute('aria-pressed', String(i === orders))))
}

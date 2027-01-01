// The Menu: settings, in the lobby and in a match. A match keeps running while it's open.

import type { SettingsStore } from './settings.ts'

export function createMenu(button: HTMLButtonElement, panel: HTMLElement, edges: HTMLInputElement, sound: HTMLInputElement, hints: HTMLInputElement, simple: HTMLInputElement, settings: SettingsStore) {
  const show = (open: boolean): void => {
    if (panel.hidden !== open) return
    panel.hidden = !open
    button.setAttribute('aria-expanded', String(open))
    // or the game's keys would go to the menu
    if (!open && document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }

  button.onclick = () => show(panel.hidden)
  edges.onchange = () => settings.set({ edgeScrolling: edges.checked })
  sound.onchange = () => settings.set({ sound: sound.checked })
  hints.onchange = () => settings.set({ hints: hints.checked })
  simple.onchange = () => settings.set({ simpleGraphics: simple.checked })
  settings.watch(({ edgeScrolling, sound: on, hints: shown, simpleGraphics }) => {
    edges.checked = edgeScrolling
    sound.checked = on
    hints.checked = shown
    simple.checked = simpleGraphics
  })

  addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || panel.hidden) return
    show(false)
    event.stopImmediatePropagation() // or it would open again
  })
  // capture, because the map stops its own mousedowns
  addEventListener('mousedown', (event) => {
    if (event.target instanceof Node && !panel.contains(event.target) && !button.contains(event.target)) show(false)
  }, true)

  return { isOpen: (): boolean => !panel.hidden, open: (): void => show(true), close: (): void => show(false) }
}

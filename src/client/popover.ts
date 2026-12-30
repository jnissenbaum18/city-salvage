// Something small that opens from a button, and closes on Esc or a press anywhere else.

export function createPopover(button: HTMLButtonElement, panel: HTMLElement) {
  const show = (open: boolean): void => {
    panel.hidden = !open
    button.setAttribute('aria-expanded', String(open))
  }
  button.onclick = () => {
    show(panel.hidden)
    button.blur()
  }
  addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || panel.hidden) return
    show(false)
    event.stopImmediatePropagation() // it's done all that this press is for
  })
  // capture, because the map stops its own mousedowns
  addEventListener('mousedown', (event) => {
    if (panel.hidden || !(event.target instanceof Node)) return
    if (!panel.contains(event.target) && !button.contains(event.target)) show(false)
  }, true)
  return { open: (): void => show(true), close: (): void => show(false) }
}
